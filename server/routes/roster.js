import { Router } from "express";
import { z } from "zod";
import { DriverRoster, Vehicle, Driver, Audit } from "../models/index.js";
import { operations } from "../middleware/auth.js";
import {
  driverRosterEntrySchema,
  driverRosterBulkSchema,
  id,
} from "../validators/index.js";
import { sequence } from "../services/sequenceService.js";
import { transaction } from "../services/transactionService.js";
import { wrap, ok, AppError } from "../utils/errors.js";

const r = Router();
r.use(operations);

const dateParam = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date");

r.get(
  "/",
  wrap(async (req, res) => {
    const filter = { archived: req.query.archived === "true" };
    if (req.query.roleType && ["DRIVER", "SUPERVISOR"].includes(req.query.roleType)) {
      filter.roleType = req.query.roleType;
    }
    if (req.query.location) {
      filter.location = String(req.query.location).trim();
    }
    if (req.query.from || req.query.to) {
      const from = req.query.from ? dateParam.parse(String(req.query.from)) : undefined;
      const to = req.query.to ? dateParam.parse(String(req.query.to)) : undefined;
      if (from && to && from > to) throw new AppError("To date must follow From date");
      filter.date = {
        ...(from ? { $gte: new Date(from) } : {}),
        ...(to ? { $lte: new Date(to) } : {}),
      };
    }
    const rows = await DriverRoster.find(filter)
      .sort({ roleType: 1, sortOrder: 1, vehicleNumber: 1, personName: 1, date: 1 })
      .limit(5000)
      .lean();
    ok(res, rows);
  }),
);

async function resolveEntry(raw, session) {
  const entry = { ...raw };
  if (entry.vehicleId) {
    const v = await Vehicle.findOne({ _id: entry.vehicleId, archived: false })
      .session(session)
      .lean();
    if (!v) throw new AppError("Vehicle unavailable");
    if (!entry.vehicleNumber) entry.vehicleNumber = v.vehicleNumber;
  }
  if (entry.driverId) {
    const d = await Driver.findOne({ _id: entry.driverId, archived: false })
      .session(session)
      .lean();
    if (!d) throw new AppError("Driver unavailable");
    if (!entry.personName) entry.personName = d.fullName;
    if (!entry.contactNo && d.phone) entry.contactNo = d.phone;
  }
  return entry;
}

async function upsertEntry(entry, userId, session) {
  const data = await resolveEntry(entry, session);
  const existing = await DriverRoster.findOne({
    archived: false,
    roleType: data.roleType,
    location: data.location,
    personName: data.personName,
    date: new Date(data.date),
  }).session(session);
  if (existing) {
    Object.assign(existing, {
      ...data,
      date: new Date(data.date),
      updatedBy: userId,
    });
    await existing.save({ session });
    return existing;
  }
  const rosterId = await sequence("driverRosters", "RST-", session);
  const [created] = await DriverRoster.create(
    [
      {
        ...data,
        date: new Date(data.date),
        rosterId,
        createdBy: userId,
        updatedBy: userId,
      },
    ],
    { session },
  );
  return created;
}

r.post(
  "/",
  wrap(async (req, res) => {
    const parsed = driverRosterEntrySchema.parse(req.body);
    const saved = await transaction((session) =>
      upsertEntry(parsed, req.user._id, session),
    );
    ok(res, saved, 201);
  }),
);

r.put(
  "/bulk",
  wrap(async (req, res) => {
    const { entries } = driverRosterBulkSchema.parse(req.body);
    const saved = await transaction(async (session) => {
      const out = [];
      for (const entry of entries) {
        out.push(await upsertEntry(entry, req.user._id, session));
      }
      return out;
    });
    ok(res, { count: saved.length, rows: saved });
  }),
);

r.delete(
  "/:id",
  wrap(async (req, res) => {
    id.parse(req.params.id);
    await transaction(async (session) => {
      const updated = await DriverRoster.findByIdAndUpdate(
        req.params.id,
        { $set: { archived: true, updatedBy: req.user._id }, $inc: { referenceVersion: 1 } },
        { session, new: true },
      );
      if (!updated) throw new AppError("Roster entry not found", 404);
      await Audit.create(
        [{ entity: "driverRoster", entityId: updated._id, reason: "Archived", changedBy: req.user._id }],
        { session },
      );
    });
    ok(res, { archived: true });
  }),
);

r.post(
  "/:id/restore",
  wrap(async (req, res) => {
    id.parse(req.params.id);
    const restored = await transaction(async (session) => {
      const updated = await DriverRoster.findByIdAndUpdate(
        req.params.id,
        { $set: { archived: false, updatedBy: req.user._id }, $inc: { referenceVersion: 1 } },
        { session, new: true },
      );
      if (!updated) throw new AppError("Roster entry not found", 404);
      await Audit.create(
        [{ entity: "driverRoster", entityId: updated._id, reason: "Restored", changedBy: req.user._id }],
        { session },
      );
      return updated;
    });
    ok(res, restored);
  }),
);

r.post(
  "/archive-batch",
  wrap(async (req, res) => {
    const { ids } = z.object({ ids: z.array(id).min(1).max(2000) }).parse(req.body);
    await transaction(async (session) => {
      await DriverRoster.updateMany(
        { _id: { $in: ids }, archived: false },
        { $set: { archived: true, updatedBy: req.user._id }, $inc: { referenceVersion: 1 } },
        { session },
      );
    });
    ok(res, { archivedIds: ids });
  }),
);

r.post(
  "/restore-batch",
  wrap(async (req, res) => {
    const { ids } = z.object({ ids: z.array(id).min(1).max(2000) }).parse(req.body);
    await transaction(async (session) => {
      await DriverRoster.updateMany(
        { _id: { $in: ids }, archived: true },
        { $set: { archived: false, updatedBy: req.user._id }, $inc: { referenceVersion: 1 } },
        { session },
      );
    });
    ok(res, { restoredIds: ids });
  }),
);

export default r;
