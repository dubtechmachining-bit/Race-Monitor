import { supabase } from "./supabase";
import { emptyPrepForCars } from "./format";

/* ---------------- Cars ---------------- */

export async function getCars() {
  const { data, error } = await supabase.from("cars").select("*").order("created_at", { ascending: true });
  if (error) throw error;
  return data;
}

export async function addCar(car) {
  const { error } = await supabase.from("cars").insert({ name: car.name, color: car.color });
  if (error) throw error;
}

export async function updateCar(id, patch) {
  const row = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.color !== undefined) row.color = patch.color;
  const { error } = await supabase.from("cars").update(row).eq("id", id);
  if (error) throw error;
}

export async function deleteCar(id) {
  const { error } = await supabase.from("cars").delete().eq("id", id);
  if (error) throw error;
}

/* ---------------- Profiles / roles ---------------- */

export async function getProfile(userId) {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertProfile(profile) {
  const { data, error } = await supabase.from("profiles").upsert(profile).select().single();
  if (error) throw error;
  return data;
}

/* ---------------- Weekends ---------------- */

export async function getWeekends() {
  const { data, error } = await supabase.from("weekends").select("*").order("start_date", { ascending: true });
  if (error) throw error;
  return data;
}

export async function addWeekend(w) {
  const { error } = await supabase.from("weekends").insert({
    name: w.name, track: w.track, start_date: w.startDate, end_date: w.endDate,
  });
  if (error) throw error;
}

export async function deleteWeekend(id) {
  const { error } = await supabase.from("weekends").delete().eq("id", id);
  if (error) throw error;
}

/* ---------------- Sessions ---------------- */

export async function getSessions() {
  const { data, error } = await supabase.from("sessions").select("*").order("start_time", { ascending: true });
  if (error) throw error;
  return data;
}

export async function addSession(s) {
  const carIds = s.carIds && s.carIds.length ? s.carIds : [];
  const { error } = await supabase.from("sessions").insert({
    weekend_id: s.weekendId,
    type: s.type,
    label: s.label || null,
    start_time: s.startTime,
    duration_min: s.durationMin,
    laps: s.laps ?? null,
    car_ids: carIds,
    prep: emptyPrepForCars(carIds),
  });
  if (error) throw error;
}

// patch uses camelCase keys matching the app's internal shape; this
// translates to the snake_case Postgres columns.
export async function updateSession(id, patch) {
  const colMap = {
    type: "type", label: "label", startTime: "start_time", durationMin: "duration_min", laps: "laps",
    trackTemp: "track_temp", airTemp: "air_temp", weather: "weather",
    windSpeed: "wind_speed", windDir: "wind_dir", humidity: "humidity",
    pressure: "pressure", notes: "notes", prep: "prep", carIds: "car_ids",
  };
  const row = {};
  for (const [k, v] of Object.entries(patch)) {
    if (colMap[k]) row[colMap[k]] = v;
  }
  const { error } = await supabase.from("sessions").update(row).eq("id", id);
  if (error) throw error;
}

export async function deleteSession(id) {
  const { error } = await supabase.from("sessions").delete().eq("id", id);
  if (error) throw error;
}

/* NOTE: engineering_notes table & query functions removed from the app —
   engineering feedback now lives on the Setup Sheet's notes field, and the
   critical-alert timer is driven by the "Setup Changes Made" prep item
   instead. The table itself is untouched in the database if you want it
   back later. */

/* ---------------- Sensor readings (written by the Arduino/GSM station) ---------------- */

export async function getLatestSensorReading() {
  const { data, error } = await supabase
    .from("sensor_readings")
    .select("*")
    .order("recorded_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/* ---------------- Setup sheets ---------------- */

export async function getSetupSheets() {
  const { data, error } = await supabase.from("setup_sheets").select("*");
  if (error) throw error;
  return data;
}

// One row per (session, car) — upsert on that pair so saving
// repeatedly just updates the same sheet instead of duplicating it.
export async function saveSetupSheet(sessionId, carId, pitstopNumber, fields) {
  const colMap = {
    driver: "driver", tyresCold: "tyres_cold", tyresHot: "tyres_hot",
    frontBump: "front_bump", frontRebound: "front_rebound",
    rearBump: "rear_bump", rearRebound: "rear_rebound",
    frontShockMm: "front_shock_mm", frontCamberMm: "front_camber_mm",
    frontToe: "front_toe", frontDroopStaticMm: "front_droop_static_mm",
    frontRideHeightMm: "front_ride_height_mm", rearSpringMm: "rear_spring_mm",
    rearSpringLbin: "rear_spring_lbin", rearRollSpringColour: "rear_roll_spring_colour",
    rearRollShimsMm: "rear_roll_shims_mm", rearCamberMm: "rear_camber_mm",
    rearToe: "rear_toe", rearRideHeightMm: "rear_ride_height_mm",
    lapsCompleted: "laps_completed", fastestTime: "fastest_time", notes: "notes",
  };
  const row = {
    session_id: sessionId, car_id: carId, pitstop_number: pitstopNumber,
    updated_at: new Date().toISOString(),
  };
  for (const [k, v] of Object.entries(fields)) {
    if (colMap[k]) row[colMap[k]] = v;
  }
  const { error } = await supabase.from("setup_sheets").upsert(row, { onConflict: "session_id,car_id,pitstop_number" });
  if (error) throw error;
}

// Narrow write path for the Car role: only ever touches tyres_hot,
// enforced server-side by the set_hot_tyre_pressure() function.
export async function setHotTyrePressure(sessionId, carId, tyresHot) {
  const { error } = await supabase.rpc("set_hot_tyre_pressure", {
    p_session_id: sessionId, p_car_id: carId, p_tyres_hot: tyresHot,
  });
  if (error) throw error;
}

/* ---------------- Tyres ---------------- */

export async function getTyres() {
  const { data, error } = await supabase.from("tyres").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function getTyreLogs() {
  const { data, error } = await supabase.from("tyre_logs").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function findTyreByBarcode(barcode) {
  const { data, error } = await supabase.from("tyres").select("*").eq("barcode", barcode).maybeSingle();
  if (error) throw error;
  return data;
}

// First-ever scan of a barcode: creates the tyre and its opening log entry.
export async function registerTyre({ barcode, carId, corner, setLabel }) {
  const { data, error } = await supabase.from("tyres")
    .insert({ barcode, car_id: carId, corner, set_label: setLabel || null })
    .select().single();
  if (error) throw error;
  const { error: logError } = await supabase.from("tyre_logs").insert({
    tyre_id: data.id, event_type: "registered", corner,
  });
  if (logError) throw logError;
  return data;
}

// Any later scan: logs a fitment/rotation and updates the tyre's current corner.
export async function logTyreEvent(tyreId, { eventType, corner, sessionId, notes }) {
  const { error: logError } = await supabase.from("tyre_logs").insert({
    tyre_id: tyreId, event_type: eventType, corner, session_id: sessionId || null, notes: notes || null,
  });
  if (logError) throw logError;
  if (corner) {
    const { error: updateError } = await supabase.from("tyres").update({ corner }).eq("id", tyreId);
    if (updateError) throw updateError;
  }
}

export async function updateTyre(id, patch) {
  const row = {};
  if (patch.carId !== undefined) row.car_id = patch.carId;
  if (patch.setLabel !== undefined) row.set_label = patch.setLabel;
  if (patch.status !== undefined) row.status = patch.status;
  const { error } = await supabase.from("tyres").update(row).eq("id", id);
  if (error) throw error;
}

// Subscribes to changes on every table the app cares about and calls
// `onChange` whenever something changes, so all connected devices
// (Admin / Engineering / Car) stay in sync without polling.
export function subscribeToChanges(onChange) {
  const channel = supabase
    .channel("racetracker-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "weekends" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "sessions" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "sensor_readings" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "cars" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "setup_sheets" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "tyres" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "tyre_logs" }, onChange)
    .subscribe();

  return () => supabase.removeChannel(channel);
}
