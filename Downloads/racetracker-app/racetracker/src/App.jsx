import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "./hooks/useAuth";
import { useIdle } from "./hooks/useIdle";
import Login from "./components/Login";
import Header from "./components/Header";
import ScheduleTab from "./components/ScheduleTab";
import CarsTab from "./components/CarsTab";
import SetupSheetTab from "./components/SetupSheetTab";
import TimerTab from "./components/TimerTab";
import PrepTab from "./components/PrepTab";
import HistoryTab from "./components/HistoryTab";
import TyresTab from "./components/TyresTab";
import IdleOverlay from "./components/IdleOverlay";
import { Btn } from "./components/ui";
import {
  getWeekends, getSessions, getCars, getSetupSheets, getTyres, getTyreLogs,
  addWeekend, deleteWeekend, addSession, updateSession, deleteSession,
  addCar, updateCar, deleteCar, saveSetupSheet, setHotTyrePressure,
  registerTyre, logTyreEvent, updateTyre,
  subscribeToChanges, upsertProfile,
} from "./lib/queries";
import { mapWeekend, mapSession, mapCar, mapSetupSheet, mapTyre, mapTyreLog } from "./lib/mappers";
import { ROLES } from "./lib/roles";
import { emptyPrepItem } from "./lib/format";
import { getCarChangeStatus } from "./lib/prepStatus";

export default function App() {
  const { session, profile, loading, signOut, reloadProfile } = useAuth();
  const [weekends, setWeekends] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [cars, setCars] = useState([]);
  const [setupSheets, setSetupSheets] = useState([]);
  const [tyres, setTyres] = useState([]);
  const [tyreLogs, setTyreLogs] = useState([]);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [tab, setTab] = useState("schedule");
  const [now, setNow] = useState(new Date());
  const [idle, resetIdle] = useIdle(30000);

  const refresh = useCallback(async () => {
    const [w, s, c, sh, ty, tl] = await Promise.all([
      getWeekends(), getSessions(), getCars(), getSetupSheets(), getTyres(), getTyreLogs(),
    ]);
    setWeekends(w.map(mapWeekend));
    setSessions(s.map(mapSession));
    setCars(c.map(mapCar));
    setSetupSheets(sh.map(mapSetupSheet));
    setTyres(ty.map(mapTyre));
    setTyreLogs(tl.map(mapTyreLog));
    setDataLoaded(true);
  }, []);

  useEffect(() => {
    if (!session || !profile?.role) return;
    refresh();
    const unsubscribe = subscribeToChanges(() => refresh());
    return unsubscribe;
  }, [session, profile, refresh]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (profile?.role) setTab(ROLES[profile.role]?.tabs[0] || "timer");
  }, [profile]);

  const weekendById = (id) => weekends.find((w) => w.id === id);
  const carById = (id) => cars.find((c) => c.id === id);

  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => new Date(a.startTime) - new Date(b.startTime)),
    [sessions]
  );
  const upcoming = sortedSessions.filter((s) => new Date(s.startTime) > now);
  const past = sortedSessions.filter((s) => new Date(s.startTime) <= now);
  const nextSession = upcoming[0] || null;

  // Flashing alert: fires when a car has a genuine unacknowledged setup
  // note (from its latest pitstop) and the next session is under 20
  // minutes out. "Unacknowledged" = the "Setup Changes Made" prep item
  // hasn't been ticked since that note was logged.
  const nextCarStatus = getCarChangeStatus(nextSession, cars, setupSheets);
  const pendingChange = nextCarStatus.some((cs) => cs.hasNote && !cs.acknowledged);
  const secondsToNext = nextSession ? (new Date(nextSession.startTime) - now) / 1000 : null;
  const criticalAlert = secondsToNext != null && secondsToNext > 0 && secondsToNext <= 20 * 60 && pendingChange;

  // ---- mutation handlers: write to Supabase, then refresh from source of truth ----
  async function handleAddWeekend(w) { await addWeekend(w); await refresh(); }
  async function handleDeleteWeekend(id) { await deleteWeekend(id); await refresh(); }
  async function handleAddSession(s) { await addSession(s); await refresh(); }
  async function handleUpdateSession(id, patch) { await updateSession(id, patch); await refresh(); }
  async function handleDeleteSession(id) { await deleteSession(id); await refresh(); }
  async function handleAddCar(c) { await addCar(c); await refresh(); }
  async function handleUpdateCar(id, patch) { await updateCar(id, patch); await refresh(); }
  async function handleDeleteCar(id) { await deleteCar(id); await refresh(); }
  async function handleSaveSetupSheet(sessionId, carId, pitstopNumber, fields, isNewPitstop) {
    await saveSetupSheet(sessionId, carId, pitstopNumber, fields);
    if (isNewPitstop) {
      const s = sessions.find((s) => s.id === sessionId);
      const prep = s?.prep || {};
      const carPrep = prep[carId] || emptyPrepItem();
      await updateSession(sessionId, { prep: { ...prep, [carId]: { ...carPrep, setupChanges: false } } });
    }
    await refresh();
  }
  async function handleSetHotTyrePressure(sessionId, carId, tyresHot) { await setHotTyrePressure(sessionId, carId, tyresHot); await refresh(); }
  async function handleRegisterTyre(fields) { await registerTyre(fields); await refresh(); }
  async function handleLogTyreEvent(tyreId, fields) { await logTyreEvent(tyreId, fields); await refresh(); }
  async function handleUpdateTyre(id, patch) { await updateTyre(id, patch); await refresh(); }

  if (loading) return <Loading />;
  if (!session) return <Login />;

  if (!profile?.role) {
    return <AwaitingRole session={session} signOut={signOut} onRetry={reloadProfile} />;
  }

  if (!dataLoaded) return <Loading />;

  const allowedTabs = ROLES[profile.role].tabs;

  return (
    <div className="min-h-screen bg-[#0B0E11] text-[#E8E9EA]" style={{ fontFamily: "Inter, sans-serif" }}>
      <Header
        tab={tab} setTab={setTab} nextSession={nextSession} weekendById={weekendById} now={now}
        profile={profile} signOut={signOut} allowedTabs={allowedTabs} criticalAlert={criticalAlert}
      />
      <main className="max-w-6xl mx-auto px-4 pb-24 pt-6">
        {tab === "schedule" && allowedTabs.includes("schedule") && (
          <ScheduleTab
            weekends={weekends} sessions={sessions} cars={cars}
            addWeekend={handleAddWeekend} deleteWeekend={handleDeleteWeekend}
            addSession={handleAddSession} updateSession={handleUpdateSession} deleteSession={handleDeleteSession}
            readOnly={profile.role !== "admin"}
          />
        )}
        {tab === "cars" && allowedTabs.includes("cars") && (
          <CarsTab cars={cars} addCar={handleAddCar} updateCar={handleUpdateCar} deleteCar={handleDeleteCar} />
        )}
        {tab === "setupsheet" && allowedTabs.includes("setupsheet") && (
          <SetupSheetTab
            sessions={sortedSessions} cars={cars} setupSheets={setupSheets} weekendById={weekendById}
            saveSetupSheet={handleSaveSetupSheet} updateSession={handleUpdateSession}
            defaultSessionId={nextSession?.id}
            restrictToWeekendId={profile.role === "engineering" ? (nextSession?.weekendId || null) : null}
          />
        )}
        {tab === "tyres" && allowedTabs.includes("tyres") && (
          <TyresTab
            tyres={tyres} tyreLogs={tyreLogs} cars={cars} sessions={sortedSessions} setupSheets={setupSheets} carById={carById}
            registerTyre={handleRegisterTyre} logTyreEvent={handleLogTyreEvent} updateTyre={handleUpdateTyre}
          />
        )}
        {tab === "timer" && allowedTabs.includes("timer") && (
          <TimerTab upcoming={upcoming} now={now} weekendById={weekendById} cars={cars} setupSheets={setupSheets} criticalAlert={criticalAlert} />
        )}
        {tab === "prep" && allowedTabs.includes("prep") && (
          <PrepTab
            sessions={sortedSessions} nextSession={nextSession} weekendById={weekendById} cars={cars}
            setupSheets={setupSheets} updateSession={handleUpdateSession}
            setHotTyrePressure={profile.role === "car" ? handleSetHotTyrePressure : null}
            readOnly={profile.role !== "car" && profile.role !== "engineering"} criticalAlert={criticalAlert}
          />
        )}
        {tab === "history" && allowedTabs.includes("history") && (
          <HistoryTab past={past} weekendById={weekendById} updateSession={handleUpdateSession} />
        )}
      </main>

      {idle && profile.role === "car" && (
        <IdleOverlay
          nextSession={nextSession} weekendById={weekendById} now={now}
          activeSession={nextSession} cars={cars} carChangeStatus={nextCarStatus}
          criticalAlert={criticalAlert} onDismiss={resetIdle}
        />
      )}
    </div>
  );
}

function Loading() {
  return (
    <div className="min-h-screen bg-[#0B0E11] flex items-center justify-center text-[#8B929C] font-mono text-sm">
      Loading garage data…
    </div>
  );
}

// Shown once someone has a real Supabase Auth account but no row (yet)
// in `profiles` — see README for how an admin grants a role.
function AwaitingRole({ session, signOut }) {
  const [claiming, setClaiming] = useState(false);

  // Convenience for the very first person setting this up: lets you
  // claim the "admin" role for yourself if no profile row exists yet.
  // Safe because it only inserts a row for your own auth user id, and
  // the RLS policy only allows a user to write their own profile row.
  async function claimAdmin() {
    setClaiming(true);
    await upsertProfile({ id: session.user.id, email: session.user.email, role: "admin" });
    window.location.reload();
  }

  return (
    <div className="min-h-screen bg-[#0B0E11] text-[#E8E9EA] flex items-center justify-center px-4 text-center" style={{ fontFamily: "Inter, sans-serif" }}>
      <div className="max-w-sm flex flex-col gap-4">
        <h1 className="text-xl font-semibold" style={{ fontFamily: "Oswald, sans-serif" }}>Awaiting a role</h1>
        <p className="text-sm text-[#8B929C]">
          You're signed in as {session.user.email}, but no role has been assigned yet.
          An Admin needs to add a row for you in the <code className="text-[#E8E9EA]">profiles</code> table
          (set <code className="text-[#E8E9EA]">role</code> to admin, engineering, or car).
        </p>
        <Btn variant="primary" onClick={claimAdmin} disabled={claiming}>
          {claiming ? "Setting up…" : "No admin yet — claim Admin for myself"}
        </Btn>
        <Btn variant="ghost" onClick={signOut}>Sign out</Btn>
      </div>
    </div>
  );
}
