/** GenSathi's duplicate check: real metres between two points, and a warning under 150. */
export type Point = { lat: number; lng: number };
export type Report = Point & { id: string; title: string; open: boolean };
export const NEAR = 150;

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** The Haversine formula: distance over a round Earth. */
export function metresBetween(a: Point, b: Point) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Distances to every report, nearest first. Only open ones can be duplicates. */
export function compare(pin: Point, reports: Report[]) {
  const distances = reports.map((report) => ({ report, metres: metresBetween(pin, report) })).sort((a, b) => a.metres - b.metres);
  return { distances, duplicate: distances.find((d) => d.report.open && d.metres < NEAR) };
}

/** Metres east and north of a corner, as a place on the map. */
export const placeAt = (corner: Point, east: number, north: number): Point => ({
  lat: corner.lat + north / 111195,
  lng: corner.lng + east / (111195 * Math.cos(rad(corner.lat))),
});
