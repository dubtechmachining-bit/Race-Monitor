import React, { useState } from "react";
import { Plus, Trash2, MapPin, Clock, ChevronDown, ChevronRight } from "lucide-react";
import { Field, TextInput, Select, Btn, EmptyState } from "./ui";
import { fmtDate, fmtDateTime, SESSION_TYPES } from "../lib/format";

export default function ScheduleTab({ weekends, sessions, cars, addWeekend, deleteWeekend, addSession, updateSession, deleteSession, readOnly }) {
  const [showNewWeekend, setShowNewWeekend] = useState(false);
  const [openWeekendForm, setOpenWeekendForm] = useState(null);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>Race Weekends</h1>
        {!readOnly && (
          <Btn variant="primary" onClick={() => setShowNewWeekend((v) => !v)}>
            <Plus size={16} /> New Weekend
          </Btn>
        )}
      </div>

      {readOnly && (
        <div className="text-xs text-[#565C66] -mt-2">View only — ask Admin for schedule changes.</div>
      )}

      {showNewWeekend && !readOnly && (
        <NewWeekendForm onCancel={() => setShowNewWeekend(false)} onSave={async (w) => { await addWeekend(w); setShowNewWeekend(false); }} />
      )}

      {weekends.length === 0 && <EmptyState text="No weekends yet. Add one to start building a schedule." />}

      <div className="flex flex-col gap-4">
        {weekends
          .slice()
          .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
          .map((w) => (
            <WeekendCard
              key={w.id}
              weekend={w}
              sessions={sessions.filter((s) => s.weekendId === w.id)}
              cars={cars}
              onDelete={() => deleteWeekend(w.id)}
              addSession={addSession}
              updateSession={updateSession}
              deleteSession={deleteSession}
              formOpen={openWeekendForm === w.id}
              toggleForm={() => setOpenWeekendForm(openWeekendForm === w.id ? null : w.id)}
              readOnly={readOnly}
            />
          ))}
      </div>
    </div>
  );
}

function NewWeekendForm({ onCancel, onSave }) {
  const [name, setName] = useState("");
  const [track, setTrack] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  return (
    <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-4 flex flex-col gap-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Weekend name"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Round 4" /></Field>
        <Field label="Track"><TextInput value={track} onChange={(e) => setTrack(e.target.value)} placeholder="e.g. Brands Hatch" /></Field>
        <Field label="Start date"><TextInput type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></Field>
        <Field label="End date"><TextInput type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Field>
      </div>
      <div className="flex gap-2 justify-end">
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        <Btn variant="primary" onClick={() => { if (!name || !track || !startDate) return; onSave({ name, track, startDate, endDate: endDate || startDate }); }}>
          Save Weekend
        </Btn>
      </div>
    </div>
  );
}

function WeekendCard({ weekend, sessions, cars, onDelete, addSession, updateSession, deleteSession, formOpen, toggleForm, readOnly }) {
  const [collapsed, setCollapsed] = useState(false);
  const sorted = sessions.slice().sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

  return (
    <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A2F36]">
        <button className="flex items-center gap-2 text-left" onClick={() => setCollapsed((c) => !c)}>
          {collapsed ? <ChevronRight size={16} className="text-[#565C66]" /> : <ChevronDown size={16} className="text-[#565C66]" />}
          <div>
            <div className="font-semibold text-[15px]" style={{ fontFamily: "Oswald, sans-serif" }}>{weekend.name}</div>
            <div className="text-xs text-[#8B929C] flex items-center gap-1.5">
              <MapPin size={11} /> {weekend.track} <span className="text-[#2A2F36]">|</span> {fmtDate(weekend.startDate)}
              {weekend.endDate && weekend.endDate !== weekend.startDate ? ` – ${fmtDate(weekend.endDate)}` : ""}
            </div>
          </div>
        </button>
        {!readOnly && (
          <div className="flex items-center gap-1">
            <Btn variant="ghost" onClick={toggleForm}><Plus size={15} /> Session</Btn>
            <Btn variant="ghost" onClick={onDelete} title="Delete weekend"><Trash2 size={15} className="text-[#E10600]" /></Btn>
          </div>
        )}
      </div>

      {!collapsed && (
        <div className="p-4 flex flex-col gap-3">
          {formOpen && !readOnly && (
            <NewSessionForm cars={cars} onCancel={toggleForm} onSave={async (s) => { await addSession({ ...s, weekendId: weekend.id }); toggleForm(); }} />
          )}
          {sorted.length === 0 && !formOpen && <div className="text-sm text-[#565C66]">No sessions scheduled for this weekend yet.</div>}
          {sorted.map((s) => (
            <SessionRow key={s.id} session={s} cars={cars} updateSession={updateSession} deleteSession={deleteSession} readOnly={readOnly} />
          ))}
        </div>
      )}
    </div>
  );
}

function NewSessionForm({ onCancel, onSave, initial, cars }) {
  const [type, setType] = useState(initial?.type || SESSION_TYPES[0]);
  const [label, setLabel] = useState(initial?.label || "");
  const [date, setDate] = useState(initial?.date || "");
  const [time, setTime] = useState(initial?.time || "");
  const [duration, setDuration] = useState(initial?.duration || 30);
  const [laps, setLaps] = useState(initial?.laps ?? "");
  const [carIds, setCarIds] = useState(initial?.carIds ?? cars.map((c) => c.id)); // default: all cars

  function toggleCar(id) {
    setCarIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  return (
    <div className="bg-[#0B0E11] border border-[#2A2F36] rounded-md p-3 flex flex-col gap-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Field label="Type">
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            {SESSION_TYPES.map((t) => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Label (optional)"><TextInput value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. FP1" /></Field>
        <Field label="Date"><TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Start time"><TextInput type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        <Field label="Duration (min)"><TextInput type="number" min="1" value={duration} onChange={(e) => setDuration(e.target.value)} /></Field>
        <Field label="Laps (optional)"><TextInput type="number" min="1" value={laps} onChange={(e) => setLaps(e.target.value)} placeholder="e.g. 20" /></Field>
      </div>
      {cars.length > 0 && (
        <Field label="Cars in this session">
          <div className="flex flex-wrap gap-2">
            {cars.map((c) => {
              const on = carIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCar(c.id)}
                  className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-full border ${on ? "border-[#00D26A] text-[#E8E9EA]" : "border-[#2A2F36] text-[#565C66]"}`}
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                  {c.name}
                </button>
              );
            })}
          </div>
        </Field>
      )}
      <div className="flex gap-2 justify-end">
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        <Btn
          variant="primary"
          onClick={() => {
            if (!date || !time) return;
            onSave({
              type, label, startTime: new Date(`${date}T${time}`).toISOString(),
              durationMin: Number(duration) || 30, laps: laps === "" ? null : Number(laps), carIds,
            });
          }}
        >
          Save Session
        </Btn>
      </div>
    </div>
  );
}

function SessionRow({ session, cars, updateSession, deleteSession, readOnly }) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    const dt = new Date(session.startTime);
    const date = dt.toISOString().slice(0, 10);
    const time = dt.toTimeString().slice(0, 5);
    return (
      <NewSessionForm
        cars={cars}
        initial={{ type: session.type, label: session.label, date, time, duration: session.durationMin, laps: session.laps, carIds: session.carIds }}
        onCancel={() => setEditing(false)}
        onSave={async (s) => { await updateSession(session.id, s); setEditing(false); }}
      />
    );
  }

  return (
    <div className="flex items-center justify-between bg-[#0B0E11] border border-[#2A2F36] rounded-md px-3 py-2.5">
      <div className="flex items-center gap-3">
        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded bg-[#1D2126] text-[#8B929C] border border-[#2A2F36]">{session.type}</span>
        <div>
          <div className="text-sm font-medium">{session.label || session.type}</div>
          <div className="text-xs text-[#8B929C] font-mono flex items-center gap-1">
            <Clock size={11} /> {fmtDateTime(session.startTime)} · {session.durationMin}min{session.laps ? ` · ${session.laps} laps` : ""}
          </div>
        </div>
      </div>
      {!readOnly && (
        <div className="flex items-center gap-1">
          <Btn variant="ghost" onClick={() => setEditing(true)}>Edit</Btn>
          <Btn variant="ghost" onClick={() => deleteSession(session.id)}><Trash2 size={14} className="text-[#E10600]" /></Btn>
        </div>
      )}
    </div>
  );
}
