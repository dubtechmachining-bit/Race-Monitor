import React from "react";
import { AlertTriangle, MessageSquareWarning } from "lucide-react";
import { BigCountdown, sessionLength } from "./TimerTab";
import { PREP_ITEMS } from "./PrepTab";
import { emptyPrepItem } from "../lib/format";

export default function IdleOverlay({ nextSession, weekendById, now, activeSession, cars, carChangeStatus, criticalAlert, onDismiss }) {
  const prep = activeSession?.prep || {};
  const relevantCars = activeSession?.carIds?.length ? cars.filter((c) => activeSession.carIds.includes(c.id)) : cars;
  const notesToShow = (carChangeStatus || []).filter((cs) => cs.hasNote);

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0E11] flex flex-col items-center justify-center gap-8 px-6 cursor-pointer" onClick={onDismiss}>
      {criticalAlert && (
        <div className="absolute top-0 left-0 right-0 bg-[#E10600] text-white text-center py-3 text-sm font-bold uppercase tracking-wider animate-pulse">
          <AlertTriangle size={16} className="inline -mt-1 mr-2" />
          Changes need to be made before this session
        </div>
      )}

      <div className="text-xs uppercase tracking-[0.2em] text-[#8B929C]">
        {nextSession ? `${weekendById(nextSession.weekendId)?.track} · ${nextSession.label || nextSession.type}` : "No upcoming session"}
      </div>

      {nextSession && <BigCountdown target={nextSession.startTime} now={now} />}

      {nextSession && sessionLength(nextSession) && (
        <div className="text-xs text-[#8B929C] font-mono -mt-4">Session length: {sessionLength(nextSession)}</div>
      )}

      {notesToShow.length > 0 && (
        <div className="max-w-lg w-full flex flex-col gap-2">
          {notesToShow.map((cs) => (
            <div
              key={cs.car.id}
              className={`text-sm text-center rounded-md px-3 py-2 border ${
                cs.acknowledged
                  ? "border-[#2A2F36] bg-[#15181C] text-[#8B929C] opacity-60"
                  : criticalAlert
                    ? "border-[#E10600] bg-[#E10600]/10 text-[#E8E9EA] animate-pulse"
                    : "border-[#FFB800]/40 bg-[#15181C] text-[#E8E9EA]"
              }`}
            >
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold mb-1">
                <MessageSquareWarning size={13} className={cs.acknowledged ? "text-[#00D26A]" : criticalAlert ? "text-[#E10600]" : "text-[#FFB800]"} />
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cs.car.color }} />
                {cs.car.name}
              </div>
              {cs.note}
            </div>
          ))}
        </div>
      )}

      {activeSession && relevantCars.length > 0 && (
        <div className="flex flex-col items-center gap-3 max-w-lg w-full">
          {relevantCars.map((c) => {
            const carPrep = prep[c.id] || emptyPrepItem();
            const done = Object.values(carPrep).filter(Boolean).length;
            return (
              <div key={c.id} className="flex flex-col items-center gap-1.5 w-full">
                <div className="flex items-center gap-1.5 text-xs text-[#8B929C]">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                  {c.name}: {done}/{PREP_ITEMS.length} ready
                </div>
                <div className="flex gap-1.5 flex-wrap justify-center">
                  {PREP_ITEMS.map((item) => {
                    const on = !!carPrep[item.key];
                    const Icon = item.icon;
                    const color = on ? "#00D26A" : c.color;
                    return (
                      <span
                        key={item.key}
                        className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-full border"
                        style={{ borderColor: color, color, backgroundColor: color + "1A" }}
                      >
                        <Icon size={12} /> {item.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="text-[11px] text-[#565C66]">Tap anywhere to go back</div>
    </div>
  );
}
