import {
  AccPass,
  Agreement,
  AirportExpense,
  Audit,
  BillingClaim,
  BrandedLog,
  Counter,
  Customer,
  Driver,
  DriverRoster,
  FleetManager,
  FleetRate,
  FuelCharge,
  GstRecord,
  ImportBatch,
  Invoice,
  Payment,
  Rate,
  ReminderDelivery,
  Route,
  Trip,
  TripRate,
  CityRate,
  User,
  Vehicle,
  VehicleExpense,
  VehicleMaintenance,
  WeeklyOff,
} from "../models/index.js";
import { AppError } from "../utils/errors.js";

export async function clearAllTestData(session) {
  const adminCount = await User.countDocuments({
    role: "ADMIN",
    active: true,
  }).session(session || null);
  if (adminCount < 1) {
    throw new AppError(
      "At least one active ADMIN account must exist before clearing data",
      400,
    );
  }
  const collections = [
    ["trips", Trip],
    ["invoices", Invoice],
    ["payments", Payment],
    ["billingClaims", BillingClaim],
    ["importBatches", ImportBatch],
    ["gstRecords", GstRecord],
    ["brandedLogs", BrandedLog],
    ["weeklyOffs", WeeklyOff],
    ["accPasses", AccPass],
    ["agreements", Agreement],
    ["fleetManagers", FleetManager],
    ["fleetRates", FleetRate],
    ["fuelCharges", FuelCharge],
    ["vehicleExpenses", VehicleExpense],
    ["airportExpenses", AirportExpense],
    ["tripRates", TripRate],
    ["cityRates", CityRate],
    ["rates", Rate],
    ["routes", Route],
    ["drivers", Driver],
    ["vehicles", Vehicle],
    ["customers", Customer],
    ["vehicleMaintenance", VehicleMaintenance],
    ["driverRoster", DriverRoster],
    ["reminderDeliveries", ReminderDelivery],
    ["audits", Audit],
    ["counters", Counter],
  ];
  const deleted = {};
  for (const [label, Model] of collections) {
    const res = await Model.deleteMany({}).session(session || null);
    deleted[label] = res.deletedCount || 0;
  }
  const nonAdminRes = await User.deleteMany({ role: { $ne: "ADMIN" } }).session(
    session || null,
  );
  deleted.nonAdminUsers = nonAdminRes.deletedCount || 0;
  return deleted;
}
