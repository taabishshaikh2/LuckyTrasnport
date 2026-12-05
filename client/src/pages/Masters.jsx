import {routeSite} from "../../../shared/routeSites.js";
import LocationCards from "../features/LocationCards";
import {RecoveryRequests} from "../features/PasswordRecovery";
import TripScroll from "../features/TripScroll";
import TripRow from "../features/TripRow";
import BrandedImport from "../features/BrandedImport";
import {logAdcAmounts} from "../../../shared/brandedLogs.js";
import {download} from "../api/client";
import React, { useState, useEffect } from "react";

import { Link, useSearchParams } from "react-router-dom";

import { useData } from "../hooks/useData";

import { api, message } from "../api/client";

import { config } from "../features/masterConfig";

import { State, Field, Badge } from "../components/UI";

export default function Masters({ entity, user, vehicleKind }) {

  const [logMonth,setLogMonth]=useState(new Date().toISOString().slice(0,7)),[logVehicle,setLogVehicle]=useState("");
  const [showDeleted, setShowDeleted] = useState(false);
  const [undoId, setUndoId] = useState("");
  const [params, setParams] = useSearchParams();

  const cfg = config[entity],

    records = useData("/masters/" + entity + (entity === "users" ? "" : "?" + new URLSearchParams({ ...(entity === "brandedLogs" ? { month: logMonth } : {}), ...(showDeleted ? { archived: "true" } : {}) }))),

    vehicles = useData("/masters/vehicles"),

    routes = useData("/masters/routes"),

    drivers = useData("/masters/drivers"),

    customers = useData("/masters/customers"),

    fleetRates = useData("/masters/fleetRates"), shifts = useData("/settings/shifts");


  const offDates=useData("/masters/weeklyOffs?month="+logMonth);
  const adcAmounts=new Map();
  for(const v of vehicles.data||[]){const rows=(records.data||[]).filter(l=>l.vehicleId===v._id && String(l.date).slice(0,7)===logMonth);for(const customerId of new Set(rows.map(l=>l.customerId))){const selected=rows.filter(l=>l.customerId===customerId);const offs=(offDates.data||[]).filter(o=>o.vehicleId===v._id && o.customerId===customerId && String(o.date).slice(0,7)===logMonth);for(const [id,amount] of logAdcAmounts(selected,v.shiftHours,v.adcRate||0,offs.length||undefined,undefined,offs))adcAmounts.set(id,amount);}}
  const [search, setSearch] = useState(""),

    [filter, setFilter] = useState(""),

    [edit, setEdit] = useState(params.has("new") ? { ...cfg.defaults,...(entity==="vehicles"&&vehicleKind?{branded:vehicleKind==="Branded"}:{}),...(["fleetRates","fleetManagers","fuelCharges","vehicleExpenses","airportExpenses"].includes(entity)?{site:"Branded"}:{}) } : null),

    [detail, setDetail] = useState(null),

    [error, setError] = useState(""),

    [busy, setBusy] = useState(false),

    [success, setSuccess] = useState("");

  const canEdit =

    !["rates", "routes", "users", "agreements", "fleetRates", "tripRates", "cityRates", "fleetManagers"].includes(entity) || user.role === "ADMIN";

  useEffect(() => {

    if (params.has("new")) {

      setEdit({ ...cfg.defaults,...(entity==="vehicles"&&vehicleKind?{branded:vehicleKind==="Branded"}:{}),...(["fleetRates","fleetManagers","fuelCharges","vehicleExpenses","airportExpenses"].includes(entity)?{site:"Branded"}:{}) });

      setParams({}, { replace: true });

    }

  }, [params.toString()]);

  const change = (k, v) => setEdit((x) => ({ ...x, [k]: v,

    ...(entity === "agreements" && ["customerId","site","vehicleId","shiftHours"].includes(k) ? {fleetRateId:""} : {}) }));

  async function save(e) {

    e.preventDefault();

    setBusy(true);

    setError("");

    try {

      const payload = { ...edit,...(entity==="routes"&&edit.category==="Regular"?{category:"Special",site:routeSite(edit)}:{}),...(entity==="vehicles"?{tollEntryMonthly:0}:{}) };

      for (const f of cfg.fields)

        if (f.type === "date" && payload[f.name])

          payload[f.name] = String(payload[f.name]).slice(0, 10);

      if (entity === "agreements" && !payload.fleetRateId) throw new Error("Select a rate chart before saving this shift");

      if (entity === "rates" && payload.maxKm === "") payload.maxKm = null;

      if (entity === "users" && !payload.password) delete payload.password;

      await api[edit._id ? "patch" : "post"](

        "/masters/" + entity + (edit._id ? "/" + edit._id : ""),

        payload,

      );

      setEdit(null);

      records.reload();

      setSuccess("Record saved");

    } catch (e) {

      setError(message(e));

    } finally {

      setBusy(false);

    }

  }

  async function archive(targetId = detail?._id) {
    if (!targetId) return;
    setBusy(true);
    setError("");
    try {
      await api.delete("/masters/" + entity + "/" + targetId);
      setDetail(null);
      setUndoId(targetId);
      records.reload();
      setSuccess("Record deleted. You can undo or restore it from Show deleted.");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function restore(targetId) {
    setBusy(true);
    setError("");
    try {
      await api.post("/masters/" + entity + "/" + targetId + "/restore");
      setDetail(null);
      setUndoId("");
      records.reload();
      setSuccess("Record restored.");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  const optionsFor = (name) =>
    name === "shiftHours" ? shifts.data?.entries.map(s=>({value:String(s.hours),label:s.hours+" hours - "+s.monthlyKm+" KM"})) :

    name === "vehicleType" && ["tripRates","cityRates"].includes(entity) ? [...new Set((vehicles.data || []).map(v=>v.vehicleType === "Custom" ? v.customVehicleType || "Custom" : v.vehicleType))] :

    name === "vehicleType" && entity === "fleetRates" ? [...new Set((vehicles.data || []).map(v=>v.vehicleType))] :

    name === "fleetRateId" ? fleetRates.data?.filter(r=>r.active && r.customerId===edit?.customerId && r.site===edit?.site && Number(r.shiftHours)===Number(edit?.shiftHours) && r.vehicleType===vehicles.data?.find(v=>v._id===edit?.vehicleId)?.vehicleType).map(r=>({value:r._id,label:r.name})) :

    name === "assignedVehicleId" || name === "vehicleId"

      ? vehicles.data?.filter(v=>!["brandedLogs","weeklyOffs"].includes(entity) || v.branded).map((v) => ({ value: v._id, label: v.vehicleNumber+"  /  "+v.vehicleType }))

      : name === "customerId" ? customers.data?.map(v=>({value:v._id,label:v.companyName}))

      : name === "routeId"

        ? routes.data?.map((v) => ({ value: v._id, label: v.routeName }))

        : name === "driverId"

          ? drivers.data?.map((v) => ({ value: v._id, label: v.fullName }))

          : undefined;

  return (

    <>

      <div className="page-head">

        <div>

          <p className="eyebrow">YOUR BUSINESS</p>

          <h1>{cfg.title}</h1>

        </div>

        {canEdit && (

          <button

            onClick={() => {

              setEdit({ ...cfg.defaults,...(entity==="vehicles"&&vehicleKind?{branded:vehicleKind==="Branded"}:{}),...(["fleetRates","fleetManagers","fuelCharges","vehicleExpenses","airportExpenses"].includes(entity)?{site:"Branded"}:{}) });

              setError("");

            }}

          >

            + Add

          </button>

        )}

      </div>

      {entity === "weeklyOffs" && <p>Without off dates, billing allows one weekly off per seven days (four in a full month). When off dates are logged, billing uses those dates. Each off removes the vehicle's assigned 8/16/24 duty hours from included hours.</p>}
      {entity === "brandedLogs" && <p>One row = one 8-hour work entry. Its saved billing shift stays unchanged when the vehicle shift changes. Edit a log to correct its billing shift; use the invoice override to change only a bill period. Total KM = closing minus opening. Loaded / held rows have zero KM. Shifts worked on logged weekly-off dates incur ADC immediately. Other excess duty is calculated monthly without counting off-day shifts twice; airport entry fees remain outside GST.</p>}
      {entity === "tripRates" && <p>Save once per vehicle type. Above 150 KM uses the actual distance times the per-KM rate. Up to 150 KM includes 8 hours; above 150 KM detention applies only to PNQ trips after 16 hours.</p>}

      {entity === "agreements" && <p>Select the vehicle and rate chart. Included monthly KM: 8 hours = 3,000; 16 = 4,000; 24 = 5,000. Fuel and expenses have their own pages.</p>}

      {entity === "fleetRates" && <p>Rates apply by vehicle type, site and assigned shift. Additional services are charged per 8-hour shift, including exact fractions of a shift.</p>}

      {entity === "fuelCharges" && <p>Select the vehicle and billing period, then enter its mileage and fuel rate. Actual KM comes from approved trip records.</p>}

      {entity === "vehicleExpenses" && <p>Record each charge once here. These charges are added to the variable invoice for the selected vehicle and dates.</p>}

      {entity === "airportExpenses" && <p>Airport entry fees are reimbursed after GST. GST is never applied to these records.</p>}

      {success && (
        <div className="success row" role="status">
          <span>{success}</span>
          {undoId && entity !== "users" && (
            <button
              type="button"
              className="quiet"
              disabled={busy}
              onClick={() => restore(undoId)}
            >
              Undo delete
            </button>
          )}
        </div>
      )}

      {error && (

        <p className="error" role="alert">

          {error}

        </p>

      )}

      <div className="filters">

        <input

          aria-label="Search records"

          placeholder="Search records..."

          value={search}

          onChange={(e) => setSearch(e.target.value)}

        />

        <select

          aria-label="Filter status"

          value={filter}

          onChange={(e) => setFilter(e.target.value)}

        >

          <option value="">All statuses</option>

          {[

            ...new Set(

              records.data?.map((x) => x.status || (x.active == null ? "Recorded" : String(x.active))) || [],

            ),

          ].map((s) => (

            <option key={s}>{s}</option>

          ))}

        </select>

        {entity !== "users" && (
          <label className="check-row" style={{ margin: 0 }}>
            <input
              type="checkbox"
              checked={showDeleted}
              onChange={(e) => {
                setShowDeleted(e.target.checked);
                setUndoId("");
                setError("");
              }}
            />
            Show deleted
          </label>
        )}

      </div>

      {entity==="users"&&user.role==="ADMIN"&&<RecoveryRequests/>}
      {entity==="brandedLogs" && <div className="filters"><input aria-label="Log month" type="month" value={logMonth} onChange={e=>setLogMonth(e.target.value)}/><select aria-label="Branded vehicle" value={logVehicle} onChange={e=>setLogVehicle(e.target.value)}><option value="">All branded vehicles</option>{vehicles.data?.filter(v=>v.branded).map(v=><option key={v._id} value={v._id}>{v.vehicleNumber}</option>)}</select><button onClick={async()=>{try{await download("/exports/branded-logs.xlsx?month="+logMonth+(logVehicle?"&vehicleId="+logVehicle:""),"branded-shift-log.xlsx");}catch(e){setError(message(e));}}}>Export branded log Excel</button><BrandedImport customers={customers.data||[]} onImported={count=>{records.reload();setSuccess(count+" branded shifts imported");}}/></div>}
      <State {...records}>
        {entity==="routes"&&<LocationCards records={records.data||[]} search={search} filter={filter} onOpen={record=>{setDetail(record);setError("");}}/>}

        {entity === "cityRates" && <div className="sheet-scroll"><table className="trip-sheet"><thead><tr>{["Vehicle type","Vehicle make / model","Trip / 8 Hr","New rate","Additional hour cost","Status",...(canEdit?["Action"]:[])].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{records.data?.filter(x=>JSON.stringify(x).toLowerCase().includes(search.toLowerCase())&&(!filter||String(x.active)===filter)).map(x=><tr key={x._id}><td><button className="quiet" onClick={()=>setDetail(x)}>{x.vehicleType}</button></td><td>{x.makeModel}</td><td>1</td>{["tripRate","overtimeRate"].map(k=><td key={k}>{Number(x[k]||0).toFixed(2)}</td>)}<td>{x.active?"Active":"Inactive"}</td>{canEdit&&<td>{showDeleted?<button type="button" className="quiet" disabled={busy} onClick={()=>restore(x._id)}>Restore</button>:<button type="button" className="danger" disabled={busy} onClick={()=>archive(x._id)}>Delete</button>}</td>}</tr>)}</tbody></table></div>}
        {entity === "tripRates" && <div className="sheet-scroll"><table className="trip-sheet"><thead><tr><th>Vehicle type</th><th>Vehicle make / model</th><th>0-50 KM</th><th>Above 50-150 KM</th><th>Above 150 KM / KM</th><th>Detention after 8 hrs</th><th>PNQ detention after 16 hrs</th><th>Status</th>{canEdit&&<th>Action</th>}</tr></thead><tbody>{records.data?.filter(x=>JSON.stringify({...x,customerName:customers.data?.find(c=>c._id===String(x.customerId))?.companyName}).toLowerCase().includes(search.toLowerCase()) && (!filter || String(x.active)===filter)).map(x=><tr key={x._id}><td><button className="quiet" onClick={()=>setDetail(x)}>{x.vehicleType}</button></td><td>{x.makeModel}</td>{["upTo50","upTo150","above150","overtimeRate","pnqOvertimeRate"].map(k=><td key={k}>{Number(x[k]||0).toFixed(2)}</td>)}<td>{x.active ? "Active" : "Inactive"}</td>{canEdit&&<td>{showDeleted?<button type="button" className="quiet" disabled={busy} onClick={()=>restore(x._id)}>Restore</button>:<button type="button" className="danger" disabled={busy} onClick={()=>archive(x._id)}>Delete</button>}</td>}</tr>)}</tbody></table></div>}

        {entity === "brandedLogs" && <TripScroll><table className="trip-sheet"><thead><tr>{["Status","Date","Vehicle no.","Opening KM","Closing KM","Total KM","Opening time","Closing time","Total hours","Additional service charges","Domestic airport entry","Actions"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{records.data?.filter(x=>String(x.date).slice(0,7)===logMonth && (!logVehicle || x.vehicleId===logVehicle) && JSON.stringify(x).toLowerCase().includes(search.toLowerCase())).map(x=><TripRow key={x._id} id={x._id} label={x.logId || String(x.date).slice(0,10)} onOpen={()=>setDetail(x)}><td><Badge>{showDeleted?"Deleted":"Active · Saved"}</Badge></td><td><button className="quiet" onClick={()=>setDetail(x)}>{String(x.date).slice(0,10)}</button></td><td>{vehicles.data?.find(v=>v._id===x.vehicleId)?.vehicleNumber}</td><td>{x.held?"Loaded / held: "+x.holdLocation:x.openingKm}</td><td>{x.held?x.holdLocation:x.closingKm}</td><td>{x.distanceKm}</td><td>{x.openingTime}</td><td>{x.closingTime}</td><td>{x.totalHours}</td><td>{adcAmounts.has(x._id)?Number(adcAmounts.get(x._id)).toFixed(2):"Choose billing shift"}</td><td>{Number(x.airportFee||0).toFixed(2)}</td><td>{canEdit&&(showDeleted?<button type="button" className="quiet" disabled={busy} onClick={()=>restore(x._id)}>Restore</button>:<div className="actions" style={{margin:0}}><button type="button" className="quiet" onClick={()=>setEdit({...x})}>Edit</button><button type="button" className="danger" disabled={busy} onClick={()=>archive(x._id)}>Delete</button></div>)}</td></TripRow>)}</tbody></table></TripScroll>}
        {entity === "accPasses" && <><p>Save one total per billing customer, site and calendar month. Charged once when that month has selected trips.</p><div className="sheet-scroll"><table className="trip-sheet"><thead><tr><th>Billing customer</th><th>Site</th><th>Month</th><th>ACC daily & monthly pass</th><th>Actions</th></tr></thead><tbody>{records.data?.filter(x=>JSON.stringify(x).toLowerCase().includes(search.toLowerCase())).map(x=><tr key={x._id}><td>{customers.data?.find(c=>c._id===x.customerId)?.companyName}</td><td>{x.site}</td><td>{x.month}</td><td>₹{Number(x.amount||0).toFixed(2)}</td><td><div className="actions" style={{margin:0}}><button type="button" className="quiet" onClick={()=>setDetail(x)}>View / edit</button>{canEdit&&(showDeleted?<button type="button" className="quiet" disabled={busy} onClick={()=>restore(x._id)}>Restore</button>:<button type="button" className="danger" disabled={busy} onClick={()=>archive(x._id)}>Delete</button>)}</div></td></tr>)}</tbody></table></div></>}
        <div className="card-grid" style={["tripRates","cityRates","brandedLogs","accPasses","routes"].includes(entity) ? {display:"none"} : undefined}>

          {records.data

            ?.filter(

              (x) =>

                JSON.stringify({...x,customerName:customers.data?.find(c=>c._id===String(x.customerId))?.companyName})

                  .toLowerCase()

                  .includes(search.toLowerCase()) &&

                (!vehicleKind || x.branded===(vehicleKind==="Branded")) &&
                (!filter || (x.status || (x.active == null ? "Recorded" : String(x.active))) === filter),

            )

            .map((x) => (

              <button

                className="record card"

                key={x._id}

                onClick={() => {

                  setDetail(x);

                  setError("");

                }}

              >

                <span className="record-id">{x[cfg.id]}</span>

                <h3>{x[cfg.label]}</h3>

                <p>

                  {entity === "rates"

                    ? x.billingMethod +

                      "  /  " +

                      x.minKm +

                      "-" +

                      (x.maxKm ?? "unlimited") +

                      " KM"

                    : x.phone ||

                      x.vehicleType ||

                      x.pickupLocation ||

                      x.role ||

                      x.city}

                </p>

                <Badge>{x.status || (x.active == null ? "Recorded" : x.active ? "Active" : "Inactive")}</Badge>

              </button>

            ))}

        </div>

        {records.data?.length === 0 && (

          <div className="state">

            No records yet. Add your first {entity.slice(0, -1)}.

          </div>

        )}

      </State>

      {detail && (

        <div className="modal-backdrop">

          <section className="modal">

            <div className="page-head">

              <h2>{detail[cfg.label]}</h2>

              <button className="quiet" onClick={() => setDetail(null)}>

                Close

              </button>

            </div>

            <dl>

              {cfg.fields

                .filter((f) => f.name !== "password")

                .map((f) => (

                  <React.Fragment key={f.name}>

                    <dt>{f.label}</dt>

                    <dd>

                      {f.type === "date"

                        ? String(detail[f.name] || "").slice(0, 10)

                        : String(entity==="vehicles" && f.name==="parkingMonthly" ? Number(detail.parkingMonthly||0)+Number(detail.tollEntryMonthly||0) : f.name==="customerId" ? (customers.data?.find(c=>c._id===String(detail[f.name]))?.companyName || "Customer unavailable") : (optionsFor(f.name) || f.options)?.find(o=>typeof o!=="string" && String(o.value)===String(detail[f.name]))?.label ?? detail[f.name] ?? "-")}

                    </dd>

                  </React.Fragment>

                ))}

            </dl>

            {canEdit && (

              <div className="actions">

                {entity === "vehicles" && !detail.archived && (
                  <Link
                    className="button quiet"
                    to={"/maintenance?vehicleId=" + detail._id}
                    onClick={() => setDetail(null)}
                  >
                    Maintenance records
                  </Link>
                )}

                {detail.archived ? (
                  <button disabled={busy} onClick={() => restore(detail._id)}>
                    Restore record
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        setEdit({
                          ...detail,
                          ...(entity === "routes" && detail.category === "Regular"
                            ? { category: "Special", site: routeSite(detail) }
                            : {}),
                          ...(entity === "vehicles"
                            ? {
                                parkingMonthly:
                                  Number(detail.parkingMonthly || 0) +
                                  Number(detail.tollEntryMonthly || 0),
                                tollEntryMonthly: 0,
                              }
                            : {}),
                        });
                        setDetail(null);
                      }}
                    >
                      Edit record
                    </button>

                    {entity !== "users" && (
                      <button
                        disabled={busy}
                        className="danger"
                        onClick={() => archive(detail._id)}
                      >
                        Delete
                      </button>
                    )}
                  </>
                )}

              </div>

            )}

          </section>

        </div>

      )}

      {edit && (

        <div className="modal-backdrop">

          <form className="modal" onSubmit={save}>

            <div className="page-head">

              <h2>

                {edit._id ? "Edit" : "Add"}  /  {cfg.title}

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

              {cfg.fields.filter(f=>!(f.name==="site" && ["fleetRates","fleetManagers","fuelCharges","vehicleExpenses","airportExpenses"].includes(entity))).filter(f=>entity!=="vehicles" || (edit?.branded ? f.name!=="branded" : ["vehicleNumber","vehicleType","insuranceValid","insuranceExpiry","pucValid","pucExpiry","fitnessValid","fitnessExpiry"].includes(f.name))).filter(f=>entity!=="vehicles" || ((f.name!=="insuranceExpiry" || edit.insuranceValid)&&(f.name!=="pucExpiry" || edit.pucValid)&&(f.name!=="fitnessExpiry" || edit.fitnessValid)&&(f.name!=="advertisingExpiry" || edit.advertisingValid))).map((f) => (

                <Field

                  key={f.name}

                  {...f}

                  required={[

                    "vehicleId", "customerId", "site", "fleetRateId", "periodFrom", "periodTo", "effectiveFrom", "date",

                    "vehicleNumber",

                    "vehicleType",

                    "fullName",

                    "companyName",

                    "routeName",

                    "pickupLocation",

                    "dropLocation",

                    "username",

                    "name",

                    "stateCode",

                  ].includes(f.name) || (entity==="vehicles"&&["insuranceExpiry","pucExpiry","fitnessExpiry","advertisingExpiry"].includes(f.name)) || (entity==="brandedLogs"&&f.name==="shiftHours")}

                  options={entity==="vehicles"&&!edit.branded ? undefined : optionsFor(f.name) || f.options}

                  value={

                    f.type === "date"

                      ? String(edit[f.name] || "").slice(0, 10)

                      : edit[f.name]

                  }

                  onChange={change}

                />

              ))}

            </div>

            {error && <p className="error">{error}</p>}

            <button className="wide" disabled={busy}>

              {busy ? "Saving..." : "Save record"}

            </button>

          </form>

        </div>

      )}

    </>

  );

}

