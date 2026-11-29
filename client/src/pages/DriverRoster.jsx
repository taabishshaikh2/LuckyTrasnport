import React, { useState } from "react";
import { useData } from "../hooks/useData";
import { api, message, download } from "../api/client";
import { State, Field, date, today } from "../components/UI";

const DRIVER_SHIFTS = ["1ST", "2ND", "3RD", "W/OFF"];
const SUPERVISOR_SHIFTS = [
  "7:00 TO 3:00PM",
  "3:00 TO 11:00PM",
  "11:00 TO 7:00AM",
  "W/OFF",
];
const WEEKDAYS = [
  { value: "", label: "No automatic W/OFF" },
  { value: "0", label: "Sunday W/OFF" },
  { value: "1", label: "Monday W/OFF" },
  { value: "2", label: "Tuesday W/OFF" },
  { value: "3", label: "Wednesday W/OFF" },
  { value: "4", label: "Thursday W/OFF" },
  { value: "5", label: "Friday W/OFF" },
  { value: "6", label: "Saturday W/OFF" },
];

function monthBounds(month) {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { from: month + "-01", to: last };
}

function dateRangeList(from, to) {
  if (!from || !to || from > to) return [];
  const start = new Date(from + "T00:00:00Z");
  const end = new Date(to + "T00:00:00Z");
  const count = Math.round((end - start) / 86400000) + 1;
  if (count > 93) return [];
  const list = [];
  for (let i = 0; i < count; i++) {
    list.push(new Date(+start + i * 86400000).toISOString().slice(0, 10));
  }
  return list;
}

function dayShort(iso) {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
}

export default function DriverRoster() {
  const currentMonth = today().slice(0, 7);
  const initial = monthBounds(currentMonth);
  const [roleType, setRoleType] = useState("DRIVER");
  const [month, setMonth] = useState(currentMonth);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [locationFilter, setLocationFilter] = useState("");
  const [showDeleted, setShowDeleted] = useState(false);
  const [modal, setModal] = useState(null);
  const [undoIds, setUndoIds] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const vehicles = useData("/masters/vehicles");
  const drivers = useData("/masters/drivers");
  const validRange = !!from && !!to && from <= to;
  const qs = new URLSearchParams({
    roleType,
    ...(validRange ? { from, to } : {}),
    ...(locationFilter ? { location: locationFilter } : {}),
    ...(showDeleted ? { archived: "true" } : {}),
  });
  const records = useData("/driver-roster?" + qs);

  const dates = dateRangeList(from, to);

  // Group rows by person + vehicle + location
  const people = [];
  const personMap = new Map();
  for (const row of records.data || []) {
    const key = [
      row.location || "",
      row.vehicleNumber || "",
      row.personName,
    ].join("||");
    if (!personMap.has(key)) {
      const item = {
        key,
        location: row.location || "BOM GTW",
        vehicleId: row.vehicleId || "",
        vehicleNumber: row.vehicleNumber || "",
        driverId: row.driverId || "",
        personName: row.personName,
        contactNo: row.contactNo || "",
        sortOrder: row.sortOrder || 0,
        cells: new Map(),
      };
      personMap.set(key, item);
      people.push(item);
    }
    personMap.get(key).cells.set(String(row.date).slice(0, 10), row);
  }

  function pickMonth(m) {
    setMonth(m);
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) {
      const b = monthBounds(m);
      setFrom(b.from);
      setTo(b.to);
    }
  }

  function openAddModal() {
    setError("");
    setModal({
      roleType,
      location: locationFilter || "BOM GTW",
      vehicleId: "",
      vehicleNumber: "",
      driverId: "",
      personName: "",
      contactNo: "",
      sortOrder: people.length + 1,
      from,
      to,
      shift: roleType === "DRIVER" ? "1ST" : "7:00 TO 3:00PM",
      weeklyOffDay: "",
    });
  }

  async function saveSchedule(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const rangeDates = dateRangeList(modal.from, modal.to);
      if (!rangeDates.length) {
        throw new Error("Select a valid date range (up to 93 days)");
      }
      const entries = rangeDates.map((d) => {
        const dow = String(new Date(d + "T00:00:00Z").getUTCDay());
        const isOff = modal.weeklyOffDay !== "" && dow === modal.weeklyOffDay;
        return {
          roleType: modal.roleType,
          location: modal.location || "BOM GTW",
          vehicleId: modal.vehicleId || "",
          vehicleNumber: modal.vehicleNumber || "",
          driverId: modal.driverId || "",
          personName: modal.personName,
          contactNo: modal.contactNo || "",
          sortOrder: Number(modal.sortOrder || 0),
          date: d,
          shift: isOff ? "W/OFF" : modal.shift,
        };
      });
      await api.put("/driver-roster/bulk", { entries });
      setModal(null);
      setSuccess(`Saved ${entries.length} roster entries.`);
      records.reload();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function updateCell(person, d, nextShift) {
    setError("");
    const existing = person.cells.get(d);
    try {
      if (!nextShift) {
        if (!existing) return;
        await api.delete("/driver-roster/" + existing._id);
        setUndoIds([existing._id]);
        setSuccess("Shift cleared.");
      } else {
        await api.post("/driver-roster", {
          roleType,
          location: person.location,
          vehicleId: person.vehicleId || "",
          vehicleNumber: person.vehicleNumber || "",
          driverId: person.driverId || "",
          personName: person.personName,
          contactNo: person.contactNo || "",
          sortOrder: person.sortOrder || 0,
          date: d,
          shift: nextShift,
        });
      }
      records.reload();
    } catch (err) {
      setError(message(err));
    }
  }

  async function deletePersonRow(person) {
    const ids = [...person.cells.values()].map((c) => c._id);
    if (!ids.length) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api.post("/driver-roster/archive-batch", { ids });
      setUndoIds(ids);
      setSuccess(`Removed ${person.personName} from this date range.`);
      records.reload();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function undoDelete(ids) {
    setBusy(true);
    setError("");
    try {
      await api.post("/driver-roster/restore-batch", { ids });
      setUndoIds(null);
      setSuccess("Roster entries restored.");
      records.reload();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function exportRoster() {
    setError("");
    try {
      const exportQs = new URLSearchParams({
        from,
        to,
        ...(locationFilter ? { location: locationFilter } : {}),
      });
      await download(
        "/exports/driver-roster.xlsx?" + exportQs,
        `driver-roster-${from}-to-${to}.xlsx`,
      );
    } catch (err) {
      setError(message(err));
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">OPERATIONS ROSTER</p>
          <h1>Driver & supervisor roster</h1>
        </div>
        <button onClick={openAddModal}>
          + Add {roleType === "DRIVER" ? "driver" : "supervisor"} schedule
        </button>
      </div>

      <div className="actions">
        {[
          ["DRIVER", "Drivers"],
          ["SUPERVISOR", "Supervisors"],
        ].map(([k, label]) => (
          <button
            key={k}
            className={roleType === k ? "" : "quiet"}
            onClick={() => {
              setRoleType(k);
              setUndoIds(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="card form-grid">
        <Field
          name="month"
          label="Month shortcut"
          type="month"
          value={month}
          onChange={(_, v) => pickMonth(v)}
        />
        <Field
          name="from"
          label="From date"
          type="date"
          value={from}
          onChange={(_, v) => setFrom(v)}
        />
        <Field
          name="to"
          label="To date"
          type="date"
          value={to}
          onChange={(_, v) => setTo(v)}
        />
        <Field
          name="location"
          label="Location & department (optional filter)"
          value={locationFilter}
          onChange={(_, v) => setLocationFilter(v)}
        />
      </div>

      {!validRange && (
        <p className="error">To date must be on or after From date.</p>
      )}
      {validRange && !dates.length && (
        <p className="error">Select a range of at most 93 days.</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <div className="success row" role="status">
          <span>{success}</span>
          {undoIds?.length > 0 && (
            <button
              type="button"
              className="quiet"
              disabled={busy}
              onClick={() => undoDelete(undoIds)}
            >
              Undo delete
            </button>
          )}
        </div>
      )}

      <div className="actions">
        <button
          disabled={!validRange || !dates.length || showDeleted}
          onClick={exportRoster}
        >
          Export Roster Excel ({from} to {to})
        </button>
        <label className="check-row" style={{ margin: 0 }}>
          <input
            type="checkbox"
            checked={showDeleted}
            onChange={(e) => setShowDeleted(e.target.checked)}
          />
          Show deleted
        </label>
      </div>

      <State {...records}>
        {showDeleted ? (
          (records.data || []).length === 0 ? (
            <div className="state">No deleted roster entries in this range.</div>
          ) : (
            <div className="sheet-scroll">
              <table className="trip-sheet">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Role</th>
                    <th>Vehicle</th>
                    <th>Name</th>
                    <th>Shift</th>
                    <th>Location</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(records.data || []).map((row) => (
                    <tr key={row._id}>
                      <td>{date(row.date)}</td>
                      <td>{row.roleType}</td>
                      <td>{row.vehicleNumber || "—"}</td>
                      <td>{row.personName}</td>
                      <td>{row.shift}</td>
                      <td>{row.location}</td>
                      <td>
                        <button
                          type="button"
                          className="quiet"
                          disabled={busy}
                          onClick={() => undoDelete([row._id])}
                        >
                          Restore
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : people.length === 0 ? (
          <div className="state">
            No {roleType.toLowerCase()} roster entries for {from} to {to}. Click{" "}
            <strong>+ Add {roleType === "DRIVER" ? "driver" : "supervisor"} schedule</strong>{" "}
            to build the roster.
          </div>
        ) : (
          <div className="sheet-scroll">
            <table className="trip-sheet">
              <thead>
                <tr>
                  {roleType === "DRIVER" ? (
                    <>
                      <th>Vehicle</th>
                      <th>Sr.</th>
                      <th>Driver Name</th>
                    </>
                  ) : (
                    <>
                      <th>Sr.</th>
                      <th>Supervisor Name</th>
                      <th>Contact No.</th>
                    </>
                  )}
                  <th>Location</th>
                  {dates.map((d) => (
                    <th key={d} style={{ minWidth: 96 }}>
                      <div>{d.slice(8, 10) + "-" + d.slice(5, 7)}</div>
                      <small>{dayShort(d)}</small>
                    </th>
                  ))}
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {people.map((p, idx) => (
                  <tr key={p.key}>
                    {roleType === "DRIVER" ? (
                      <>
                        <td>
                          <strong>{p.vehicleNumber || "—"}</strong>
                        </td>
                        <td>{idx + 1}</td>
                        <td>
                          <strong>{p.personName}</strong>
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{idx + 1}</td>
                        <td>
                          <strong>{p.personName}</strong>
                        </td>
                        <td>{p.contactNo || "—"}</td>
                      </>
                    )}
                    <td>{p.location}</td>
                    {dates.map((d) => {
                      const val = p.cells.get(d)?.shift || "";
                      const opts =
                        roleType === "DRIVER"
                          ? DRIVER_SHIFTS
                          : SUPERVISOR_SHIFTS;
                      return (
                        <td key={d} style={{ padding: 4 }}>
                          <select
                            aria-label={`${p.personName} ${d}`}
                            value={val}
                            onChange={(e) => updateCell(p, d, e.target.value)}
                            style={{
                              minHeight: 34,
                              padding: "4px 6px",
                              background:
                                val === "W/OFF" ? "#fff8e6" : undefined,
                            }}
                          >
                            <option value="">—</option>
                            {opts.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                            {val && !opts.includes(val) && (
                              <option value={val}>{val}</option>
                            )}
                          </select>
                        </td>
                      );
                    })}
                    <td>
                      <button
                        type="button"
                        className="danger"
                        disabled={busy}
                        onClick={() => deletePersonRow(p)}
                      >
                        Delete row
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </State>

      {roleType === "DRIVER" && (
        <section className="card" style={{ marginTop: 20 }}>
          <h3>Shift timings legend</h3>
          <dl>
            <dt>1ST</dt>
            <dd>07.00 TO 15.00</dd>
            <dt>2ND</dt>
            <dd>15.00 TO 23.00</dd>
            <dt>3RD</dt>
            <dd>23.00 TO 07.00</dd>
            <dt>W/OFF</dt>
            <dd>WEEKLY OFF</dd>
          </dl>
        </section>
      )}

      {modal && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={saveSchedule}>
            <div className="page-head">
              <h2>
                Add{" "}
                {modal.roleType === "DRIVER" ? "driver" : "supervisor"} roster
                schedule
              </h2>
              <button
                type="button"
                className="quiet"
                onClick={() => setModal(null)}
              >
                Close
              </button>
            </div>
            <div className="form-grid">
              <Field
                name="location"
                label="Location & department"
                required
                value={modal.location}
                onChange={(k, v) => setModal((x) => ({ ...x, [k]: v }))}
              />
              {modal.roleType === "DRIVER" && (
                <>
                  <Field
                    name="vehicleId"
                    label="Vehicle (from master, optional)"
                    options={(vehicles.data || []).map((v) => ({
                      value: v._id,
                      label: `${v.vehicleNumber} (${v.vehicleType})`,
                    }))}
                    value={modal.vehicleId}
                    onChange={(_, v) => {
                      const veh = (vehicles.data || []).find(
                        (item) => item._id === v,
                      );
                      setModal((x) => ({
                        ...x,
                        vehicleId: v,
                        vehicleNumber: veh ? veh.vehicleNumber : x.vehicleNumber,
                      }));
                    }}
                  />
                  <Field
                    name="vehicleNumber"
                    label="Vehicle no. (or short code e.g. 2797)"
                    value={modal.vehicleNumber}
                    onChange={(k, v) => setModal((x) => ({ ...x, [k]: v }))}
                  />
                  <Field
                    name="driverId"
                    label="Pick existing driver (optional)"
                    options={(drivers.data || []).map((d) => ({
                      value: d._id,
                      label: d.fullName,
                    }))}
                    value={modal.driverId}
                    onChange={(_, v) => {
                      const drv = (drivers.data || []).find(
                        (item) => item._id === v,
                      );
                      setModal((x) => ({
                        ...x,
                        driverId: v,
                        personName: drv ? drv.fullName : x.personName,
                        contactNo: drv?.phone || x.contactNo,
                      }));
                    }}
                  />
                </>
              )}
              <Field
                name="personName"
                label={
                  modal.roleType === "DRIVER"
                    ? "Driver name"
                    : "Supervisor name"
                }
                required
                value={modal.personName}
                onChange={(k, v) => setModal((x) => ({ ...x, [k]: v }))}
              />
              {modal.roleType === "SUPERVISOR" && (
                <Field
                  name="contactNo"
                  label="Contact number"
                  value={modal.contactNo}
                  onChange={(k, v) => setModal((x) => ({ ...x, [k]: v }))}
                />
              )}
              <Field
                name="from"
                label="From date"
                type="date"
                required
                value={modal.from}
                onChange={(k, v) => setModal((x) => ({ ...x, [k]: v }))}
              />
              <Field
                name="to"
                label="To date"
                type="date"
                required
                value={modal.to}
                onChange={(k, v) => setModal((x) => ({ ...x, [k]: v }))}
              />
              <Field
                name="shift"
                label="Default shift"
                required
                options={
                  modal.roleType === "DRIVER"
                    ? DRIVER_SHIFTS
                    : SUPERVISOR_SHIFTS
                }
                value={modal.shift}
                onChange={(k, v) => setModal((x) => ({ ...x, [k]: v }))}
              />
              <Field
                name="weeklyOffDay"
                label="Weekly off day (auto W/OFF)"
                options={WEEKDAYS}
                value={modal.weeklyOffDay}
                onChange={(k, v) => setModal((x) => ({ ...x, [k]: v }))}
              />
              <Field
                name="sortOrder"
                label="Row order"
                type="number"
                value={modal.sortOrder}
                onChange={(k, v) => setModal((x) => ({ ...x, [k]: v }))}
              />
            </div>
            {error && <p className="error">{error}</p>}
            <button className="wide" disabled={busy}>
              {busy ? "Saving..." : "Save roster schedule"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
