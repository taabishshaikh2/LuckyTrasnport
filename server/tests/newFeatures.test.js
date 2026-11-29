import test from "node:test";
import assert from "node:assert/strict";
import XLSX from "xlsx";
import { addDaysIso } from "../../shared/invoiceDueDate.js";
import {
  maintenanceWorkbook,
  driverRosterWorkbook,
} from "../services/maintenanceRosterExportService.js";
import {
  invoiceSchema,
  masterSchemas,
  driverRosterBulkSchema,
} from "../validators/index.js";

test("addDaysIso computes invoice due dates cleanly across month and year boundaries", () => {
  assert.equal(addDaysIso("2026-01-01", 45), "2026-02-15");
  assert.equal(addDaysIso("2026-12-01", 45), "2027-01-15");
  assert.equal(addDaysIso("2024-02-01", 30), "2024-03-02");
  assert.equal(addDaysIso("2026-05-10", 0), "2026-05-10");
});

test("maintenanceWorkbook exports with amount and without amount accurately", () => {
  const v1 = { _id: "v1", vehicleNumber: "MH02FG2797", vehicleType: "17 FT" };
  const v2 = { _id: "v2", vehicleNumber: "MH02FG2798", vehicleType: "14 FT" };
  const byId = new Map([
    ["v1", v1],
    ["v2", v2],
  ]);
  const records = [
    {
      vehicleId: "v1",
      date: "2026-08-05",
      workDone: "Washing",
      location: "Andheri Garage",
      invoiceNumber: "",
      amount: null,
    },
    {
      vehicleId: "v1",
      date: "2026-08-10",
      workDone: "Oil filter & brake pad",
      location: "Kurla Service",
      invoiceNumber: "BILL-102",
      amount: 3450.5,
    },
    {
      vehicleId: "v2",
      date: "2026-08-12",
      workDone: "PUC Renewal",
      location: "MIDC",
      invoiceNumber: "PUC-99",
      amount: 250,
    },
  ];

  // Single vehicle with amount
  const wbWith = XLSX.read(
    maintenanceWorkbook(records.slice(0, 2), byId, {
      vehicle: v1,
      includeAmount: true,
    }),
    { type: "buffer" },
  );
  const rowsWith = XLSX.utils.sheet_to_json(wbWith.Sheets[wbWith.SheetNames[0]], {
    header: 1,
  });
  assert.equal(rowsWith[4][7], "AMOUNT (INR)");
  assert.equal(rowsWith[7][0], "TOTAL");
  assert.equal(rowsWith[7][7], 3450.5);

  // All vehicles without amount
  const wbWithout = XLSX.read(
    maintenanceWorkbook(records, byId, { includeAmount: false }),
    { type: "buffer" },
  );
  const rowsWithout = XLSX.utils.sheet_to_json(
    wbWithout.Sheets[wbWithout.SheetNames[0]],
    { header: 1 },
  );
  assert.equal(rowsWithout[4].length, 7);
  assert.ok(!rowsWithout[4].includes("AMOUNT (INR)"));
  assert.equal(rowsWithout.length, 8); // 5 header/title rows + 3 data rows, no TOTAL row
});

test("driverRosterWorkbook builds DRIVER and SUPERVISOR sheets on date basis", () => {
  const entries = [
    {
      roleType: "DRIVER",
      location: "BOM GTW",
      vehicleNumber: "2797",
      personName: "Laxmikant",
      sortOrder: 1,
      date: "2025-08-01",
      shift: "1ST",
    },
    {
      roleType: "DRIVER",
      location: "BOM GTW",
      vehicleNumber: "2797",
      personName: "Mahendra",
      sortOrder: 2,
      date: "2025-08-01",
      shift: "2ND",
    },
    {
      roleType: "DRIVER",
      location: "BOM GTW",
      vehicleNumber: "2797",
      personName: "Laxmikant",
      sortOrder: 1,
      date: "2025-08-02",
      shift: "W/OFF",
    },
    {
      roleType: "SUPERVISOR",
      location: "BOM GTW",
      personName: "AZIMUDDIN SAYYED",
      contactNo: "8425864693",
      sortOrder: 1,
      date: "2025-08-01",
      shift: "7:00 TO 3:00PM",
    },
  ];
  const wb = XLSX.read(
    driverRosterWorkbook(entries, {
      from: "2025-08-01",
      to: "2025-08-03",
      location: "BOM GTW",
    }),
    { type: "buffer" },
  );
  assert.deepEqual(wb.SheetNames, ["DRIVER", "SUPERVISOR"]);
  const driverSheet = wb.Sheets.DRIVER;
  const driverRows = XLSX.utils.sheet_to_json(driverSheet, { header: 1 });
  assert.equal(driverRows[4][3], "01-08-2025");
  assert.equal(driverRows[4][5], "03-08-2025");
  assert.equal(driverRows[7][0], "2797");
  assert.equal(driverRows[7][2], "Laxmikant");
  assert.equal(driverRows[7][3], "1ST");
  assert.equal(driverRows[7][4], "W/OFF");
  assert.ok(
    driverSheet["!merges"].some(
      (m) => m.s.c === 0 && m.e.c === 0 && m.s.r === 7 && m.e.r === 8,
    ),
  );
  const supRows = XLSX.utils.sheet_to_json(wb.Sheets.SUPERVISOR, { header: 1 });
  assert.equal(supRows[8][1], "AZIMUDDIN SAYYED");
  assert.equal(supRows[8][3], "7:00 TO 3:00PM");
});

test("validators accept manual invoice, optional maintenance fields, and driver roster bulk", () => {
  const manual = invoiceSchema.parse({
    customerId: "64b000000000000000000001",
    billingType: "Manual",
    invoiceDate: "2026-11-01",
    stateCode: "27",
    placeOfSupply: "Maharashtra",
    cgstRate: 9,
    sgstRate: 9,
    igstRate: 0,
    manualItems: [
      { description: "Headlight bulb replacement", quantity: 2, rate: 450, taxable: true },
    ],
    taxConfirmed: true,
  });
  assert.equal(manual.billingType, "Manual");
  assert.equal(manual.dueDate, undefined);

  const mnt = masterSchemas.maintenance.parse({
    vehicleId: "64b000000000000000000001",
    workDone: "Vehicle washing",
    date: "2026-11-01",
    location: "Andheri",
  });
  assert.equal(mnt.invoiceNumber, "");
  assert.equal(mnt.amount, null);

  const roster = driverRosterBulkSchema.parse({
    entries: [
      {
        roleType: "DRIVER",
        location: "BOM GTW",
        vehicleNumber: "2797",
        personName: "Laxmikant",
        date: "2026-11-01",
        shift: "1ST",
      },
    ],
  });
  assert.equal(roster.entries.length, 1);
});
