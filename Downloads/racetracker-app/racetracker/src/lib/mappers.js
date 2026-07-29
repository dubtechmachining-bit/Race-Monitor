export function mapWeekend(row) {
  return { id: row.id, name: row.name, track: row.track, startDate: row.start_date, endDate: row.end_date };
}

export function mapCar(row) {
  return { id: row.id, name: row.name, color: row.color };
}

export function mapSession(row) {
  return {
    id: row.id,
    weekendId: row.weekend_id,
    type: row.type,
    label: row.label,
    startTime: row.start_time,
    durationMin: row.duration_min,
    laps: row.laps,
    trackTemp: row.track_temp,
    airTemp: row.air_temp,
    weather: row.weather,
    windSpeed: row.wind_speed,
    windDir: row.wind_dir,
    humidity: row.humidity,
    pressure: row.pressure,
    notes: row.notes,
    carIds: row.car_ids || [],
    prep: row.prep || {},
  };
}

export function mapSetupSheet(row) {
  return {
    id: row.id,
    sessionId: row.session_id,
    carId: row.car_id,
    pitstopNumber: row.pitstop_number ?? 1,
    driver: row.driver,
    tyresCold: row.tyres_cold || { lf: null, rf: null, lr: null, rr: null },
    tyresHot: row.tyres_hot || { lf: null, rf: null, lr: null, rr: null },
    frontBump: row.front_bump,
    frontRebound: row.front_rebound,
    rearBump: row.rear_bump,
    rearRebound: row.rear_rebound,
    frontShockMm: row.front_shock_mm,
    frontCamberMm: row.front_camber_mm,
    frontToe: row.front_toe,
    frontDroopStaticMm: row.front_droop_static_mm,
    frontRideHeightMm: row.front_ride_height_mm,
    rearSpringMm: row.rear_spring_mm,
    rearSpringLbin: row.rear_spring_lbin,
    rearRollSpringColour: row.rear_roll_spring_colour,
    rearRollShimsMm: row.rear_roll_shims_mm,
    rearCamberMm: row.rear_camber_mm,
    rearToe: row.rear_toe,
    rearRideHeightMm: row.rear_ride_height_mm,
    lapsCompleted: row.laps_completed,
    fastestTime: row.fastest_time,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
/* mapNote removed — engineering_notes no longer used by the app. */

export function mapTyre(row) {
  return {
    id: row.id,
    barcode: row.barcode,
    carId: row.car_id,
    corner: row.corner,
    setLabel: row.set_label,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function mapTyreLog(row) {
  return {
    id: row.id,
    tyreId: row.tyre_id,
    eventType: row.event_type,
    corner: row.corner,
    sessionId: row.session_id,
    notes: row.notes,
    createdAt: row.created_at,
  };
}
