import { emptyPrepItem } from "./format";

// Most recent pitstop (by pitstop_number) for a given session+car, or null.
export function getLatestPitstop(setupSheets, sessionId, carId) {
  const matches = setupSheets.filter((sh) => sh.sessionId === sessionId && sh.carId === carId);
  if (!matches.length) return null;
  return matches.reduce((a, b) => (a.pitstopNumber > b.pitstopNumber ? a : b));
}

// For every car relevant to a session, works out:
// - the latest pitstop's note (if any)
// - whether that note has been acknowledged (the "Setup Changes Made" prep item)
// This is what drives the notes shown on Timer/Prep/the idle overlay, and the
// 20-minute flashing alert — a car only "has a pending change" if there's an
// actual note AND the checkbox for it hasn't been ticked yet.
export function getCarChangeStatus(session, cars, setupSheets) {
  if (!session) return [];
  const relevant = session.carIds?.length ? cars.filter((c) => session.carIds.includes(c.id)) : cars;
  return relevant.map((c) => {
    const latest = getLatestPitstop(setupSheets, session.id, c.id);
    const note = (latest?.notes || "").trim();
    const acknowledged = !!((session.prep || {})[c.id] || emptyPrepItem()).setupChanges;
    return { car: c, note, hasNote: note.length > 0, acknowledged, pitstopNumber: latest?.pitstopNumber };
  });
}
