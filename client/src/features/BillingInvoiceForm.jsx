import { siteOptions } from "../../../shared/routeSites.js";
import { addDaysIso } from "../../../shared/invoiceDueDate.js";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useData } from "../hooks/useData";
import { api, message } from "../api/client";
import { Field, today, currency, date } from "../components/UI";
import { TaxSummary } from "../pages/Invoices";

function VariableNarrationTables({ invoice }) {
  const fuel = invoice.lineItems.filter((l) =>
      l.description.startsWith("Fuel reimbursement"),
    ),
    adc = invoice.lineItems.filter((l) =>
      l.description.startsWith("Additional services"),
    );
  const remaining = invoice.lineItems.filter(
    (l) => !fuel.includes(l) && !adc.includes(l),
  );
  const vehicle = (l) =>
    (invoice.narration?.vehicles || []).find(
      (v) => v.vehicleNumber === l.vehicleNumber,
    );
  const table = (headers, rows) => (
    <div className="sheet-scroll">
      <table className="trip-sheet">
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, k) => (
                <td key={k}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <>
      {fuel.length > 0 && (
        <>
          <h3>Fuel cost</h3>
          {table(
            [
              "Vehicle",
              "Vehicle type",
              "Total KM",
              "Mileage (KM per litre / KG)",
              "Fuel rate",
              "Amount",
            ],
            fuel.map((l) => {
              const v = vehicle(l);
              return [
                l.vehicleNumber,
                v?.agreement?.vehicleType || "",
                v?.metrics?.distanceKm ??
                  Number(l.quantity) * Number(v?.agreement?.mileage || 0),
                v?.agreement?.mileage ?? "",
                currency(l.rate),
                currency(l.amount),
              ];
            }),
          )}
          <p>Fuel cost = total KM ÷ mileage × fuel rate.</p>
        </>
      )}
      {adc.length > 0 && (
        <>
          <h3>Additional service charges</h3>
          {table(
            [
              "Vehicle",
              "Vehicle type",
              "No. of days (24 hours)",
              "No. of shifts (8 hours)",
              "Rate per shift",
              "Amount",
            ],
            adc.map((l) => [
              l.vehicleNumber,
              vehicle(l)?.agreement?.vehicleType || "",
              (Number(l.quantity) / 3).toFixed(2),
              Number(l.quantity).toFixed(2),
              currency(l.rate),
              currency(l.amount),
            ]),
          )}
        </>
      )}
      {remaining.length > 0 && (
        <>
          <h3>Other charges</h3>
          {table(
            [
              "Vehicle",
              "Description",
              "Quantity",
              "Rate",
              "Amount",
              "Tax treatment",
            ],
            remaining.map((l) => [
              l.vehicleNumber || "Period",
              l.description,
              Number(l.quantity),
              currency(l.rate),
              currency(l.amount),
              l.taxable ? "Taxable" : "Other reimbursement",
            ]),
          )}
        </>
      )}
    </>
  );
}

export function Narration({ invoice }) {
  return (
    <section className="card">
      <h2>Narration / amount calculation</h2>
      <p>
        {invoice.billingType}
        {invoice.site ? "  /  " + invoice.site : ""}
        {"  /  "}
        {String(invoice.periodFrom).slice(0, 10)} to{" "}
        {String(invoice.periodTo).slice(0, 10)}
      </p>
      {invoice.billingType === "Variable" ? (
        <VariableNarrationTables invoice={invoice} />
      ) : (
        <div className="sheet-scroll">
          <table className="trip-sheet">
            <thead>
              <tr>
                {[
                  "Vehicle",
                  "Description",
                  "Quantity",
                  "Rate",
                  "Amount",
                  "Tax treatment",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invoice.lineItems.map((l, index) => (
                <tr key={index}>
                  <td>{l.vehicleNumber || "Manual / Period"}</td>
                  <td>{l.description}</td>
                  <td>
                    {Number(l.quantity || 0)
                      .toFixed(4)
                      .replace(/\.?0+$/, "")}
                  </td>
                  <td>{currency(l.rate)}</td>
                  <td>{currency(l.amount)}</td>
                  <td>{l.taxable ? "Taxable" : "Other reimbursement"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(invoice.narration?.vehicles || []).map((v) => (
        <p key={v.vehicleId}>
          {v.vehicleNumber}: {v.agreement.name}
          {v.metrics.reason ? " - " + v.metrics.reason : ""}
          <br />
          {invoice.billingType === "Variable"
            ? "Fuel basis: " +
              v.metrics.distanceKm +
              " KM / " +
              v.agreement.mileage +
              " mileage  x  " +
              currency(v.metrics.fuelRate ?? v.agreement.fuelRate)
            : "Shift: " +
              v.agreement.shiftHours +
              " hours  /  Contract KM: " +
              v.agreement.fixedKm +
              "  /  Rate: " +
              currency(v.agreement.fixedRate)}
        </p>
      ))}
      {(invoice.narration?.periodCharges || []).map((c, i) => (
        <p key={i}>
          {c.description}: {c.allocationNote}
        </p>
      ))}
    </section>
  );
}

export default function BillingInvoiceForm() {
  const routeRecords = useData("/masters/routes");
  const settings = useData("/settings");
  const nav = useNavigate(),
    customers = useData("/masters/customers"),
    trips = useData("/trips"),
    agreements = useData("/masters/agreements"),
    vehicles = useData("/masters/vehicles"),
    shifts = useData("/settings/shifts"),
    managers = useData("/masters/fleetManagers");
  const [value, setValue] = useState({
    customerId: "",
    site: "Branded",
    billingType: "Fixed",
    tripIds: [],
    vehicleIds: [],
    metrics: [],
    managerIds: [],
    periodCharges: [],
    manualItems: [{ description: "", quantity: 1, rate: 0, taxable: true }],
    periodFrom: today().slice(0, 7) + "-01",
    periodTo: today(),
    invoiceDate: today(),
    stateCode: "27",
    placeOfSupply: "Maharashtra",
    sacNo: "996601",
    cgstRate: 0,
    sgstRate: 0,
    igstRate: 0,
    description: "",
    roundToRupee: true,
    taxConfirmed: false,
    includeParking: false,
  });
  const [preview, setPreview] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");

  const dueDays = settings.data?.invoiceDueDays ?? 45;
  const autoDueDate = addDaysIso(value.invoiceDate, dueDays);

  const change = (k, v) => {
    setValue((x) => ({
      ...x,
      [k]: v,
      ...(k === "billingType"
        ? { site: v === "Adhoc" ? "Inbound" : v === "Manual" ? "" : "Branded" }
        : {}),
      ...(["customerId", "site", "billingType"].includes(k)
        ? { tripIds: [], vehicleIds: [], metrics: [], managerIds: [] }
        : {}),
    }));
    setPreview(null);
  };
  const metrics = (vehicleId, k, v) => {
    setValue((x) => {
      const previous = x.metrics.find((m) => m.vehicleId === vehicleId) || {
        vehicleId,
        reason: "",
      };
      const next = { ...previous, [k]: v };
      if (v === "" && k !== "reason") delete next[k];
      return {
        ...x,
        metrics: [...x.metrics.filter((m) => m.vehicleId !== vehicleId), next],
      };
    });
    setPreview(null);
  };
  const periodCharge = (index, k, v) =>
    change(
      "periodCharges",
      value.periodCharges.map((c, i) => (i === index ? { ...c, [k]: v } : c)),
    );
  const manualItem = (index, k, v) =>
    change(
      "manualItems",
      value.manualItems.map((c, i) => (i === index ? { ...c, [k]: v } : c)),
    );
  const eligible = (trips.data || []).filter(
    (t) =>
      String(t.customerId?._id) === value.customerId &&
      (!value.site || t.site === value.site) &&
      t.dutyKind !== "Branded" &&
      ["Approved", "Completed"].includes(t.status) &&
      t.periodFrom.slice(0, 10) >= value.periodFrom &&
      t.periodTo.slice(0, 10) <= value.periodTo,
  );
  const fleet = (vehicles.data || []).filter(
    (v) => v.branded && v.status !== "Inactive",
  );

  function buildPayload() {
    return {
      ...value,
      dueDate: autoDueDate,
      site: value.site || undefined,
      periodFrom:
        value.billingType === "Manual"
          ? value.periodFrom || value.invoiceDate
          : value.periodFrom,
      periodTo:
        value.billingType === "Manual"
          ? value.periodTo || value.invoiceDate
          : value.periodTo,
      manualItems: value.billingType === "Manual" ? value.manualItems : [],
    };
  }

  async function review(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setPreview(
        (await api.post("/invoices/preview", buildPayload())).data.data,
      );
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      const r = await api.post("/invoices", {
        ...buildPayload(),
        expectedTotal: preview.totalAmount,
        reviewToken: preview.reviewToken,
      });
      nav("/invoices/" + r.data.data._id);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  const readyToReview =
    value.taxConfirmed &&
    (value.billingType === "Adhoc"
      ? value.tripIds.length > 0
      : value.billingType === "Manual"
        ? value.manualItems.length > 0 &&
          value.manualItems.every(
            (m) => m.description.trim() && Number(m.quantity) > 0,
          )
        : value.vehicleIds.length > 0);

  return (
    <>
      <h1>Create invoice</h1>
      <p>
        Select the billing type, customer and period (or add manual items).
        Due date is set automatically to {dueDays} days from the invoice date.
      </p>
      {error && <p className="error">{error}</p>}
      {[customers, trips, agreements, vehicles].some((r) => r.error) && (
        <p className="error">Unable to load billing options. Reload the page.</p>
      )}
      <form onSubmit={review}>
        <section className="card form-grid">
          <Field
            name="customerId"
            label="Billing customer"
            required
            options={(customers.data || []).map((c) => ({
              value: c._id,
              label: c.companyName,
            }))}
            value={value.customerId}
            onChange={change}
          />
          {value.billingType === "Adhoc" && (
            <Field
              name="site"
              label="Site"
              required={false}
              options={[
                { value: "", label: "Legacy trips (site unspecified)" },
                ...siteOptions(routeRecords.data || [], trips.data || []),
              ]}
              value={value.site}
              onChange={change}
            />
          )}
          <Field
            name="billingType"
            label="Invoice type"
            required
            options={["Fixed", "Variable", "Adhoc", "Manual"]}
            value={value.billingType}
            onChange={change}
          />
          {value.billingType !== "Manual" && (
            <>
              <Field
                name="periodFrom"
                label="Billing period from"
                type="date"
                value={value.periodFrom}
                onChange={change}
              />
              <Field
                name="periodTo"
                label="Billing period to"
                type="date"
                value={value.periodTo}
                onChange={change}
              />
            </>
          )}
          <Field
            name="invoiceDate"
            label="Invoice date"
            type="date"
            value={value.invoiceDate}
            onChange={change}
          />
          <div className="field">
            <label>Due date (auto: {dueDays} days from invoice date)</label>
            <input
              type="text"
              readOnly
              value={autoDueDate ? date(autoDueDate) + ` (${autoDueDate})` : "—"}
            />
          </div>
          {[
            ["stateCode", "Supply state code", "text"],
            ["placeOfSupply", "Place of supply", "text"],
            ["sacNo", "SAC", "text"],
            ["cgstRate", "CGST %", "number"],
            ["sgstRate", "SGST %", "number"],
            ["igstRate", "IGST %", "number"],
            ["description", "Description (blank = generated)", "textarea"],
            ["roundToRupee", "Round to rupee", "checkbox"],
            ["taxConfirmed", "I verified tax configuration", "checkbox"],
          ].map(([name, label, type]) => (
            <Field
              key={name}
              name={name}
              label={label}
              type={type}
              value={value[name]}
              onChange={change}
            />
          ))}
        </section>

        {value.billingType === "Manual" ? (
          <section className="card">
            <h2>Manual invoice items</h2>
            <p className="muted">
              Add spare parts, repairs, miscellaneous charges, or any custom
              billing line items.
            </p>
            {value.manualItems.map((item, i) => (
              <div className="card form-grid" key={i}>
                <Field
                  name="description"
                  label="Item / spare part / service description"
                  required
                  value={item.description}
                  onChange={(k, v) => manualItem(i, k, v)}
                />
                <Field
                  name="quantity"
                  label="Quantity"
                  type="number"
                  required
                  value={item.quantity}
                  onChange={(k, v) => manualItem(i, k, v)}
                />
                <Field
                  name="rate"
                  label="Rate (INR)"
                  type="number"
                  required
                  value={item.rate}
                  onChange={(k, v) => manualItem(i, k, v)}
                />
                <Field
                  name="taxable"
                  label="Taxable (apply GST)"
                  type="checkbox"
                  value={item.taxable}
                  onChange={(k, v) => manualItem(i, k, v)}
                />
                <div className="row">
                  <strong>
                    Line total:{" "}
                    {currency(
                      Number(item.quantity || 0) * Number(item.rate || 0),
                    )}
                  </strong>
                  {value.manualItems.length > 1 && (
                    <button
                      type="button"
                      className="danger"
                      onClick={() =>
                        change(
                          "manualItems",
                          value.manualItems.filter((_, n) => n !== i),
                        )
                      }
                    >
                      Remove item
                    </button>
                  )}
                </div>
              </div>
            ))}
            <button
              type="button"
              className="quiet"
              onClick={() =>
                change("manualItems", [
                  ...value.manualItems,
                  { description: "", quantity: 1, rate: 0, taxable: true },
                ])
              }
            >
              + Add manual item
            </button>
          </section>
        ) : value.billingType === "Adhoc" ? (
          <section className="card">
            <h2>Select trips</h2>
            <Field
              name="includeParking"
              label="Include monthly parking/pass (non-taxable)"
              type="checkbox"
              value={value.includeParking}
              onChange={change}
            />
            <button
              type="button"
              className="quiet"
              onClick={() =>
                change(
                  "tripIds",
                  eligible.map((t) => t._id),
                )
              }
            >
              Select all matching trips
            </button>
            {!eligible.length && (
              <p>No approved adhoc trips match this customer, site and period.</p>
            )}
            {eligible.map((t) => (
              <label className="check-row" key={t._id}>
                <input
                  type="checkbox"
                  checked={value.tripIds.includes(t._id)}
                  onChange={(e) =>
                    change(
                      "tripIds",
                      e.target.checked
                        ? [...value.tripIds, t._id]
                        : value.tripIds.filter((id) => id !== t._id),
                    )
                  }
                />
                {t.tripId} / {t.vehicleNumber} / {currency(t.totalAmount)}
              </label>
            ))}
          </section>
        ) : (
          <section className="card">
            <h2>Select branded vehicles</h2>
            <p>
              Select branded vehicles. Billing uses the shift saved with the
              period&apos;s shift logs (8, 16, or 24 hours). If logs are missing
              or mixed, choose the billing shift override below. Fixed charges
              use the saved monthly KM allowance and matching monthly rate
              without day-based proration.
            </p>
            {!fleet.length && (
              <p>No branded vehicles. Add them in Vehicles first.</p>
            )}
            {fleet.map((v) => {
              const m = value.metrics.find((m) => m.vehicleId === v._id) || {};
              return (
                <div className="card" key={v._id}>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={value.vehicleIds.includes(v._id)}
                      onChange={(e) => {
                        const selected = e.target.checked
                          ? [...value.vehicleIds, v._id]
                          : value.vehicleIds.filter((id) => id !== v._id);
                        setValue((x) => ({
                          ...x,
                          vehicleIds: selected,
                          metrics: x.metrics.filter((m) =>
                            selected.includes(m.vehicleId),
                          ),
                        }));
                        setPreview(null);
                      }}
                    />
                    {v.vehicleNumber} / {v.vehicleType}
                  </label>
                  {value.vehicleIds.includes(v._id) && (
                    <Field
                      name="shiftHours"
                      label="Billing shift override (optional, this invoice only)"
                      options={[8, 16, 24].map((hours) => ({
                        value: String(hours),
                        label: hours + " hours",
                      }))}
                      value={m.shiftHours ?? ""}
                      onChange={(k, val) => metrics(v._id, k, val)}
                    />
                  )}
                  {value.billingType === "Variable" &&
                    value.vehicleIds.includes(v._id) && (
                      <p>
                        Branded shift logs, saved ADC/AMC rates, monthly parking
                        and toll/entry, and fuel mileage/rate will be read
                        automatically. Airport reimbursement is outside GST.
                      </p>
                    )}
                  {value.billingType === "Fixed" &&
                    value.vehicleIds.includes(v._id) && (
                      <p>
                        Monthly KM allowance is read from your Shift Settings (
                        {(shifts.data?.entries || [])
                          .map((s) => `${s.hours}h = ${s.monthlyKm} KM`)
                          .join(", ")}
                        ) based on the shift logs or override above.
                      </p>
                    )}
                </div>
              );
            })}
          </section>
        )}

        {value.billingType === "Fixed" && (
          <section className="card">
            <h2>Select fleet managers</h2>
            {(managers.data || [])
              .filter(
                (m) =>
                  m.active &&
                  m.customerId === value.customerId &&
                  (value.site === "Branded" || m.site === value.site),
              )
              .map((m) => (
                <label className="check-row" key={m._id}>
                  <input
                    type="checkbox"
                    checked={value.managerIds.includes(m._id)}
                    onChange={(e) =>
                      change(
                        "managerIds",
                        e.target.checked
                          ? [...value.managerIds, m._id]
                          : value.managerIds.filter((id) => id !== m._id),
                      )
                    }
                  />
                  {m.name} - {currency(m.monthlySalary)} / month
                </label>
              ))}
          </section>
        )}

        <details className="card">
          <summary>Optional adjustments / split allocation</summary>
          <p>
            Add only this invoice&apos;s share of monthly passes or other
            charges. Record how it was divided.
          </p>
          {value.periodCharges.map((c, i) => (
            <div className="card form-grid" key={i}>
              {[
                ["description", "Charge description", "text"],
                ["amount", "Allocated amount", "number"],
                ["taxable", "Taxable", "checkbox"],
                ["allocationNote", "Allocation explanation", "text"],
              ].map(([name, label, type]) => (
                <Field
                  key={name}
                  name={name}
                  label={label}
                  type={type}
                  value={c[name]}
                  onChange={(k, v) => periodCharge(i, k, v)}
                  required={type !== "checkbox"}
                />
              ))}
              <button
                type="button"
                className="quiet"
                onClick={() =>
                  change(
                    "periodCharges",
                    value.periodCharges.filter((_, n) => n !== i),
                  )
                }
              >
                Remove charge
              </button>
            </div>
          ))}
          <button
            type="button"
            className="quiet"
            onClick={() =>
              change("periodCharges", [
                ...value.periodCharges,
                {
                  description: "",
                  amount: 0,
                  taxable: true,
                  allocationNote: "",
                },
              ])
            }
          >
            + Add period charge
          </button>
        </details>
        <button disabled={busy || !readyToReview}>
          Calculate narration &amp; review
        </button>
      </form>
      {preview && (
        <>
          <Narration invoice={preview} />
          <TaxSummary i={preview} />
          <button disabled={busy} onClick={save}>
            Issue invoice
          </button>
        </>
      )}
    </>
  );
}
