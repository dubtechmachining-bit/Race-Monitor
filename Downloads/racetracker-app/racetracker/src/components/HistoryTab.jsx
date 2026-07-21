import React, { useMemo, useState } from "react";
import { ArrowUpDown, Trash2 } from "lucide-react";
import { Field, TextInput, Select, Btn, EmptyState } from "./ui";
import { fmtDate, WEATHER_OPTIONS, WIND_DIRS } from "../lib/format";

export default function HistoryTab({ past, weekendById, updateSession }) {
  const [sortKey, setSortKey] = useState("date");
  const [sortDir, setSortDir] = useState("desc");
  const [trackFilter, setTrackFilter] = useState("all");
  const [editingId, setEditingId] = useState(null);

  const tracks = useMemo(() => {
    const set = new Set(past.map((s) => weekendById(s.weekendId)?.track).filter(Boolean));
    return Array.from(set);
  }, [past, weekendById]);

  const filtered = past.filter((s) => trackFilter === "all" || weekendById(s.weekendId)?.track === trackFilter);

  const sorted = filtered.slice().sort((a, b) => {
    let av, bv;
    if (sortKey === "date") { av = new Date(a.startTime); bv = new Date(b.startTime); }
    else if (sortKey === "trackTemp") { av = a.trackTemp ?? -Infinity; bv = b.trackTemp ?? -Infinity; }
    else if (sortKey === "weather") { av = a.weather || ""; bv = b.weather || ""; }
    else if (sortKey === "track") { av = weekendById(a.weekendId)?.track || ""; bv = weekendById(b.weekendId)?.track || ""; }
    if (av < bv) return sortDir === "asc" ? -1 : 1;
    if (av > bv) return sortDir === "asc" ? 1 : -1;
    return 0;
  });

  function toggleSort(key) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("desc"); }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>Session History</h1>
        <Select value={trackFilter} onChange={(e) => setTrackFilter(e.target.value)} className="max-w-xs">
          <option value="all">All tracks</option>
          {tracks.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
      </div>

      {sorted.length === 0 && <EmptyState text="No completed sessions yet. They'll show up here once their start time passes." />}

      {sorted.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-[#2A2F36]">
          <table className="w-full text-sm">
            <thead className="bg-[#15181C] text-[#8B929C]">
              <tr>
                <SortTh label="Date" active={sortKey === "date"} dir={sortDir} onClick={() => toggleSort("date")} />
                <SortTh label="Track" active={sortKey === "track"} dir={sortDir} onClick={() => toggleSort("track")} />
                <th className="text-left px-3 py-2.5 font-medium">Session</th>
                <SortTh label="Track Temp" active={sortKey === "trackTemp"} dir={sortDir} onClick={() => toggleSort("trackTemp")} />
                <th className="text-left px-3 py-2.5 font-medium">Air Temp</th>
                <SortTh label="Weather" active={sortKey === "weather"} dir={sortDir} onClick={() => toggleSort("weather")} />
                <th className="text-left px-3 py-2.5 font-medium">Wind</th>
                <th className="text-left px-3 py-2.5 font-medium">Humidity</th>
                <th className="text-left px-3 py-2.5 font-medium">Pressure</th>
                <th className="px-3 py-2.5"></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((s) => (
                <HistoryRow key={s.id} session={s} track={weekendById(s.weekendId)?.track} editing={editingId === s.id} onEdit={() => setEditingId(editingId === s.id ? null : s.id)} updateSession={updateSession} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SortTh({ label, active, dir, onClick }) {
  return (
    <th className="text-left px-3 py-2.5 font-medium cursor-pointer select-none" onClick={onClick}>
      <span className={`flex items-center gap-1 ${active ? "text-[#E8E9EA]" : ""}`}>
        {label} <ArrowUpDown size={11} className={active ? "text-[#00D26A]" : "text-[#565C66]"} />
        {active && <span className="text-[10px] text-[#565C66]">{dir === "asc" ? "↑" : "↓"}</span>}
      </span>
    </th>
  );
}

function HistoryRow({ session, track, editing, onEdit, updateSession }) {
  const [form, setForm] = useState({
    trackTemp: session.trackTemp ?? "", airTemp: session.airTemp ?? "", weather: session.weather || "",
    windSpeed: session.windSpeed ?? "", windDir: session.windDir || "", humidity: session.humidity ?? "",
    pressure: session.pressure ?? "", notes: session.notes || "",
  });

  async function save() {
    await updateSession(session.id, {
      trackTemp: form.trackTemp === "" ? null : Number(form.trackTemp),
      airTemp: form.airTemp === "" ? null : Number(form.airTemp),
      weather: form.weather,
      windSpeed: form.windSpeed === "" ? null : Number(form.windSpeed),
      windDir: form.windDir,
      humidity: form.humidity === "" ? null : Number(form.humidity),
      pressure: form.pressure === "" ? null : Number(form.pressure),
      notes: form.notes,
    });
    onEdit();
  }

  return (
    <>
      <tr className="border-t border-[#2A2F36] hover:bg-[#15181C]">
        <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">{fmtDate(session.startTime)}</td>
        <td className="px-3 py-2.5">{track || "—"}</td>
        <td className="px-3 py-2.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#1D2126] text-[#8B929C] border border-[#2A2F36]">{session.type}</span>
          {session.label ? <span className="ml-2 text-xs text-[#8B929C]">{session.label}</span> : null}
        </td>
        <td className="px-3 py-2.5 font-mono">{session.trackTemp != null ? `${session.trackTemp}°C` : "—"}</td>
        <td className="px-3 py-2.5 font-mono">{session.airTemp != null ? `${session.airTemp}°C` : "—"}</td>
        <td className="px-3 py-2.5">{session.weather || "—"}</td>
        <td className="px-3 py-2.5 font-mono">{session.windSpeed ? `${session.windSpeed}km/h ${session.windDir || ""}` : "—"}</td>
        <td className="px-3 py-2.5 font-mono">{session.humidity != null ? `${session.humidity}%` : "—"}</td>
        <td className="px-3 py-2.5 font-mono">{session.pressure != null ? `${session.pressure}hPa` : "—"}</td>
        <td className="px-3 py-2.5 text-right"><Btn variant="ghost" onClick={onEdit}>{editing ? "Close" : "Edit"}</Btn></td>
      </tr>
      {editing && (
        <tr className="border-t border-[#2A2F36] bg-[#0B0E11]">
          <td colSpan={10} className="px-3 py-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Field label="Track Temp (°C)"><TextInput type="number" value={form.trackTemp} onChange={(e) => setForm({ ...form, trackTemp: e.target.value })} /></Field>
              <Field label="Air Temp (°C)"><TextInput type="number" value={form.airTemp} onChange={(e) => setForm({ ...form, airTemp: e.target.value })} /></Field>
              <Field label="Weather">
                <Select value={form.weather} onChange={(e) => setForm({ ...form, weather: e.target.value })}>
                  <option value="">—</option>
                  {WEATHER_OPTIONS.map((w) => <option key={w}>{w}</option>)}
                </Select>
              </Field>
              <Field label="Humidity (%)"><TextInput type="number" value={form.humidity} onChange={(e) => setForm({ ...form, humidity: e.target.value })} /></Field>
              <Field label="Wind Speed (km/h)"><TextInput type="number" value={form.windSpeed} onChange={(e) => setForm({ ...form, windSpeed: e.target.value })} /></Field>
              <Field label="Wind Direction">
                <Select value={form.windDir} onChange={(e) => setForm({ ...form, windDir: e.target.value })}>
                  <option value="">—</option>
                  {WIND_DIRS.map((w) => <option key={w}>{w}</option>)}
                </Select>
              </Field>
              <Field label="Pressure (hPa)"><TextInput type="number" value={form.pressure} onChange={(e) => setForm({ ...form, pressure: e.target.value })} /></Field>
              <Field label="Notes"><TextInput value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Setup notes…" /></Field>
            </div>
            <div className="flex justify-end mt-3"><Btn variant="primary" onClick={save}>Save</Btn></div>
          </td>
        </tr>
      )}
    </>
  );
}
