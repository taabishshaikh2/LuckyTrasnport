import XLSX from "xlsx-js-style";
import { AppError } from "../utils/errors.js";

const thinBorder = { style: "thin", color: { rgb: "000000" } };
const boxBorder = {
  top: thinBorder,
  bottom: thinBorder,
  left: thinBorder,
  right: thinBorder,
};

function isoDate(d) {
  return new Date(d).toISOString().slice(0, 10);
}

function formatDisplayDate(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}

export function maintenanceWorkbook(
  records,
  vehiclesById,
  { vehicle, from, to, includeAmount = true, company } = {},
) {
  const wb = XLSX.utils.book_new();
  const sorted = [...records].sort(
    (a, b) => new Date(a.date) - new Date(b.date),
  );
  const headers = [
    "SR. NO.",
    "DATE",
    "VEHICLE NO.",
    "VEHICLE TYPE",
    "WORK DONE",
    "LOCATION / WHERE",
    "INVOICE NO.",
    ...(includeAmount ? ["AMOUNT (INR)"] : []),
  ];
  const width = headers.length;
  const title = vehicle
    ? `VEHICLE MAINTENANCE RECORD - ${vehicle.vehicleNumber} (${vehicle.vehicleType || ""})`
    : "ALL VEHICLES MAINTENANCE RECORD";
  const period =
    from || to
      ? `PERIOD: ${from ? formatDisplayDate(from) : "START"} TO ${to ? formatDisplayDate(to) : "END"}`
      : "ALL DATES";

  const rows = [
    [company?.name || "LUCKY TRANSPORT SERVICES", ...Array(width - 1).fill("")],
    [title, ...Array(width - 1).fill("")],
    [period, ...Array(width - 1).fill("")],
    Array(width).fill(""),
    headers,
  ];

  let totalSpent = 0;
  sorted.forEach((rec, idx) => {
    const v =
      vehicle ||
      vehiclesById.get(String(rec.vehicleId?._id || rec.vehicleId)) ||
      {};
    const amt =
      rec.amount !== null && rec.amount !== undefined && rec.amount !== ""
        ? Number(rec.amount)
        : null;
    if (amt !== null && Number.isFinite(amt)) totalSpent += amt;
    const row = [
      idx + 1,
      formatDisplayDate(isoDate(rec.date)),
      v.vehicleNumber || "",
      v.customVehicleType || v.vehicleType || "",
      rec.workDone || "",
      rec.location || "",
      rec.invoiceNumber || "",
    ];
    if (includeAmount) row.push(amt !== null && Number.isFinite(amt) ? amt : "");
    rows.push(row);
  });

  if (includeAmount) {
    const totalRow = Array(width).fill("");
    totalRow[0] = "TOTAL";
    totalRow[width - 1] = Math.round(totalSpent * 100) / 100;
    rows.push(totalRow);
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!merges"] = [0, 1, 2].map((r) => ({
    s: { r, c: 0 },
    e: { r, c: width - 1 },
  }));
  ws["!cols"] = [
    { wch: 8 },
    { wch: 13 },
    { wch: 16 },
    { wch: 14 },
    { wch: 36 },
    { wch: 24 },
    { wch: 18 },
    ...(includeAmount ? [{ wch: 16 }] : []),
  ];
  ws["!rows"] = rows.map((_, r) => ({
    hpt: r <= 2 ? 22 : r === 4 ? 26 : 20,
  }));

  const headerRow = 4;
  const lastRow = rows.length - 1;
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < width; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = (ws[addr] ||= { t: "s", v: "" });
      const isTitle = r <= 2;
      const isHeader = r === headerRow;
      const isTotal = includeAmount && r === lastRow;
      cell.s = {
        font: {
          name: "Arial",
          sz: isTitle ? 11 : 10,
          bold: isTitle || isHeader || isTotal,
        },
        alignment: {
          vertical: "center",
          horizontal: isTitle
            ? "left"
            : includeAmount && c === width - 1 && r > headerRow
              ? "right"
              : c === 0 || c === 1
                ? "center"
                : "left",
          wrapText: true,
        },
        ...(r >= headerRow ? { border: boxBorder } : {}),
        ...(isHeader ? { fill: { fgColor: { rgb: "E8EDF2" } } } : {}),
      };
      if (
        includeAmount &&
        c === width - 1 &&
        r > headerRow &&
        cell.t === "n"
      ) {
        cell.z = "#,##0.00";
      }
    }
  }

  XLSX.utils.book_append_sheet(
    wb,
    ws,
    (vehicle ? vehicle.vehicleNumber : "Maintenance").slice(0, 31),
  );
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}

function dateSequence(from, to) {
  const dates = [];
  const start = new Date(from + "T00:00:00Z");
  const end = new Date(to + "T00:00:00Z");
  if (isNaN(+start) || isNaN(+end) || start > end) {
    throw new AppError("Select a valid date range");
  }
  const dayCount = Math.round((end - start) / 86400000) + 1;
  if (dayCount > 93) {
    throw new AppError("Roster export supports at most 93 days at once");
  }
  for (let i = 0; i < dayCount; i++) {
    dates.push(new Date(+start + i * 86400000).toISOString().slice(0, 10));
  }
  return dates;
}

function weekdayUpper(iso) {
  return new Date(iso + "T00:00:00Z")
    .toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })
    .toUpperCase();
}

function periodBanner(from, to) {
  const f = new Date(from + "T00:00:00Z");
  const t = new Date(to + "T00:00:00Z");
  const sameMonth =
    f.getUTCFullYear() === t.getUTCFullYear() &&
    f.getUTCMonth() === t.getUTCMonth();
  const lastOfMonth = new Date(
    Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0),
  ).getUTCDate();
  if (sameMonth && f.getUTCDate() === 1 && t.getUTCDate() === lastOfMonth) {
    return (
      "ROASTER FOR THE MONTH OF " +
      f
        .toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        })
        .toUpperCase()
    );
  }
  return `ROASTER FOR ${formatDisplayDate(from)} TO ${formatDisplayDate(to)}`;
}

function groupRosterPeople(entries) {
  const map = new Map();
  for (const e of entries) {
    const key = [
      e.roleType,
      e.location || "",
      e.vehicleNumber || "",
      e.personName,
    ].join("||");
    if (!map.has(key)) {
      map.set(key, {
        roleType: e.roleType,
        location: e.location || "",
        vehicleNumber: e.vehicleNumber || "",
        personName: e.personName,
        contactNo: e.contactNo || "",
        sortOrder: e.sortOrder || 0,
        shifts: new Map(),
      });
    }
    const group = map.get(key);
    if (!group.contactNo && e.contactNo) group.contactNo = e.contactNo;
    group.shifts.set(isoDate(e.date), e.shift);
  }
  return [...map.values()].sort(
    (a, b) =>
      a.sortOrder - b.sortOrder ||
      a.vehicleNumber.localeCompare(b.vehicleNumber) ||
      a.personName.localeCompare(b.personName),
  );
}

export function driverRosterWorkbook(
  entries,
  { from, to, location, company } = {},
) {
  const dates = dateSequence(from, to);
  const wb = XLSX.utils.book_new();
  const companyTitle = (
    company?.name || "LUCKY TRANSPORT SERVICES"
  ).toUpperCase();
  const locText =
    "LOCATION & DEPARTMENT : " + (location || "ALL").toUpperCase();
  const banner = periodBanner(from, to);

  // Sheet 1: DRIVER
  const driverRows = groupRosterPeople(
    entries.filter((e) => e.roleType !== "SUPERVISOR"),
  );
  const dWidth = 3 + dates.length;
  const dTable = [
    Array(dWidth).fill(""),
    ["", companyTitle, ...Array(dWidth - 2).fill("")],
    ["", banner, ...Array(dWidth - 2).fill("")],
    ["", locText, ...Array(dWidth - 2).fill("")],
    ["", "", "DATE", ...dates.map(formatDisplayDate)],
    ["", "SR .", "DAYS", ...dates.map(weekdayUpper)],
    ["", "NO.", "NAME", "SHIFT", ...Array(Math.max(0, dates.length - 1)).fill("")],
  ];

  const merges = [
    { s: { r: 1, c: 1 }, e: { r: 1, c: dWidth - 1 } },
    { s: { r: 2, c: 1 }, e: { r: 2, c: dWidth - 1 } },
    { s: { r: 3, c: 1 }, e: { r: 3, c: dWidth - 1 } },
    ...(dWidth > 3 ? [{ s: { r: 6, c: 3 }, e: { r: 6, c: dWidth - 1 } }] : []),
  ];

  const dataStart = dTable.length;
  driverRows.forEach((p, idx) => {
    dTable.push([
      p.vehicleNumber,
      idx + 1,
      p.personName,
      ...dates.map((d) => p.shifts.get(d) || ""),
    ]);
  });

  // Merge consecutive identical vehicle numbers in column A (just like LUCKY ROASTER AUGUST 25.xlsx)
  let spanStart = dataStart;
  for (let i = 1; i <= driverRows.length; i++) {
    const prevVeh = driverRows[i - 1]?.vehicleNumber;
    const currVeh = driverRows[i]?.vehicleNumber;
    if (i === driverRows.length || currVeh !== prevVeh) {
      if (prevVeh && dataStart + i - 1 > spanStart) {
        merges.push({ s: { r: spanStart, c: 0 }, e: { r: dataStart + i - 1, c: 0 } });
      }
      spanStart = dataStart + i;
    }
  }

  const dataEnd = dTable.length - 1;
  dTable.push(Array(dWidth).fill(""));
  const legendStart = dTable.length;
  dTable.push(["", "", "SHIFT", "TIME", ...Array(Math.max(0, dates.length - 1)).fill("")]);
  dTable.push(["", "", "1ST", "07.00 TO 15.00", ...Array(Math.max(0, dates.length - 1)).fill("")]);
  dTable.push(["", "", "2ND", "15.00 TO 23.00", ...Array(Math.max(0, dates.length - 1)).fill("")]);
  dTable.push(["", "", "3RD", "23.00 TO 07.00", ...Array(Math.max(0, dates.length - 1)).fill("")]);
  dTable.push(["", "", "W/OFF", "WEEKLY OFF", ...Array(Math.max(0, dates.length - 1)).fill("")]);

  const dSheet = XLSX.utils.aoa_to_sheet(dTable);
  dSheet["!merges"] = merges;
  dSheet["!cols"] = [
    { wch: 14 },
    { wch: 6 },
    { wch: 20 },
    ...dates.map(() => ({ wch: 11 })),
  ];
  for (let r = 1; r < dTable.length; r++) {
    for (let c = 0; c < dWidth; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = (dSheet[addr] ||= { t: "s", v: "" });
      const inGrid = r >= 4 && r <= dataEnd;
      const inLegend = r >= legendStart && c >= 2 && c <= 3;
      const isOff = cell.v === "W/OFF";
      cell.s = {
        font: {
          name: "Arial",
          sz: r <= 3 ? 11 : 10,
          bold: r <= 6 || r === legendStart || c === 0 || isOff,
        },
        alignment: { vertical: "center", horizontal: "center", wrapText: true },
        ...(inGrid || inLegend ? { border: boxBorder } : {}),
        ...(r >= 4 && r <= 6
          ? { fill: { fgColor: { rgb: "E8EDF2" } } }
          : isOff
            ? { fill: { fgColor: { rgb: "FFF3CD" } } }
            : {}),
      };
    }
  }
  XLSX.utils.book_append_sheet(wb, dSheet, "DRIVER");

  // Sheet 2: SUPERVISOR
  const supRows = groupRosterPeople(
    entries.filter((e) => e.roleType === "SUPERVISOR"),
  );
  const sWidth = 3 + dates.length;
  const sTable = [
    Array(sWidth).fill(""),
    [companyTitle, ...Array(sWidth - 1).fill("")],
    [banner, ...Array(sWidth - 1).fill("")],
    [locText, ...Array(sWidth - 1).fill("")],
    ["", "DATE", "", ...dates.map(formatDisplayDate)],
    ["SR .NO", "DAYS", "", ...dates.map(weekdayUpper)],
    Array(sWidth).fill(""),
    ["SR.NO", "SUPERVISOR NAME", "CONTACT NO", ...Array(dates.length).fill("")],
  ];
  const sDataStart = sTable.length;
  supRows.forEach((p, idx) => {
    sTable.push([
      idx + 1,
      p.personName,
      p.contactNo || "",
      ...dates.map((d) => p.shifts.get(d) || ""),
    ]);
  });
  const sSheet = XLSX.utils.aoa_to_sheet(sTable);
  sSheet["!merges"] = [1, 2, 3].map((r) => ({
    s: { r, c: 0 },
    e: { r, c: sWidth - 1 },
  }));
  sSheet["!cols"] = [
    { wch: 8 },
    { wch: 22 },
    { wch: 15 },
    ...dates.map(() => ({ wch: 16 })),
  ];
  for (let r = 1; r < sTable.length; r++) {
    for (let c = 0; c < sWidth; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = (sSheet[addr] ||= { t: "s", v: "" });
      const inGrid =
        (r >= 4 && r <= 5) ||
        r === 7 ||
        (r >= sDataStart && r < sTable.length);
      const isOff = cell.v === "W/OFF";
      cell.s = {
        font: {
          name: "Arial",
          sz: r <= 3 ? 11 : 10,
          bold: r <= 5 || r === 7 || isOff,
        },
        alignment: { vertical: "center", horizontal: "center", wrapText: true },
        ...(inGrid ? { border: boxBorder } : {}),
        ...(r === 4 || r === 5 || r === 7
          ? { fill: { fgColor: { rgb: "E8EDF2" } } }
          : isOff
            ? { fill: { fgColor: { rgb: "FFF3CD" } } }
            : {}),
      };
    }
  }
  XLSX.utils.book_append_sheet(wb, sSheet, "SUPERVISOR");

  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}
