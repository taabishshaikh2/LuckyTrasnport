import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useData } from "../hooks/useData";
import { api, message, download } from "../api/client";
import { State, Field, currency, date, today } from "../components/UI";

const emptyForm = (vehicleId = "") => ({
  vehicleId,
  workDone: "",
  date: today(),
  location: "",
  invoiceNumber: "",
  amount: "",
  notes: "",
});

export default function Maintenance() {
  const [params, setParams] = useSearchParams();
  const selectedVehicleId = params.get("vehicleId") || "";
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [showDeleted, setShowDeleted] = useState(false);
  const [edit, setEdit] = useState(null);
  const [undoItem, setUndoItem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const vehicles = useData("/masters/vehicles");
  const records = useData(
    "/masters/maintenance?" +
      new URLSearchParams({
        ...(selectedVehicleId ? { vehicleId: selectedVehicleId } : {}),
        ...(showDeleted ? { archived: "true" } : {}),
      }),
  );

  useEffect(() => {
    setUndoItem(null);
    setError("");
  }, [selectedVehicleId, showDeleted]);

  const validDates = !from || !to || from <= to;
  const vehicleMap = new Map(
    (vehicles.data || []).map((v) => [String(v._id), v]),
  );
  const selectedVehicle = selectedVehicleId
    ? vehicleMap.get(selectedVehicleId)
    : null;

  const filtered = (records.data || []).filter((rec) => {
    const recDate = String(rec.date || "").slice(0, 10);
    if (from && recDate < from) return false;
    if (to && recDate > to) return false;
    if (!search.trim()) return true;
    const v = vehicleMap.get(String(rec.vehicleId));
    return JSON.stringify({
      ...rec,
      vehicleNumber: v?.vehicleNumber || "",
      vehicleType: v?.vehicleType || "",
    })
      .toLowerCase()
      .includes(search.toLowerCase());
  });

  const totalSpent = filtered.reduce(
    (sum, rec) => sum + Number(rec.amount || 0),
    0,
  );

  const perVehicleSummary = (vehicles.data || []).map((v) => {
    const rows = filtered.filter((r) => String(r.vehicleId) === String(v._id));
    return {
      vehicle: v,
      count: rows.length,
      total: rows.reduce((sum, r) => sum + Number(r.amount || 0), 0),
    };
  });

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const payload = {
        vehicleId: edit.vehicleId,
        workDone: edit.workDone,
        date: String(edit.date || "").slice(0, 10),
        location: edit.location,
        invoiceNumber: edit.invoiceNumber || "",
        amount:
          edit.amount === "" || edit.amount === null || edit.amount === undefined
            ? null
            : Number(edit.amount),
        notes: edit.notes || "",
      };
      await api[edit._id ? "patch" : "post"](
        "/masters/maintenance" + (edit._id ? "/" + edit._id : ""),
        payload,
      );
      setEdit(null);
      setSuccess("Maintenance record saved");
      records.reload();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeRecord(rec) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api.delete("/masters/maintenance/" + rec._id);
      setUndoItem(rec);
      setSuccess("Maintenance record deleted.");
      records.reload();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function restoreRecord(id) {
    setBusy(true);
    setError("");
    try {
      await api.post("/masters/maintenance/" + id + "/restore");
      setUndoItem(null);
      setSuccess("Maintenance record restored.");
      records.reload();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function exportExcel(includeAmount) {
    setError("");
    try {
      const qs = new URLSearchParams({
        includeAmount: String(includeAmount),
        ...(selectedVehicleId ? { vehicleId: selectedVehicleId } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
      });
      const prefix = selectedVehicle
        ? selectedVehicle.vehicleNumber
        : "all-vehicles";
      const suffix = includeAmount ? "with-amount" : "without-amount";
      await download(
        "/exports/maintenance.xlsx?" + qs,
        `maintenance-${prefix}-${suffix}.xlsx`,
      );
    } catch (err) {
      setError(message(err));
    }
  }

  return (
    <>
      {selectedVehicleId && (
        <button
          type="button"
          className="quiet"
          onClick={() => setParams({})}
          style={{ marginBottom: 12 }}
        >
          ← All vehicles maintenance
        </button>
      )}
      <div className="page-head">
        <div>
          <p className="eyebrow">FLEET CARE</p>
          <h1>
            {selectedVehicle
              ? `${selectedVehicle.vehicleNumber} · Maintenance`
              : "Vehicle maintenance"}
          </h1>
        </div>
        <button
          onClick={() => {
            setEdit(emptyForm(selectedVehicleId));
            setError("");
          }}
        >
          + Add maintenance
        </button>
      </div>
      <p className="muted">
        Log every service, insurance, PUC, washing, or spare part expense per
        vehicle. Invoice number and amount are optional.
      </p>

      <div className="card form-grid">
        {!selectedVehicleId && (
          <Field
            name="vehicleId"
            label="Vehicle"
            options={(vehicles.data || []).map((v) => ({
              value: v._id,
              label: `${v.vehicleNumber} (${v.vehicleType})`,
            }))}
            value={selectedVehicleId}
            onChange={(_, v) => setParams(v ? { vehicleId: v } : {})}
          />
        )}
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
          name="search"
          label="Search work / location / invoice"
          value={search}
          onChange={(_, v) => setSearch(v)}
        />
      </div>

      {!validDates && (
        <p className="error">To date must be on or after From date.</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <div className="success row" role="status">
          <span>{success}</span>
          {undoItem && (
            <button
              type="button"
              className="quiet"
              disabled={busy}
              onClick={() => restoreRecord(undoItem._id)}
            >
              Undo delete
            </button>
          )}
        </div>
      )}

      <div className="actions">
        <button
          disabled={!validDates || showDeleted || !filtered.length}
          onClick={() => exportExcel(true)}
        >
          {selectedVehicle
            ? "Export vehicle (with amount)"
            : "Export all vehicles (with amount)"}
        </button>
        <button
          className="quiet"
          disabled={!validDates || showDeleted || !filtered.length}
          onClick={() => exportExcel(false)}
        >
          {selectedVehicle
            ? "Export vehicle (without amount)"
            : "Export all vehicles (without amount)"}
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

      <section className="card row">
        <div>
          <strong>
            {selectedVehicle
              ? `Total spent on ${selectedVehicle.vehicleNumber}`
              : "Total spent (filtered vehicles)"}
          </strong>
          <p className="muted" style={{ margin: 0 }}>
            {filtered.length} maintenance {filtered.length === 1 ? "entry" : "entries"}
          </p>
        </div>
        <strong style={{ fontSize: 22 }}>{currency(totalSpent)}</strong>
      </section>

      {!selectedVehicleId && !showDeleted && perVehicleSummary.length > 0 && (
        <>
          <h2>Vehicles</h2>
          <div className="card-grid" style={{ marginBottom: 24 }}>
            {perVehicleSummary.map(({ vehicle: v, count, total }) => (
              <button
                key={v._id}
                className="card record"
                onClick={() => setParams({ vehicleId: v._id })}
              >
                <span className="record-id">{v.vehicleId}</span>
                <h3>{v.vehicleNumber}</h3>
                <p>
                  {v.customVehicleType || v.vehicleType} · {count}{" "}
                  {count === 1 ? "record" : "records"}
                </p>
                <strong>Total spent: {currency(total)}</strong>
              </button>
            ))}
          </div>
        </>
      )}

      <h2>{showDeleted ? "Deleted maintenance records" : "Maintenance log"}</h2>
      <State {...records}>
        {filtered.length === 0 ? (
          <div className="state">
            {showDeleted
              ? "No deleted maintenance records."
              : "No maintenance records yet. Click '+ Add maintenance' to record work."}
          </div>
        ) : (
          <div className="sheet-scroll">
            <table className="trip-sheet">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Vehicle</th>
                  <th>What work</th>
                  <th>Where</th>
                  <th>Invoice</th>
                  <th>Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((rec) => {
                  const v = vehicleMap.get(String(rec.vehicleId));
                  return (
                    <tr key={rec._id}>
                      <td>{date(rec.date)}</td>
                      <td>
                        {v ? (
                          <button
                            type="button"
                            className="quiet"
                            onClick={() => setParams({ vehicleId: v._id })}
                          >
                            {v.vehicleNumber}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <strong>{rec.workDone}</strong>
                        {rec.notes ? (
                          <div className="muted" style={{ fontSize: 12 }}>
                            {rec.notes}
                          </div>
                        ) : null}
                      </td>
                      <td>{rec.location}</td>
                      <td>{rec.invoiceNumber || "—"}</td>
                      <td>
                        {rec.amount !== null &&
                        rec.amount !== undefined &&
                        rec.amount !== ""
                          ? currency(rec.amount)
                          : "—"}
                      </td>
                      <td>
                        <div className="actions" style={{ margin: 0 }}>
                          {showDeleted ? (
                            <button
                              type="button"
                              className="quiet"
                              disabled={busy}
                              onClick={() => restoreRecord(rec._id)}
                            >
                              Restore
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="quiet"
                                onClick={() => {
                                  setEdit({
                                    ...rec,
                                    date: String(rec.date || "").slice(0, 10),
                                    amount:
                                      rec.amount === null ||
                                      rec.amount === undefined
                                        ? ""
                                        : rec.amount,
                                  });
                                  setError("");
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="danger"
                                disabled={busy}
                                onClick={() => removeRecord(rec)}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </State>

      {edit && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={save}>
            <div className="page-head">
              <h2>
                {edit._id ? "Edit maintenance" : "Add vehicle maintenance"}
              </h2>
              <button
                type="button"
                className="quiet"
                onClick={() => setEdit(null)}
              >
                Close
              </button>
            </div>
            <div className="form-grid">
              <Field
                name="vehicleId"
                label="Vehicle"
                required
                options={(vehicles.data || []).map((v) => ({
                  value: v._id,
                  label: `${v.vehicleNumber} / ${v.vehicleType}`,
                }))}
                value={edit.vehicleId}
                onChange={(k, v) => setEdit((x) => ({ ...x, [k]: v }))}
              />
              <Field
                name="workDone"
                label="What work (e.g. Insurance, PUC, Washing, Spare part)"
                required
                value={edit.workDone}
                onChange={(k, v) => setEdit((x) => ({ ...x, [k]: v }))}
              />
              <Field
                name="date"
                label="When (date)"
                type="date"
                required
                value={String(edit.date || "").slice(0, 10)}
                onChange={(k, v) => setEdit((x) => ({ ...x, [k]: v }))}
              />
              <Field
                name="location"
                label="Where (workshop / vendor / location)"
                required
                value={edit.location}
                onChange={(k, v) => setEdit((x) => ({ ...x, [k]: v }))}
              />
              <Field
                name="invoiceNumber"
                label="Invoice no. (optional)"
                value={edit.invoiceNumber}
                onChange={(k, v) => setEdit((x) => ({ ...x, [k]: v }))}
              />
              <Field
                name="amount"
                label="Amount INR (optional)"
                type="number"
                value={edit.amount}
                onChange={(k, v) => setEdit((x) => ({ ...x, [k]: v }))}
              />
              <Field
                name="notes"
                label="Notes (optional)"
                type="textarea"
                value={edit.notes}
                onChange={(k, v) => setEdit((x) => ({ ...x, [k]: v }))}
              />
            </div>
            {error && <p className="error">{error}</p>}
            <button className="wide" disabled={busy}>
              {busy ? "Saving..." : "Save maintenance"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
