import React, { useMemo, useState } from "react";
import { ScanLine, ChevronDown, ChevronRight, ArrowUpDown, Ban, Wrench } from "lucide-react";
import { Field, Select, TextInput, Btn, EmptyState } from "./ui";
import { fmtDateTime, fmtDate } from "../lib/format";
import { getTyreUsageStats } from "../lib/prepStatus";
import BarcodeScannerModal from "./BarcodeScannerModal";

const CORNERS = [
  { key: "lf", label: "LF" },
  { key: "rf", label: "RF" },
  { key: "lr", label: "LR" },
  { key: "rr", label: "RR" },
];

export default function TyresTab({ tyres, tyreLogs, cars, sessions, setupSheets, carById, registerTyre, logTyreEvent, updateTyre }) {
  const [scanning, setScanning] = useState(false);
  const [lookupTyre, setLookupTyre] = useState(null);
  const [pendingBarcode, setPendingBarcode] = useState(null);
  const [pendingExisting, setPendingExisting] = useState(null);
  const [sortKey, setSortKey] = useState("created");
  const [sortDir, setSortDir] = useState("desc");
  const [carFilter, setCarFilter] = useState("all");
  const [expandedId, setExpandedId] = useState(null);

  function handleDetected(barcode) {
    setScanning(false);
    const existing = tyres.find((t) => t.barcode === barcode);
    if (existing) {
      // known tyre: show the lookup card first, don't jump straight to editing
      setLookupTyre({ barcode, tyre: existing });
    } else {
      // unregistered tyre: nothing to look up, go straight to registration
      setPendingBarcode(barcode);
      setPendingExisting(null);
    }
  }

  function startLogFromLookup() {
    setPendingBarcode(lookupTyre.barcode);
    setPendingExisting(lookupTyre.tyre);
    setLookupTyre(null);
  }

  function closePrompt() {
    setPendingBarcode(null);
    setPendingExisting(null);
  }

  function lifeCount(tyreId) {
    return tyreLogs.filter((l) => l.tyreId === tyreId && l.eventType !== "registered").length;
  }

  const sets = useMemo(() => Array.from(new Set(tyres.map((t) => t.setLabel).filter(Boolean))), [tyres]);

  const filtered = tyres.filter((t) => carFilter === "all" || t.carId === carFilter);
  const sorted = filtered.slice().sort((a, b) => {
    let av, bv;
    if (sortKey === "created") { av = new Date(a.createdAt); bv = new Date(b.createdAt); }
    else if (sortKey === "life") { av = lifeCount(a.id); bv = lifeCount(b.id); }
    else if (sortKey === "car") { av = carById(a.carId)?.name || ""; bv = carById(b.carId)?.name || ""; }
    else if (sortKey === "set") { av = a.setLabel || ""; bv = b.setLabel || ""; }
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
        <h1 className="text-2xl font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>Tyre Log</h1>
        <div className="flex gap-2 flex-wrap">
          <Select value={carFilter} onChange={(e) => setCarFilter(e.target.value)} className="max-w-xs">
            <option value="all">All cars</option>
            {cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Btn variant="primary" onClick={() => setScanning(true)}><ScanLine size={16} /> Scan Tyre</Btn>
        </div>
      </div>

      {scanning && <BarcodeScannerModal onDetected={handleDetected} onClose={() => setScanning(false)} />}

      {lookupTyre && (
        <TyreLookupCard
          tyre={lookupTyre.tyre}
          car={carById(lookupTyre.tyre.carId)}
          stats={getTyreUsageStats(lookupTyre.tyre, tyreLogs, setupSheets)}
          life={lifeCount(lookupTyre.tyre.id)}
          onLog={startLogFromLookup}
          onClose={() => setLookupTyre(null)}
        />
      )}

      {pendingBarcode && (
        <TyrePrompt
          barcode={pendingBarcode}
          existing={pendingExisting}
          cars={cars}
          sessions={sessions}
          onCancel={closePrompt}
          onRegister={async (fields) => { await registerTyre({ barcode: pendingBarcode, ...fields }); closePrompt(); }}
          onLog={async (fields) => {
            const { carId, ...logFields } = fields;
            if (carId) await updateTyre(pendingExisting.id, { carId });
            await logTyreEvent(pendingExisting.id, logFields);
            closePrompt();
          }}
        />
      )}

      {tyres.length === 0 && <EmptyState text="No tyres scanned yet. Tap Scan Tyre to register the first one." />}

      {sorted.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-[#2A2F36]">
          <table className="w-full text-sm">
            <thead className="bg-[#15181C] text-[#8B929C]">
              <tr>
                <th className="text-left px-3 py-2.5 font-medium">Barcode</th>
                <SortTh label="Car" active={sortKey === "car"} dir={sortDir} onClick={() => toggleSort("car")} />
                <th className="text-left px-3 py-2.5 font-medium">Corner</th>
                <SortTh label="Set" active={sortKey === "set"} dir={sortDir} onClick={() => toggleSort("set")} />
                <SortTh label="Life" active={sortKey === "life"} dir={sortDir} onClick={() => toggleSort("life")} />
                <SortTh label="Registered" active={sortKey === "created"} dir={sortDir} onClick={() => toggleSort("created")} />
                <th className="text-left px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5"></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((t) => (
                <TyreRow
                  key={t.id}
                  tyre={t}
                  car={carById(t.carId)}
                  logs={tyreLogs.filter((l) => l.tyreId === t.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))}
                  life={lifeCount(t.id)}
                  stats={getTyreUsageStats(t, tyreLogs, setupSheets)}
                  sessions={sessions}
                  expanded={expandedId === t.id}
                  onToggle={() => setExpandedId(expandedId === t.id ? null : t.id)}
                  onRetire={() => updateTyre(t.id, { status: t.status === "retired" ? "active" : "retired" })}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sets.length > 0 && (
        <div className="text-xs text-[#565C66]">Sets in use: {sets.join(", ")}</div>
      )}
    </div>
  );
}

function TyreLookupCard({ tyre, car, stats, life, onLog, onClose }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center px-4">
      <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-5 max-w-md w-full flex flex-col gap-4">
        <div>
          <div className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold">Tyre Lookup</div>
          <div className="text-sm font-mono text-[#E8E9EA] mt-1">{tyre.barcode}</div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <ReadOut label="Belongs to">
            {car ? <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: car.color }} />{car.name}</span> : "—"}
          </ReadOut>
          <ReadOut label="Current corner">{tyre.corner?.toUpperCase() || "—"}</ReadOut>
          <ReadOut label="First scanned">{fmtDate(tyre.createdAt)}</ReadOut>
          <ReadOut label="Set">{tyre.setLabel || "—"}</ReadOut>
          <ReadOut label="Sessions used">{stats.sessionsUsed}</ReadOut>
          <ReadOut label="Laps used">{stats.lapsUsed || 0}</ReadOut>
          <ReadOut label="Times logged">{life}</ReadOut>
          <ReadOut label="Status">
            <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${tyre.status === "retired" ? "border-[#E10600] text-[#E10600]" : "border-[#00D26A] text-[#00D26A]"}`}>
              {tyre.status}
            </span>
          </ReadOut>
        </div>

        {stats.lapsUsed === 0 && stats.sessionsUsed > 0 && (
          <div className="text-[11px] text-[#565C66]">
            Sessions logged but no laps recorded yet — laps are pulled from the Setup Sheet's "Laps Completed" field for those sessions.
          </div>
        )}

        <div className="flex gap-2 justify-end pt-1">
          <Btn variant="ghost" onClick={onClose}>Close</Btn>
          <Btn variant="primary" onClick={onLog}><Wrench size={14} /> Log Rotation / Use</Btn>
        </div>
      </div>
    </div>
  );
}

function ReadOut({ label, children }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold tracking-wider uppercase text-[#8B929C]">{label}</span>
      <span>{children}</span>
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

function TyreRow({ tyre, car, logs, life, stats, sessions, expanded, onToggle, onRetire }) {
  return (
    <>
      <tr className="border-t border-[#2A2F36] hover:bg-[#15181C]">
        <td className="px-3 py-2.5">
          <button onClick={onToggle} className="flex items-center gap-1.5 font-mono text-xs">
            {expanded ? <ChevronDown size={13} className="text-[#565C66]" /> : <ChevronRight size={13} className="text-[#565C66]" />}
            {tyre.barcode}
          </button>
        </td>
        <td className="px-3 py-2.5">
          {car ? (
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: car.color }} />{car.name}</span>
          ) : "—"}
        </td>
        <td className="px-3 py-2.5 uppercase font-mono text-xs">{tyre.corner || "—"}</td>
        <td className="px-3 py-2.5">{tyre.setLabel || "—"}</td>
        <td className="px-3 py-2.5 font-mono">{life}</td>
        <td className="px-3 py-2.5 font-mono text-xs">{fmtDateTime(tyre.createdAt)}</td>
        <td className="px-3 py-2.5">
          <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border ${tyre.status === "retired" ? "border-[#E10600] text-[#E10600]" : "border-[#00D26A] text-[#00D26A]"}`}>
            {tyre.status}
          </span>
        </td>
        <td className="px-3 py-2.5 text-right">
          <Btn variant="ghost" onClick={onRetire}><Ban size={13} /> {tyre.status === "retired" ? "Reactivate" : "Retire"}</Btn>
        </td>
      </tr>
      {expanded && (
        <tr className="border-t border-[#2A2F36] bg-[#0B0E11]">
          <td colSpan={8} className="px-3 py-3">
            <div className="flex gap-4 text-xs text-[#8B929C] mb-2">
              <span>First scanned: <span className="text-[#E8E9EA] font-mono">{fmtDate(tyre.createdAt)}</span></span>
              <span>Sessions used: <span className="text-[#E8E9EA] font-mono">{stats.sessionsUsed}</span></span>
              <span>Laps used: <span className="text-[#E8E9EA] font-mono">{stats.lapsUsed}</span></span>
            </div>
            <div className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold mb-2">History</div>
            <div className="flex flex-col gap-1.5">
              {logs.map((l) => {
                const session = sessions.find((s) => s.id === l.sessionId);
                return (
                  <div key={l.id} className="flex items-center justify-between text-xs bg-[#15181C] border border-[#2A2F36] rounded px-3 py-2">
                    <span className="capitalize">{l.eventType}{l.corner ? ` — ${l.corner.toUpperCase()}` : ""}{session ? ` · ${session.label || session.type}` : ""}</span>
                    <span className="text-[#565C66] font-mono">{fmtDateTime(l.createdAt)}</span>
                  </div>
                );
              })}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function TyrePrompt({ barcode, existing, cars, sessions, onCancel, onRegister, onLog }) {
  const [carId, setCarId] = useState(existing?.carId || cars[0]?.id || "");
  const [corner, setCorner] = useState(existing?.corner || "lf");
  const [setLabel, setSetLabel] = useState(existing?.setLabel || "");
  const [sessionId, setSessionId] = useState("");
  const [notes, setNotes] = useState("");

  const isNew = !existing;
  const carChanged = !isNew && carId !== existing.carId;
  const cornerChanged = !isNew && corner !== existing.corner;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center px-4">
      <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-5 max-w-md w-full flex flex-col gap-4">
        <div>
          <div className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold">
            {isNew ? "New Tyre" : "Log Use / Rotation"}
          </div>
          <div className="text-sm font-mono text-[#E8E9EA] mt-1">{barcode}</div>
        </div>

        {isNew ? (
          <>
            <Field label="Belongs to">
              <Select value={carId} onChange={(e) => setCarId(e.target.value)}>
                {cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="Starting corner">
              <CornerPicker value={corner} onChange={setCorner} />
            </Field>
            <Field label="Set (optional)">
              <TextInput value={setLabel} onChange={(e) => setSetLabel(e.target.value)} placeholder="e.g. Set A, New 12/07" />
            </Field>
          </>
        ) : (
          <>
            <div className="text-xs text-[#8B929C]">
              Currently: {existing.setLabel ? `${existing.setLabel} · ` : ""}{existing.corner?.toUpperCase()}
            </div>
            <Field label="Belongs to">
              <Select value={carId} onChange={(e) => setCarId(e.target.value)}>
                {cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="Corner now">
              <CornerPicker value={corner} onChange={setCorner} />
            </Field>
            {carChanged && (
              <div className="text-xs text-[#FFB800]">Reassigning this tyre to a different car.</div>
            )}
            <Field label="Session (optional)">
              <Select value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
                <option value="">—</option>
                {sessions.map((s) => <option key={s.id} value={s.id}>{s.label || s.type} — {fmtDateTime(s.startTime)}</option>)}
              </Select>
            </Field>
            <Field label="Notes (optional)">
              <TextInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. wear check, moved for rotation" />
            </Field>
          </>
        )}

        <div className="flex gap-2 justify-end pt-1">
          <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
          <Btn
            variant="primary"
            onClick={() =>
              isNew
                ? onRegister({ carId, corner, setLabel: setLabel || null })
                : onLog({
                    carId: carChanged ? carId : null,
                    eventType: cornerChanged ? "rotated" : "fitted",
                    corner, sessionId: sessionId || null,
                    notes: carChanged ? `Reassigned to a different car. ${notes}`.trim() : notes,
                  })
            }
          >
            {isNew ? "Register Tyre" : "Log It"}
          </Btn>
        </div>
      </div>
    </div>
  );
}

function CornerPicker({ value, onChange }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {CORNERS.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={() => onChange(c.key)}
          className={`text-xs font-semibold py-2 rounded-md border ${value === c.key ? "border-[#00D26A] text-[#00D26A] bg-[#00D26A]/10" : "border-[#2A2F36] text-[#8B929C]"}`}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
