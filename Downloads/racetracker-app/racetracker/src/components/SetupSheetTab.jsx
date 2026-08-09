import React, { useEffect, useState } from "react";
import { CloudDownload, History, Plus, Check, AlertCircle } from "lucide-react";
import { Field, TextInput, Select, Btn, EmptyState } from "./ui";
import { fmtDateTime } from "../lib/format";
import { getLatestSensorReading } from "../lib/queries";
import { getLatestPitstop } from "../lib/prepStatus";

const emptyCorners = { lf: "", rf: "", lr: "", rr: "" };

const MECH_FIELDS = [
  "frontBump", "frontRebound", "rearBump", "rearRebound", "frontShockMm", "frontCamberMm",
  "frontToe", "frontDroopStaticMm", "frontRideHeightMm", "rearSpringMm", "rearSpringLbin",
  "rearRollSpringColour", "rearRollShimsMm", "rearCamberMm", "rearToe", "rearRideHeightMm", "notes",
];

function blankForm() {
  return {
    tyresCold: { ...emptyCorners },
    tyresHot: { ...emptyCorners },
    frontBump: "", frontRebound: "", rearBump: "", rearRebound: "",
    frontShockMm: "", frontCamberMm: "", frontToe: "", frontDroopStaticMm: "", frontRideHeightMm: "",
    rearSpringMm: "", rearSpringLbin: "", rearRollSpringColour: "", rearRollShimsMm: "",
    rearCamberMm: "", rearToe: "", rearRideHeightMm: "", notes: "",
    lapsCompleted: "", fastestTime: "",
  };
}

// Everything except tyre pressures and stint results (laps/fastest time)
// carries forward — those always start blank on a new pitstop since they
// describe what actually happened on THIS stint, not a copy of last time's.
function formFromSheet(sheet, blankStintData) {
  const form = blankForm();
  MECH_FIELDS.forEach((k) => { form[k] = sheet[k] ?? ""; });
  if (!blankStintData) {
    form.tyresCold = { ...emptyCorners, ...sheet.tyresCold };
    form.tyresHot = { ...emptyCorners, ...sheet.tyresHot };
    form.lapsCompleted = sheet.lapsCompleted ?? "";
    form.fastestTime = sheet.fastestTime ?? "";
  }
  return form;
}

// Most recent prior session (by start time) that already has a saved sheet
// for this car — used to seed pitstop 1 of a brand new session.
function findPreviousSessionSheet(sessions, setupSheets, currentSessionId, carId) {
  const current = sessions.find((s) => s.id === currentSessionId);
  if (!current) return null;
  const priorSessions = sessions
    .filter((s) => s.id !== currentSessionId && new Date(s.startTime) < new Date(current.startTime))
    .sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
  for (const s of priorSessions) {
    const latest = getLatestPitstop(setupSheets, s.id, carId);
    if (latest) return latest;
  }
  return null;
}

export default function SetupSheetTab({ sessions, cars, setupSheets, weekendById, saveSetupSheet, updateSession, defaultSessionId, restrictToWeekendId }) {
  const [sessionId, setSessionId] = useState(defaultSessionId || sessions[0]?.id || "");
  const [carId, setCarId] = useState("");
  const [pitstopNumber, setPitstopNumber] = useState(1);
  const [form, setForm] = useState(blankForm());
  const [carriedForward, setCarriedForward] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [saveState, setSaveState] = useState("idle"); // idle | saving | saved | error
  const [saveError, setSaveError] = useState("");

  const session = sessions.find((s) => s.id === sessionId);
  const relevantCars = session?.carIds?.length ? cars.filter((c) => session.carIds.includes(c.id)) : cars;

  // dropdown options: full session list stays available internally for
  // pitstop carry-forward lookups across weekends (see findPreviousSessionSheet
  // below), but what's actually SELECTABLE can be narrowed to one weekend —
  // used to keep Engineering focused on the current weekend, with past
  // setups reviewed via History instead.
  const dropdownSessions = restrictToWeekendId ? sessions.filter((s) => s.weekendId === restrictToWeekendId) : sessions;

  const pitstopsForCar = setupSheets
    .filter((sh) => sh.sessionId === sessionId && sh.carId === carId)
    .sort((a, b) => a.pitstopNumber - b.pitstopNumber);

  useEffect(() => {
    if (!carId && relevantCars[0]) setCarId(relevantCars[0].id);
  }, [relevantCars, carId]);

  // when session or car changes, jump to the latest pitstop for that car
  useEffect(() => {
    const latest = getLatestPitstop(setupSheets, sessionId, carId);
    setPitstopNumber(latest?.pitstopNumber || 1);
  }, [sessionId, carId]); // eslint-disable-line react-hooks/exhaustive-deps

  // load whichever pitstop is selected into the form
  useEffect(() => {
    const existing = setupSheets.find((sh) => sh.sessionId === sessionId && sh.carId === carId && sh.pitstopNumber === pitstopNumber);
    if (existing) {
      setForm(formFromSheet(existing, false));
      setCarriedForward(false);
    } else {
      // brand new pitstop: carry forward from the previous pitstop in this
      // session, or the last pitstop of the previous session if this is #1
      const withinSession = pitstopsForCar.filter((sh) => sh.pitstopNumber < pitstopNumber).sort((a, b) => b.pitstopNumber - a.pitstopNumber)[0];
      const carryFrom = withinSession || findPreviousSessionSheet(sessions, setupSheets, sessionId, carId);
      if (carryFrom) {
        setForm(formFromSheet(carryFrom, true));
        setCarriedForward(true);
      } else {
        setForm(blankForm());
        setCarriedForward(false);
      }
    }
    setSaveState("idle");
  }, [sessionId, carId, pitstopNumber, setupSheets, sessions]); // eslint-disable-line react-hooks/exhaustive-deps

  if (sessions.length === 0) return <EmptyState text="No sessions yet. Add one on the Schedule tab first." />;
  if (cars.length === 0) return <EmptyState text="No cars added yet. Add cars on the Cars tab first." />;

  function set(key, val) { setForm((f) => ({ ...f, [key]: val })); setSaveState("idle"); }
  function setCorner(group, corner, val) { setForm((f) => ({ ...f, [group]: { ...f[group], [corner]: val } })); setSaveState("idle"); }

  function startNewPitstop() {
    const next = (pitstopsForCar[pitstopsForCar.length - 1]?.pitstopNumber || 0) + 1;
    setPitstopNumber(next);
  }

  async function save() {
    const numericKeys = [
      "frontBump", "frontRebound", "rearBump", "rearRebound", "frontShockMm", "frontCamberMm",
      "frontDroopStaticMm", "frontRideHeightMm", "rearSpringMm", "rearSpringLbin",
      "rearRollShimsMm", "rearCamberMm", "rearRideHeightMm", "lapsCompleted",
    ];
    const payload = { ...form };
    numericKeys.forEach((k) => { payload[k] = payload[k] === "" ? null : Number(payload[k]); });
    const isNewPitstop = !setupSheets.some((sh) => sh.sessionId === sessionId && sh.carId === carId && sh.pitstopNumber === pitstopNumber);
    setSaveState("saving");
    setSaveError("");
    try {
      await saveSetupSheet(sessionId, carId, pitstopNumber, payload, isNewPitstop);
      setSaveState("saved");
      setCarriedForward(false);
    } catch (e) {
      setSaveState("error");
      setSaveError(e.message || "Save failed — check your connection and try again.");
    }
  }

  async function pullWeather() {
    setPulling(true);
    try {
      const reading = await getLatestSensorReading();
      if (reading) {
        await updateSession(sessionId, {
          trackTemp: reading.track_temp, airTemp: reading.air_temp, humidity: reading.humidity,
          pressure: reading.pressure, windSpeed: reading.wind_speed, windDir: reading.wind_dir,
        });
      }
    } finally {
      setPulling(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>Setup Sheet</h1>
        <div className="flex gap-2 flex-wrap">
          <Select value={sessionId} onChange={(e) => { setSessionId(e.target.value); setCarId(""); }} className="max-w-xs">
            {dropdownSessions.map((s) => (
              <option key={s.id} value={s.id}>{weekendById(s.weekendId)?.track} · {s.label || s.type} — {fmtDateTime(s.startTime)}</option>
            ))}
          </Select>
          <Select value={carId} onChange={(e) => setCarId(e.target.value)} className="max-w-[10rem]">
            {relevantCars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
      </div>

      {restrictToWeekendId && (
        <div className="text-xs text-[#565C66] -mt-2">Showing this weekend's sessions only — check History for past setups.</div>
      )}

      {/* Pitstop selector */}
      <div className="flex items-center gap-2 flex-wrap">
        <History size={14} className="text-[#8B929C]" />
        <span className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold mr-1">Pitstop</span>
        {pitstopsForCar.map((sh) => (
          <button
            key={sh.pitstopNumber}
            onClick={() => setPitstopNumber(sh.pitstopNumber)}
            className={`text-xs px-3 py-1.5 rounded-full border ${pitstopNumber === sh.pitstopNumber ? "border-[#00D26A] text-[#00D26A] bg-[#00D26A]/10" : "border-[#2A2F36] text-[#8B929C] hover:border-[#565C66]"}`}
          >
            {sh.pitstopNumber}
          </button>
        ))}
        {!pitstopsForCar.some((sh) => sh.pitstopNumber === pitstopNumber) && (
          <span className="text-xs px-3 py-1.5 rounded-full border border-[#00D26A] text-[#00D26A] bg-[#00D26A]/10">
            {pitstopNumber} (new)
          </span>
        )}
        <Btn variant="ghost" onClick={startNewPitstop}><Plus size={14} /> New Pitstop</Btn>
      </div>

      {carriedForward && (
        <div className="flex items-center gap-2 text-xs text-[#8B929C] bg-[#15181C] border border-[#2A2F36] rounded-md px-3 py-2">
          <History size={13} className="text-[#00D26A]" />
          Carried forward from the previous pitstop — tyre pressures left blank. Edit anything that's changed, then save.
        </div>
      )}

      {/* Weather / track conditions — shared per session, pulled from the weather station */}
      <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold">Track Conditions</div>
          <Btn variant="ghost" onClick={pullWeather} disabled={pulling}>
            <CloudDownload size={14} /> {pulling ? "Pulling…" : "Pull from weather station"}
          </Btn>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-sm">
          <ReadOut label="Track Temp" value={session?.trackTemp != null ? `${session.trackTemp}°C` : "—"} />
          <ReadOut label="Air Temp" value={session?.airTemp != null ? `${session.airTemp}°C` : "—"} />
          <ReadOut label="Humidity" value={session?.humidity != null ? `${session.humidity}%` : "—"} />
          <ReadOut label="Pressure" value={session?.pressure != null ? `${session.pressure}hPa` : "—"} />
          <ReadOut label="Wind" value={session?.windSpeed ? `${session.windSpeed}km/h ${session.windDir || ""}` : "—"} />
          <ReadOut label="Weather" value={session?.weather || "—"} />
        </div>
        <div className="text-[11px] text-[#565C66]">
          To edit these manually instead, use the History tab. "Pull from weather station" copies the most recent trackside reading in.
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <ReadOut label="Track" value={weekendById(session?.weekendId)?.track || "—"} />
        <ReadOut label="Session" value={session ? `${session.label || session.type} — ${fmtDateTime(session.startTime)}` : "—"} />
      </div>

      <TyreGrid title="Tyre Pressures — Cold" values={form.tyresCold} onChange={(c, v) => setCorner("tyresCold", c, v)} />
      <TyreGrid title="Tyre Pressures — Hot" values={form.tyresHot} onChange={(c, v) => setCorner("tyresHot", c, v)} />

      <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-4 flex flex-col gap-3">
        <div className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>Stint Result</div>
        <div className="grid grid-cols-2 gap-3 max-w-sm">
          <Field label="Laps Completed"><TextInput type="number" min="0" value={form.lapsCompleted} onChange={(e) => set("lapsCompleted", e.target.value)} /></Field>
          <Field label="Fastest Time"><TextInput value={form.fastestTime} onChange={(e) => set("fastestTime", e.target.value)} placeholder="e.g. 52.341 or 1:52.341" /></Field>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SectionCard title="Front">
          <Field label="Camber (mm)"><TextInput type="number" value={form.frontCamberMm} onChange={(e) => set("frontCamberMm", e.target.value)} /></Field>
          <Field label="Toe"><TextInput value={form.frontToe} onChange={(e) => set("frontToe", e.target.value)} /></Field>
          <Field label="Droop Static (mm)"><TextInput type="number" value={form.frontDroopStaticMm} onChange={(e) => set("frontDroopStaticMm", e.target.value)} /></Field>
          <Field label="Ride Height (mm)"><TextInput type="number" value={form.frontRideHeightMm} onChange={(e) => set("frontRideHeightMm", e.target.value)} /></Field>
          <Field label="Shock (mm)"><TextInput type="number" value={form.frontShockMm} onChange={(e) => set("frontShockMm", e.target.value)} /></Field>
          <Field label="Bump"><TextInput type="number" value={form.frontBump} onChange={(e) => set("frontBump", e.target.value)} /></Field>
          <Field label="Rebound"><TextInput type="number" value={form.frontRebound} onChange={(e) => set("frontRebound", e.target.value)} /></Field>
        </SectionCard>

        <SectionCard title="Rear">
          <Field label="Camber (mm)"><TextInput type="number" value={form.rearCamberMm} onChange={(e) => set("rearCamberMm", e.target.value)} /></Field>
          <Field label="Toe"><TextInput value={form.rearToe} onChange={(e) => set("rearToe", e.target.value)} /></Field>
          <Field label="Ride Height (mm)"><TextInput type="number" value={form.rearRideHeightMm} onChange={(e) => set("rearRideHeightMm", e.target.value)} /></Field>
          <Field label="Spring (mm)"><TextInput type="number" value={form.rearSpringMm} onChange={(e) => set("rearSpringMm", e.target.value)} /></Field>
          <Field label="Spring (Lb/In)"><TextInput type="number" value={form.rearSpringLbin} onChange={(e) => set("rearSpringLbin", e.target.value)} /></Field>
          <Field label="Roll Spring Colour"><TextInput value={form.rearRollSpringColour} onChange={(e) => set("rearRollSpringColour", e.target.value)} /></Field>
          <Field label="Roll Shims (mm)"><TextInput type="number" value={form.rearRollShimsMm} onChange={(e) => set("rearRollShimsMm", e.target.value)} /></Field>
          <Field label="Bump"><TextInput type="number" value={form.rearBump} onChange={(e) => set("rearBump", e.target.value)} /></Field>
          <Field label="Rebound"><TextInput type="number" value={form.rearRebound} onChange={(e) => set("rearRebound", e.target.value)} /></Field>
        </SectionCard>
      </div>

      <Field label="Notes — what changed this pitstop">
        <textarea
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
          rows={3}
          placeholder="e.g. +2 clicks front rebound, softer rear spring, check RF pressure next stop…"
          className="bg-[#0B0E11] border border-[#2A2F36] rounded-md px-3 py-2 text-sm text-[#E8E9EA] resize-none focus:outline-none focus:border-[#00D26A] focus:ring-1 focus:ring-[#00D26A]"
        />
      </Field>
      <div className="text-[11px] text-[#565C66] -mt-3">
        This note shows up on the Car account's Timer and Prep pages as the "changes made" callout, and flashes if
        it's still unacknowledged within 20 minutes of the next session.
      </div>

      <div className="flex items-center justify-end gap-3">
        {saveState === "error" && (
          <span className="text-xs text-[#E10600] flex items-center gap-1"><AlertCircle size={13} /> {saveError}</span>
        )}
        <Btn variant="primary" onClick={save} disabled={saveState === "saving"}>
          {saveState === "saved" ? <><Check size={15} /> Saved</> : saveState === "saving" ? "Saving…" : "Save Setup Sheet"}
        </Btn>
      </div>

      {pitstopsForCar.length > 0 && (
        <div className="flex flex-col gap-2 pt-2 border-t border-[#2A2F36]">
          <div className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold">All Pitstops This Session</div>
          {pitstopsForCar.map((sh) => (
            <button
              key={sh.pitstopNumber}
              onClick={() => setPitstopNumber(sh.pitstopNumber)}
              className={`text-left rounded-md border px-3 py-2 flex items-center justify-between gap-3 ${pitstopNumber === sh.pitstopNumber ? "border-[#00D26A] bg-[#00D26A]/10" : "border-[#2A2F36] bg-[#15181C] hover:border-[#565C66]"}`}
            >
              <div>
                <span className="text-xs font-semibold text-[#E8E9EA]">Pitstop {sh.pitstopNumber}</span>
                {sh.lapsCompleted != null && <span className="text-xs text-[#8B929C] ml-2 font-mono">{sh.lapsCompleted} laps</span>}
                {sh.fastestTime && <span className="text-xs text-[#8B929C] ml-2 font-mono">{sh.fastestTime}</span>}
                <span className="text-xs text-[#8B929C] ml-2">{sh.notes || "No notes"}</span>
              </div>
              <span className="text-[11px] text-[#565C66] font-mono shrink-0">{fmtDateTime(sh.createdAt || sh.updatedAt)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ReadOut({ label, value }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold tracking-wider uppercase text-[#8B929C]">{label}</span>
      <span className="text-sm">{value}</span>
    </div>
  );
}

function SectionCard({ title, children }) {
  return (
    <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-4 flex flex-col gap-3">
      <div className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>{title}</div>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </div>
  );
}

function TyreGrid({ title, values, onChange }) {
  return (
    <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-4 flex flex-col gap-3">
      <div className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>{title}</div>
      <div className="grid grid-cols-2 gap-3 max-w-sm">
        <Field label="LF"><TextInput type="number" value={values.lf} onChange={(e) => onChange("lf", e.target.value)} /></Field>
        <Field label="RF"><TextInput type="number" value={values.rf} onChange={(e) => onChange("rf", e.target.value)} /></Field>
        <Field label="LR"><TextInput type="number" value={values.lr} onChange={(e) => onChange("lr", e.target.value)} /></Field>
        <Field label="RR"><TextInput type="number" value={values.rr} onChange={(e) => onChange("rr", e.target.value)} /></Field>
      </div>
    </div>
  );
}
