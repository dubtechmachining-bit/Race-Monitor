export function fmtCountdown(ms) {
  if (ms <= 0) return { d: 0, h: 0, m: 0, s: 0, past: true };
  const s = Math.floor(ms / 1000) % 60;
  const m = Math.floor(ms / 60000) % 60;
  const h = Math.floor(ms / 3600000) % 24;
  const d = Math.floor(ms / 86400000);
  return { d, h, m, s, past: false };
}

export function pad(n) {
  return String(n).padStart(2, "0");
}

export function fmtDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export const SESSION_TYPES = ["Test", "Practice", "Qualifying", "Race", "Warm-Up"];
export const WEATHER_OPTIONS = ["Dry", "Overcast", "Damp", "Wet", "Mixed"];
export const WIND_DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export function emptyPrepItem() {
  return { tyrePressure: false, batteryCharged: false, fuel: false, wheelsTorqued: false, setupChanges: false };
}

// Builds the {carId: {item: bool}} shape prep is stored as.
export function emptyPrepForCars(carIds) {
  const prep = {};
  carIds.forEach((id) => { prep[id] = emptyPrepItem(); });
  return prep;
}
