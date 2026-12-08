import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DELHI, pinFor } from '../../lib/stayMap';
import { Button } from '../ui/button';
import { addTiles } from './StaysMap';

interface Props { area: string; lat: number | null; lng: number | null; onChange: (lat: number | null, lng: number | null) => void }

const round = (n: number) => Math.round(n * 1000) / 1000;

export function LocationPicker({ area, lat, lng, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const dot = useRef<L.CircleMarker | null>(null);
  const change = useRef(onChange);
  change.current = onChange;
  const guess = pinFor({ id: '', area, lat: null, lng: null });

  useEffect(() => {
    const start: [number, number] = lat != null && lng != null ? [lat, lng] : guess ? [guess.lat, guess.lng] : DELHI;
    const m = L.map(box.current!).setView(start, lat != null || guess ? 15 : 11);
    addTiles(m);
    m.on('click', (e: L.LeafletMouseEvent) => change.current(round(e.latlng.lat), round(e.latlng.lng)));
    map.current = m;
    return () => { m.remove(); map.current = null; dot.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    dot.current?.remove();
    dot.current = lat != null && lng != null ? L.circleMarker([lat, lng], { radius: 12, color: '#000', fillOpacity: 0.4 }).addTo(map.current!) : null;
  }, [lat, lng]);

  // follow the area as it is typed, until a pin is placed
  useEffect(() => { if (lat == null && guess) map.current?.setView([guess.lat, guess.lng], 15); }, [guess?.lat, guess?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const useCentre = () => { const c = map.current!.getCenter(); onChange(round(c.lat), round(c.lng)); };

  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-semibold text-ink">Map location (optional)</legend>
      <p className="text-[13px] text-ink-muted">Tap near the place, not the exact door. Students see this on the map.</p>
      <div className="isolate h-56 overflow-hidden rounded-card border border-line"><div ref={box} className="h-full w-full" role="application" aria-label="Pick the approximate location" /></div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={useCentre}>Pin the map centre</Button>
        {lat != null && <Button variant="ghost" onClick={() => onChange(null, null)}>Remove pin</Button>}
      </div>
      <p role="status" className="text-[13px] text-ink-muted">{lat != null ? 'Pin added' : 'No pin yet'}</p>
    </fieldset>
  );
}
