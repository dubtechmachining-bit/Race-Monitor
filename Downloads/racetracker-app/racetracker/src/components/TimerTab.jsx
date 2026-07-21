import React from "react";
import { MessageSquareWarning } from "lucide-react";
import { EmptyState } from "./ui";
import { fmtCountdown, fmtDateTime, pad } from "../lib/format";
import { getCarChangeStatus } from "../lib/prepStatus";

// e.g. "30 min", "20 laps", "30 min · 20 laps"
export function sessionLength(s) {
  const parts = [];
  if (s.durationMin) parts.push(`${s.durationMin} min`);
  if (s.laps) parts.push(`${s.laps} laps`);
  return parts.join(" · ") || null;
}

export default function TimerTab({ upcoming, now, weekendById, cars, setupSheets, criticalAlert }) {
  const next = upcoming[0];
  const rest = upcoming.slice(1, 6);
  const changeStatus = cars && setupSheets ? getCarChangeStatus(next, cars, setupSheets).filter((cs) => cs.hasNote) : [];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>Countdown</h1>

      {!next && <EmptyState text="No upcoming sessions. Add one on the Schedule tab." />}

      {next && (
        <div className="bg-[#15181C] border border-[#2A2F36] rounded-lg p-6 flex flex-col items-center gap-3">
          <div className="text-xs uppercase tracking-[0.2em] text-[#8B929C]">
            Next: {weekendById(next.weekendId)?.track} · {next.label || next.type}
          </div>
          <BigCountdown target={next.startTime} now={now} />
          <div className="text-xs text-[#565C66] font-mono">{fmtDateTime(next.startTime)}</div>
          {sessionLength(next) && (
            <div className="text-xs text-[#8B929C] font-mono border-t border-[#2A2F36] pt-2 mt-1">
              Session length: {sessionLength(next)}
            </div>
          )}
        </div>
      )}

      {changeStatus.length > 0 && (
        <div className="flex flex-col gap-2">
          {changeStatus.map((cs) => (
            <div
              key={cs.car.id}
              className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 ${
                cs.acknowledged
                  ? "border-[#2A2F36] bg-[#15181C] opacity-60"
                  : criticalAlert
                    ? "border-[#E10600] bg-[#E10600]/10 animate-pulse"
                    : "border-[#FFB800] bg-[#FFB800]/10"
              }`}
            >
              <MessageSquareWarning size={16} className={`mt-0.5 shrink-0 ${cs.acknowledged ? "text-[#00D26A]" : criticalAlert ? "text-[#E10600]" : "text-[#FFB800]"}`} />
              <div>
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cs.car.color }} />
                  {cs.car.name} — Pitstop {cs.pitstopNumber}
                </div>
                <div className="text-sm mt-0.5">{cs.note}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {rest.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="text-xs uppercase tracking-wider text-[#8B929C] font-semibold">Up Next</div>
          {rest.map((s) => {
            const cd = fmtCountdown(new Date(s.startTime) - now);
            return (
              <div key={s.id} className="flex items-center justify-between bg-[#15181C] border border-[#2A2F36] rounded-md px-4 py-3">
                <div>
                  <div className="text-sm font-medium">{weekendById(s.weekendId)?.track} · {s.label || s.type}</div>
                  <div className="text-xs text-[#565C66] font-mono">
                    {fmtDateTime(s.startTime)}{sessionLength(s) ? ` · ${sessionLength(s)}` : ""}
                  </div>
                </div>
                <div className="font-mono text-[#00D26A] tabular-nums text-sm" style={{ fontFamily: "Oswald, sans-serif" }}>
                  {cd.d > 0 ? `${cd.d}d ` : ""}{pad(cd.h)}:{pad(cd.m)}:{pad(cd.s)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function BigCountdown({ target, now }) {
  const cd = fmtCountdown(new Date(target) - now);
  const units = [{ v: cd.d, l: "Days" }, { v: cd.h, l: "Hrs" }, { v: cd.m, l: "Min" }, { v: cd.s, l: "Sec" }];
  return (
    <div className="flex items-end gap-3 sm:gap-5">
      {units.map((u, i) => (
        <React.Fragment key={u.l}>
          <div className="flex flex-col items-center">
            <div className="tabular-nums text-[#00D26A] leading-none" style={{ fontFamily: "Oswald, sans-serif", fontSize: "clamp(2.2rem, 8vw, 4rem)", fontWeight: 600 }}>
              {pad(u.v)}
            </div>
            <div className="text-[10px] uppercase tracking-widest text-[#565C66] mt-1">{u.l}</div>
          </div>
          {i < units.length - 1 && <div className="text-2xl text-[#2A2F36] pb-4">:</div>}
        </React.Fragment>
      ))}
    </div>
  );
}
