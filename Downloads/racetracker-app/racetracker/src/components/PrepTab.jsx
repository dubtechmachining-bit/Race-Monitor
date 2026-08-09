import React, { useEffect, useState } from "react";
import { Gauge, BatteryCharging, Fuel, CircleDot, SlidersHorizontal, Thermometer, MessageSquareWarning } from "lucide-react";
import { Select, Btn, EmptyState, Field, TextInput } from "./ui";
import { fmtDateTime, emptyPrepItem } from "../lib/format";
import { getCarChangeStatus, getLatestPitstop } from "../lib/prepStatus";

export const PREP_ITEMS = [
  { key: "tyrePressure", label: "Tyre Pressure", icon: Gauge },
  { key: "batteryCharged", label: "Battery Charged", icon: BatteryCharging },
  { key: "fuel", label: "Fuel", icon: Fuel },
  { key: "wheelsTorqued", label: "Wheels Torqued", icon: CircleDot },
  { key: "setupChanges", label: "Setup Changes Made", icon: SlidersHorizontal },
];

const DONE_COLOR = "#00D26A";
const emptyCorners = { lf: "", rf: "", lr: "", rr: "" };

export default function PrepTab({ sessions, nextSession, weekendById, cars, setupSheets, setHotTyrePressure, updateSession, readOnly, criticalAlert }) {
  const [selectedId, setSelectedId] = useState(nextSession?.id || "");

  useEffect(() => {
    if (!selectedId && nextSession) setSelectedId(nextSession.id);
  }, [nextSession, selectedId]);

  const active = sessions.find((s) => s.id === selectedId) || nextSession;

  if (!active) return <EmptyState text="No sessions to prep for yet. Ask Admin to add one on the Schedule tab." />;
  if (cars.length === 0) return <EmptyState text="No cars added yet. Ask Admin to add cars on the Cars tab first." />;

  // which cars apply to this session — empty carIds on the session means "all cars"
  const relevantCars = active.carIds && active.carIds.length ? cars.filter((c) => active.carIds.includes(c.id)) : cars;
  const prep = active.prep || {};
  const changeStatus = getCarChangeStatus(active, cars, setupSheets).filter((cs) => cs.hasNote);
  const isFlashing = active.id === nextSession?.id && criticalAlert;

  function toggle(carId, key) {
    if (readOnly) return;
    const carPrep = prep[carId] || emptyPrepItem();
    const newPrep = { ...prep, [carId]: { ...carPrep, [key]: !carPrep[key] } };
    updateSession(active.id, { prep: newPrep });
  }
  function resetAll() {
    const fresh = {};
    relevantCars.forEach((c) => { fresh[c.id] = emptyPrepItem(); });
    updateSession(active.id, { prep: { ...prep, ...fresh } });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>Car Prep</h1>
        <Select value={active.id} onChange={(e) => setSelectedId(e.target.value)} className="max-w-xs">
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {weekendById(s.weekendId)?.track} · {s.label || s.type} — {fmtDateTime(s.startTime)}
            </option>
          ))}
        </Select>
      </div>

      {readOnly && (
        <div className="text-xs text-[#565C66] -mt-2">View only — the Car account checks these off.</div>
      )}

      {changeStatus.length > 0 && (
        <div className="flex flex-col gap-2">
          {changeStatus.map((cs) => (
            <div
              key={cs.car.id}
              className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 ${
                cs.acknowledged
                  ? "border-[#2A2F36] bg-[#15181C] opacity-60"
                  : isFlashing
                    ? "border-[#E10600] bg-[#E10600]/10 animate-pulse"
                    : "border-[#FFB800] bg-[#FFB800]/10"
              }`}
            >
              <MessageSquareWarning size={16} className={`mt-0.5 shrink-0 ${cs.acknowledged ? "text-[#00D26A]" : isFlashing ? "text-[#E10600]" : "text-[#FFB800]"}`} />
              <div>
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cs.car.color }} />
                  {cs.car.name} — Pitstop {cs.pitstopNumber}
                </div>
                <div className="text-sm mt-0.5">{cs.note}</div>
                <div className="text-[11px] text-[#565C66] mt-1">
                  {cs.acknowledged ? "Acknowledged (Setup Changes Made ticked)" : "Tick \"Setup Changes Made\" below once this is done"}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-4 flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-sm font-medium">{weekendById(active.weekendId)?.track} · {active.label || active.type}</div>
          <div className="text-xs text-[#565C66] font-mono">{fmtDateTime(active.startTime)}</div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {relevantCars.map((c) => {
            const carPrep = prep[c.id] || emptyPrepItem();
            const done = Object.values(carPrep).filter(Boolean).length;
            return (
              <span key={c.id} className="flex items-center gap-1.5 text-xs text-[#8B929C] font-mono">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                {c.name}: {done}/{PREP_ITEMS.length}
              </span>
            );
          })}
          {!readOnly && <Btn variant="ghost" onClick={resetAll}>Reset checklist</Btn>}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {PREP_ITEMS.map((item) => (
          <SplitPrepButton key={item.key} item={item} cars={relevantCars} prep={prep} onToggle={toggle} readOnly={readOnly} />
        ))}
      </div>

      <div className="text-xs text-[#565C66]">
        Each session keeps its own checklist per car, so starting a new session always begins fresh — nothing to manually reset.
        {!readOnly && " Tap a car's zone to check it off just for that car."}
      </div>

      <div className="flex flex-col gap-3 pt-2 border-t border-[#2A2F36]">
        <div className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold flex items-center gap-2">
          <Thermometer size={14} /> Cold Tyre Pressures <span className="text-[#565C66] normal-case font-normal">(reference — set on the Setup Sheet)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {relevantCars.map((c) => (
            <ColdTyreReadout key={c.id} car={c} tyresCold={getLatestPitstop(setupSheets, active.id, c.id)?.tyresCold} />
          ))}
        </div>
      </div>

      {setHotTyrePressure && (
        <div className="flex flex-col gap-3 pt-2 border-t border-[#2A2F36]">
          <div className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold flex items-center gap-2">
            <Thermometer size={14} /> Hot Tyre Pressures
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {relevantCars.map((c) => (
              <HotTyreCard
                key={c.id}
                car={c}
                existing={getLatestPitstop(setupSheets, active.id, c.id)?.tyresHot}
                onSave={(vals) => setHotTyrePressure(active.id, c.id, vals)}
              />
            ))}
          </div>
          <div className="text-xs text-[#565C66]">
            This is the only part of the setup sheet the Car account can edit — everything else (camber, toe,
            springs, etc.) is set by Engineering on the Setup Sheet tab.
          </div>
        </div>
      )}
    </div>
  );
}

function ColdTyreReadout({ car, tyresCold }) {
  const values = { ...emptyCorners, ...tyresCold };
  return (
    <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: car.color }} />
        <span className="text-sm font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>{car.name}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 max-w-xs">
        {[["LF", values.lf], ["RF", values.rf], ["LR", values.lr], ["RR", values.rr]].map(([label, v]) => (
          <div key={label} className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[#8B929C]">{label}</span>
            <span className="text-sm font-mono">{v || "—"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function HotTyreCard({ car, existing, onSave }) {
  const [values, setValues] = useState({ ...emptyCorners, ...existing });
  const [saveState, setSaveState] = useState("idle"); // idle | saving | saved | error
  const [saveError, setSaveError] = useState("");

  useEffect(() => { setValues({ ...emptyCorners, ...existing }); setSaveState("idle"); }, [existing]);

  function setCorner(corner, v) {
    setValues((prev) => ({ ...prev, [corner]: v }));
    setSaveState("idle");
  }

  async function save() {
    setSaveState("saving");
    setSaveError("");
    try {
      await onSave(values);
      setSaveState("saved");
    } catch (e) {
      setSaveState("error");
      setSaveError(e.message || "Save failed — check your connection and try again.");
    }
  }

  return (
    <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: car.color }} />
        <span className="text-sm font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>{car.name}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 max-w-xs">
        <Field label="LF"><TextInput type="number" value={values.lf} onChange={(e) => setCorner("lf", e.target.value)} /></Field>
        <Field label="RF"><TextInput type="number" value={values.rf} onChange={(e) => setCorner("rf", e.target.value)} /></Field>
        <Field label="LR"><TextInput type="number" value={values.lr} onChange={(e) => setCorner("lr", e.target.value)} /></Field>
        <Field label="RR"><TextInput type="number" value={values.rr} onChange={(e) => setCorner("rr", e.target.value)} /></Field>
      </div>
      {saveState === "error" && (
        <div className="text-xs text-[#E10600]">{saveError}</div>
      )}
      <div className="flex justify-end">
        <Btn variant="primary" onClick={save} disabled={saveState === "saving"}>
          {saveState === "saved" ? "Saved" : saveState === "saving" ? "Saving…" : saveState === "error" ? "Retry Save" : "Save"}
        </Btn>
      </div>
    </div>
  );
}

function SplitPrepButton({ item, cars, prep, onToggle, readOnly }) {
  const Icon = item.icon;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#8B929C] font-semibold">
        <Icon size={14} /> {item.label}
      </div>
      <div className="flex rounded-lg overflow-hidden border border-[#2A2F36] h-20">
        {cars.map((c) => {
          const done = !!(prep[c.id] || {})[item.key];
          const bg = done ? DONE_COLOR : c.color;
          return (
            <button
              key={c.id}
              onClick={() => onToggle(c.id, item.key)}
              disabled={readOnly}
              className={`flex-1 flex flex-col items-center justify-center gap-1 transition-opacity border-r border-black/20 last:border-r-0 ${readOnly ? "cursor-default" : "hover:opacity-90"}`}
              style={{ backgroundColor: bg + "26", color: bg }}
            >
              <span className="text-sm font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>{c.name}</span>
              <span className="text-[10px] uppercase tracking-wider opacity-90">{done ? "Ready" : "Not done"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
