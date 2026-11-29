import reminderRoutes from "./routes/reminders.js";
import gstRoutes from "./routes/gst.js";
import rosterRoutes from "./routes/roster.js";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { User, masters, DriverRoster, GstRecord } from "./models/index.js";
import { clearAllTestData } from "./services/testDataCleanupService.js";
import { ShiftSettings, Audit } from "./models/index.js";
import { getShiftSettings, shiftSettingsSchema } from "./services/shiftSettingsService.js";
import "./config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import {apiLimit,importLimit,safeInput} from "./middleware/security.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { auth, operations, admin } from "./middleware/auth.js";
import authRoutes from "./routes/auth.js";
import masterRoutes from "./routes/masters.js";
import tripRoutes from "./routes/trips.js";
import invoiceRoutes, { paymentsRouter } from "./routes/invoices.js";
import importRoutes from "./routes/imports.js";
import exportRoutes from "./routes/exports.js";
import { Trip, Vehicle, Invoice, Customer } from "./models/index.js";
import { invoiceBalance } from "./services/paymentService.js";
import {
  getCompanyProfile,
  saveCompanyProfile,
  companyProfileSchema,
} from "./services/companyProfileService.js";
import { transaction } from "./services/transactionService.js";
import { wrap, ok, errorHandler, AppError } from "./utils/errors.js";
export const app = express();
app.set("trust proxy", 1);
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      const allowed = (process.env.FRONTEND_URL || "http://localhost:5173")
        .split(",")
        .map((v) => v.trim());
      callback(
        origin && !allowed.includes(origin)
          ? new AppError("Origin not allowed", 403)
          : null,
        !origin || allowed.includes(origin),
      );
    },
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use("/api",apiLimit,safeInput);
app.use("/api/auth",(req,res,next)=>{res.set("Cache-Control","no-store");next();});
app.get("/api/health", (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    success: connected,
    data: { status: connected ? "ready" : "database unavailable" },
  });
});
app.use("/api/auth", authRoutes);
app.use("/api", auth);
app.get("/api/settings/shifts",operations,wrap(async(req,res)=>ok(res,await getShiftSettings())));
app.put("/api/settings/shifts",admin,wrap(async(req,res)=>{
  const input=shiftSettingsSchema.parse(req.body);
  const saved=await transaction(async(session)=>{
    const previous=await getShiftSettings(session);
    const record=await ShiftSettings.findOneAndUpdate({_id:"shifts"},{$set:{...input,updatedBy:req.user._id},$inc:{referenceVersion:1}},{upsert:true,new:true,session});
    await Audit.create([{entity:"ShiftSettings",previousValue:previous,newValue:input,reason:"Shift allowances updated",changedBy:req.user._id}],{session});
    return record;
  });ok(res,saved);
}));
app.get(
  "/api/settings",
  operations,
  wrap(async (req, res) => ok(res, await getCompanyProfile())),
);
app.patch(
  "/api/settings",
  admin,
  wrap(async (req, res) => {
    const input = companyProfileSchema.parse(req.body);
    ok(
      res,
      await transaction((session) =>
        saveCompanyProfile(input, req.user, session),
      ),
    );
  }),
);
app.get(
  "/api/dashboard",
  operations,
  wrap(async (req, res) => {
    const now = new Date();
    const month = new Date(now.getFullYear(), now.getMonth(), 1);
    const invoices = await Invoice.find({ status: { $ne: "Cancelled" } });
    const balances = await Promise.all(invoices.map((i) => invoiceBalance(i)));
    ok(res, {
      activeVehicles: await Vehicle.countDocuments({
        archived: false,
        status: { $in: ["Active", "On Trip"] },
      }),
      tripsThisMonth: await Trip.countDocuments({
        archived: { $ne: true },
        periodFrom: { $gte: month },
        status: { $ne: "Cancelled" },
      }),
      pendingInvoices: balances.filter((b) => b.outstanding > 0).length,
      outstanding: balances.reduce((s, b) => s + b.outstanding, 0),
      recentTrips: await Trip.find({ archived: { $ne: true } })
        .populate("customerId", "companyName")
        .sort({ createdAt: -1 })
        .limit(5),
      recentInvoices: invoices.slice(-5).reverse(),
    });
  }),
);
app.get(
  "/api/customer-balances",
  operations,
  wrap(async (req, res) => {
    const customers = await Customer.find({ archived: false });
    const invoices = await Invoice.find({ status: { $ne: "Cancelled" } });
    const output = [];
    for (const c of customers) {
      const rows = invoices.filter(
        (i) => String(i.customerId) === String(c._id),
      );
      const balances = await Promise.all(rows.map((i) => invoiceBalance(i)));
      const billed = rows.reduce((s, i) => s + i.totalAmount, 0),
        received = balances.reduce((s, b) => s + b.received, 0);
      output.push({
        customerId: c._id,
        companyName: c.companyName,
        openingBalance: c.openingBalance,
        totalBilled: billed,
        totalReceived: received,
        outstanding: c.openingBalance + billed - received,
      });
    }
    ok(res, output);
  }),
);
app.use("/api/masters", masterRoutes);
app.use("/api/trips", tripRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/gst", gstRoutes);
app.use("/api/driver-roster", rosterRoutes);
app.get(
  "/api/archive",
  operations,
  wrap(async (req, res) => {
    const masterMeta = [
      ["vehicles", "Vehicles", (r) => r.vehicleNumber, (r) => r.vehicleType || r.vehicleId],
      ["drivers", "Drivers", (r) => r.fullName, (r) => r.phone || r.driverId],
      ["customers", "Customers", (r) => r.companyName, (r) => r.city || r.customerId],
      ["routes", "Locations / Routes", (r) => r.routeName, (r) => `${r.pickupLocation || ""} -> ${r.dropLocation || ""}`],
      ["cityRates", "City Rates", (r) => r.vehicleType, (r) => `Trip ₹${r.tripRate || 0}`],
      ["tripRates", "KM Rates", (r) => r.vehicleType, (r) => `0-50: ₹${r.upTo50 || 0}`],
      ["fleetRates", "Monthly Fleet Rates", (r) => r.name, (r) => `${r.vehicleType || ""} · ${r.shiftHours || ""}h`],
      ["rates", "Legacy Rates", (r) => r.vehicleType, (r) => r.billingMethod || r.rateId],
      ["accPasses", "ACC Passes", (r) => `${r.site} · ${r.month}`, (r) => `₹${r.amount || 0}`],
      ["maintenance", "Vehicle Maintenance", (r) => r.workDone, (r) => `${String(r.date || "").slice(0, 10)} · ${r.location || ""}`],
      ["brandedLogs", "Branded Shift Logs", (r) => r.name || r.logId, (r) => `${r.shiftHours || ""}h · ${r.distanceKm || 0} KM`],
      ["weeklyOffs", "Weekly Offs", (r) => r.name || r.offId, (r) => String(r.date || "").slice(0, 10)],
      ["fleetManagers", "Fleet Managers", (r) => r.name, (r) => `₹${r.monthlySalary || 0}/mo`],
      ["fuelCharges", "Fuel Charges", (r) => r.name, (r) => `${r.fuelType || ""} · ₹${r.fuelRate || 0}`],
      ["vehicleExpenses", "Toll, Entry & Parking", (r) => r.name, (r) => `${r.category || ""} · ₹${(r.quantity || 0) * (r.rate || 0)}`],
      ["airportExpenses", "Airport Expenses", (r) => r.name, (r) => `${r.quantity || 0} × ₹${r.rate || 0}`],
      ["agreements", "Vehicle Shifts / Agreements", (r) => r.name, (r) => `${r.shiftHours || ""}h`],
    ];
    const [masterLists, trips, rosters, gstImports] = await Promise.all([
      Promise.all(masterMeta.map(([key]) => masters[key].find({ archived: true }).sort({ updatedAt: -1 }).limit(300).lean())),
      Trip.find({ archived: true }).sort({ updatedAt: -1 }).limit(300).lean(),
      DriverRoster.find({ archived: true }).sort({ updatedAt: -1 }).limit(300).lean(),
      GstRecord.find({ archived: true }).sort({ updatedAt: -1 }).limit(300).lean(),
    ]);
    const items = [];
    masterMeta.forEach(([entity, category, titleFn, subFn], idx) => {
      for (const rec of masterLists[idx]) {
        items.push({
          _id: String(rec._id),
          kind: "master",
          entity,
          category,
          title: titleFn(rec) || String(rec._id),
          subtitle: subFn(rec) || "",
          deletedAt: rec.updatedAt || rec.createdAt,
        });
      }
    });
    for (const t of trips) {
      items.push({
        _id: String(t._id),
        kind: "trip",
        entity: "trips",
        category: "Trips",
        title: t.tripId,
        subtitle: `${t.vehicleNumber || ""} · ${t.pickupLocation || ""} -> ${t.dropLocation || ""}`,
        deletedAt: t.updatedAt || t.createdAt,
      });
    }
    for (const r of rosters) {
      items.push({
        _id: String(r._id),
        kind: "roster",
        entity: "driver-roster",
        category: "Driver Roster",
        title: `${r.personName} (${r.shift})`,
        subtitle: `${String(r.date || "").slice(0, 10)} · ${r.vehicleNumber || r.roleType}`,
        deletedAt: r.updatedAt || r.createdAt,
      });
    }
    for (const g of gstImports) {
      items.push({
        _id: String(g._id),
        kind: "gst",
        entity: "gst",
        category: "Imported GST",
        title: g.billNumber || g.billKey,
        subtitle: `${g.customerName || ""} · ${String(g.billDate || "").slice(0, 10)}`,
        deletedAt: g.updatedAt || g.createdAt,
      });
    }
    items.sort((a, b) => new Date(b.deletedAt || 0) - new Date(a.deletedAt || 0));
    ok(res, items);
  }),
);
app.post(
  "/api/settings/clear-test-data",
  admin,
  wrap(async (req, res) => {
    const { confirmation, password } = z
      .object({
        confirmation: z.literal("DELETE ALL TEST DATA"),
        password: z.string().min(1),
      })
      .parse(req.body);
    if (confirmation !== "DELETE ALL TEST DATA") {
      throw new AppError("Enter the exact confirmation text", 400);
    }
    const current = await User.findById(req.user._id).select("+passwordHash");
    if (!current || !(await bcrypt.compare(password, current.passwordHash))) {
      throw new AppError("Invalid administrator password", 403);
    }
    const deleted = await transaction((session) => clearAllTestData(session));
    ok(res, { cleared: true, deleted });
  }),
);
app.use("/api/reminders", reminderRoutes);
app.use("/api/payments", paymentsRouter);
app.use("/api/imports",importLimit, importRoutes);
app.use("/api/exports", exportRoutes);
app.use("/api", (req, res, next) =>
  next(new AppError("API route not found", 404)),
);
const dist = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../client/dist",
);
app.use(express.static(dist));
app.get("*", (req, res, next) =>
  res.sendFile(
    path.join(dist, "index.html"),
    (err) => err && next(new AppError("Frontend build unavailable", 404)),
  ),
);
app.use(errorHandler);
