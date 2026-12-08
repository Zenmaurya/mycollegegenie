/**
 * Where a stay goes on the map (pure, runs in node:test).
 */
import type { Stay } from './stays';

export const DELHI: [number, number] = [28.65, 77.2];

// shortcut: hand-written approximate centres of common DU student areas; add areas here, or geocode on the server once listings span more cities
const AREAS: Record<string, [number, number]> = {
  'kamla nagar': [28.681, 77.204], 'mukherjee nagar': [28.71, 77.209], 'gtb nagar': [28.698, 77.207], 'hudson lane': [28.695, 77.205],
  'vijay nagar': [28.692, 77.204], 'north campus': [28.689, 77.21], 'shakti nagar': [28.68, 77.195], 'roop nagar': [28.682, 77.198],
  'model town': [28.716, 77.191], 'outram lines': [28.7, 77.205], 'malka ganj': [28.678, 77.205], 'civil lines': [28.677, 77.224],
  'satya niketan': [28.588, 77.168], 'south campus': [28.586, 77.168], 'moti bagh': [28.578, 77.17], 'malviya nagar': [28.534, 77.207],
  'saket': [28.524, 77.207], 'hauz khas': [28.549, 77.2], 'kalkaji': [28.549, 77.258], 'govindpuri': [28.536, 77.264],
  'lajpat nagar': [28.569, 77.24], 'amar colony': [28.564, 77.243], 'south extension': [28.569, 77.22], 'karol bagh': [28.652, 77.191],
  'rajendra nagar': [28.64, 77.182], 'patel nagar': [28.65, 77.17], 'laxmi nagar': [28.631, 77.277], 'mayur vihar': [28.609, 77.295],
  'rohini': [28.737, 77.115], 'pitampura': [28.699, 77.138], 'rajouri garden': [28.649, 77.122], 'janakpuri': [28.621, 77.087],
  'dwarka': [28.592, 77.046], 'ashok vihar': [28.69, 77.176],
};

export interface Pin { lat: number; lng: number; approx: boolean }

// Spreads same-area listings over a few hundred metres so their prices don't sit on top of each other.
const nudge = (id: string, salt: number) => {
  let h = salt;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ((h % 1000) / 1000 - 0.5) * 0.004;
};

export function pinFor(s: Pick<Stay, 'id' | 'area' | 'lat' | 'lng'>): Pin | null {
  if (s.lat != null && s.lng != null) return { lat: s.lat, lng: s.lng, approx: false };
  const area = s.area.toLowerCase().replace(/\s+/g, ' ');
  const key = Object.keys(AREAS).find((k) => new RegExp(`\\b${k}\\b`).test(area));
  return key ? { lat: AREAS[key][0] + nudge(s.id, 7), lng: AREAS[key][1] + nudge(s.id, 13), approx: true } : null;
}
