import type { GeoPoint } from "@/lib/report/photo";

/**
 * Zona în care lucrăm: zona metropolitană a Brașovului, plus o margine largă
 * pentru munții și satele din jur. Aici răspundem cu adrese și tot aici se pot
 * pune sesizări; în afara ei, serverul nostru nu geocodează nimic.
 */
export const SERVICE_AREA = { south: 45.25, north: 46.03, west: 25.1, east: 26.1 };

export function inServiceArea({ latitude, longitude }: GeoPoint): boolean {
  return (
    latitude >= SERVICE_AREA.south &&
    latitude <= SERVICE_AREA.north &&
    longitude >= SERVICE_AREA.west &&
    longitude <= SERVICE_AREA.east
  );
}
