import React from "react";
import { Calendar, SlidersHorizontal, Waves, Timer as TimerIcon, Flag, AlertTriangle, LogOut, Car, ClipboardList, Disc } from "lucide-react";
import { fmtCountdown, pad } from "../lib/format";
import { ROLES } from "../lib/roles";

export default function Header({ tab, setTab, nextSession, weekendById, now, profile, signOut, allowedTabs, criticalAlert }) {
  const cd = nextSession ? fmtCountdown(new Date(nextSession.startTime) - now) : null;
  const wknd = nextSession ? weekendById(nextSession.weekendId) : null;

  const allTabs = [
    { id: "schedule", label: "Schedule", icon: Calendar },
    { id: "cars", label: "Cars", icon: Car },
    { id: "setupsheet", label: "Setup Sheet", icon: ClipboardList },
    { id: "tyres", label: "Tyres", icon: Disc },
    { id: "timer", label: "Timers", icon: TimerIcon },
    { id: "prep", label: "Car Prep", icon: SlidersHorizontal },
    { id: "history", label: "History", icon: Waves },
  ];
  const tabs = allTabs.filter((t) => allowedTabs.includes(t.id));

  return (
    <header className="border-b border-[#2A2F36] bg-[#0B0E11] sticky top-0 z-20">
      {criticalAlert && (
        <div className="bg-[#E10600] text-white text-center py-2 text-xs font-semibold uppercase tracking-wider animate-pulse">
          <AlertTriangle size={13} className="inline -mt-0.5 mr-1.5" />
          Changes need to be made — engineering feedback isn't checked off yet
        </div>
      )}
      <div className="bg-[#15181C] border-b border-[#2A2F36]">
        <div className="max-w-6xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-[#565C66]">
            <Flag size={14} />
            <span className="text-[11px] tracking-[0.2em] uppercase font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>
              Setup Sheet
            </span>
            <span className="text-[10px] text-[#2A2F36]">|</span>
            <button onClick={signOut} className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[#8B929C] hover:text-[#E8E9EA]">
              {ROLES[profile.role]?.label} <LogOut size={11} />
            </button>
          </div>
          {nextSession ? (
            <div className="flex items-center gap-3 font-mono text-sm">
              <span className="text-[#8B929C] hidden sm:inline truncate max-w-[140px]">
                {wknd?.track || "—"} · {nextSession.type}
              </span>
              <div className="flex items-center gap-1 text-[#00D26A] tabular-nums" style={{ fontFamily: "Oswald, sans-serif" }}>
                {cd.d > 0 && <span>{cd.d}d</span>}
                <span>{pad(cd.h)}:{pad(cd.m)}:{pad(cd.s)}</span>
              </div>
            </div>
          ) : (
            <span className="text-[11px] text-[#565C66] font-mono">No upcoming sessions</span>
          )}
        </div>
      </div>
      <nav className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3.5 py-3 text-sm whitespace-nowrap border-b-2 transition-colors ${
                active ? "border-[#00D26A] text-[#E8E9EA]" : "border-transparent text-[#8B929C] hover:text-[#E8E9EA]"
              }`}
            >
              <Icon size={15} />
              {t.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
