import React, { useState } from "react";
import { useData } from "../hooks/useData";
import { api, message } from "../api/client";
import { State, Badge, date } from "../components/UI";

export default function Archive() {
  const r = useData("/archive");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const items = r.data || [];
  const categories = [...new Set(items.map((i) => i.category))];
  const filtered = items.filter(
    (i) =>
      (!category || i.category === category) &&
      (!search.trim() ||
        `${i.category} ${i.title} ${i.subtitle}`
          .toLowerCase()
          .includes(search.toLowerCase())),
  );

  async function restore(item) {
    setBusyId(item._id);
    setError("");
    setSuccess("");
    try {
      if (item.kind === "master") {
        await api.post(`/masters/${item.entity}/${item._id}/restore`);
      } else if (item.kind === "trip") {
        await api.post(`/trips/${item._id}/archive`, { archived: false });
      } else if (item.kind === "roster") {
        await api.post(`/driver-roster/${item._id}/restore`);
      } else if (item.kind === "gst") {
        await api.post(`/gst/${item._id}/restore`);
      }
      setSuccess(`Restored "${item.title}" (${item.category}).`);
      r.reload();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusyId("");
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">RECOVERY</p>
          <h1>Archive &amp; deleted items</h1>
        </div>
        <button type="button" className="quiet" onClick={() => r.reload()}>
          Refresh
        </button>
      </div>
      <p className="muted">
        View all deleted vehicles, rates, trips, maintenance logs, roster
        entries, and other records. Click Restore to bring any item back.
      </p>

      <div className="filters">
        <input
          aria-label="Search archived items"
          placeholder="Search deleted items..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Filter category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories ({items.length})</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c} ({items.filter((i) => i.category === c).length})
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="success" role="status">
          {success}
        </p>
      )}

      <State {...r}>
        {filtered.length === 0 ? (
          <div className="state">No deleted items in archive.</div>
        ) : (
          <div className="card-grid">
            {filtered.map((item) => (
              <section className="card record" key={`${item.entity}:${item._id}`}>
                <div className="row">
                  <Badge>{item.category}</Badge>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {date(item.deletedAt)}
                  </span>
                </div>
                <h3 style={{ marginTop: 8 }}>{item.title}</h3>
                {item.subtitle && <p className="muted">{item.subtitle}</p>}
                <button
                  type="button"
                  disabled={busyId === item._id}
                  onClick={() => restore(item)}
                >
                  {busyId === item._id ? "Restoring..." : "Restore"}
                </button>
              </section>
            ))}
          </div>
        )}
      </State>
    </>
  );
}
