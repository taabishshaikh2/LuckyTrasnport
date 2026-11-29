import "../config/env.js";
import mongoose from "mongoose";
import { clearAllTestData } from "../services/testDataCleanupService.js";
import { transaction } from "../services/transactionService.js";

if (!process.argv.includes("--confirm")) {
  throw new Error(
    "Pass --confirm to delete all data except active ADMIN user accounts",
  );
}
if (!process.env.MONGODB_URI) throw new Error("Set MONGODB_URI");

await mongoose.connect(process.env.MONGODB_URI, {
  serverSelectionTimeoutMS: 15000,
});
try {
  const deleted = await transaction((session) => clearAllTestData(session));
  console.log("Test data cleared (ADMIN accounts preserved):", JSON.stringify(deleted));
} finally {
  await mongoose.disconnect();
}
