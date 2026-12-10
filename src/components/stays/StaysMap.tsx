import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatRent, stayHeading, type Stay } from '../../lib/stays';
import { DELHI, pinFor } from '../../lib/stayMap';

export const addTiles = (map: L.Map) =>
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);

const PIN = 'absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border px-2.5 py-1 text-[13px] font-bold shadow-md';
// Inline colours: the map tiles are always light, and the dark theme remaps utility colours like bg-white.
const paint = (chip: HTMLElement, on: boolean) => {
  chip.style.background = on ? '#222' : '#fff';
  chip.style.color = on ? '#fff' : '#222';
  chip.style.borderColor = on ? '#222' : 'rgba(0,0,0,.12)';
};

// Built with DOM nodes and textContent: titles and areas are user input, never HTML.
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/** "Where you'll be": a circle, never an exact dot, so a lister's door is not given away. */
export function StayAreaMap({ stay }: { stay: Stay }) {
  const box = useRef<HTMLDivElement>(null);
  const pin = pinFor(stay);
  const lat = pin?.lat, lng = pin?.lng, approx = pin?.approx;
  useEffect(() => {
    if (lat == null || lng == null || !box.current) return;
    const m = L.map(box.current, { scrollWheelZoom: false }).setView([lat, lng], approx ? 14 : 15);
    addTiles(m);
    L.circle([lat, lng], { radius: approx ? 900 : 350, color: '#E31C79', weight: 2, fillColor: '#E31C79', fillOpacity: 0.15 }).addTo(m);
    return () => { m.remove(); };
  }, [lat, lng, approx]);
  if (!pin) return null;
  return <div ref={box} className="relative z-0 h-72 w-full overflow-hidden rounded-card md:h-96" aria-label={`Map of ${stay.area || 'the area'}`} />;
}

export function StaysMap({ stays, activeId, onOpen }: { stays: Stay[]; activeId: string; onOpen: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const bounds = useRef<L.LatLngBounds | null>(null);
  const fit = () => { if (map.current && bounds.current) map.current.fitBounds(bounds.current, { padding: [48, 48], maxZoom: 15 }); };
  const open = useRef(onOpen);
  open.current = onOpen;
  const pinned = stays.flatMap((s) => { const pin = pinFor(s); return pin ? [{ s, pin }] : []; });
  const key = pinned.map((p) => `${p.s.id}:${p.s.minRent}:${p.pin.lat}:${p.pin.lng}`).join('|');

  useEffect(() => {
    const m = L.map(box.current!, { scrollWheelZoom: true }).setView(DELHI, 11);
    addTiles(m);
    map.current = m;
    // Leaflet measures its box once; re-measure when the window is resized
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current!);
    return () => { ro.disconnect(); m.remove(); map.current = null; markers.current.clear(); };
  }, []);

  useEffect(() => {
    const m = map.current!;
    markers.current.forEach((mk) => mk.remove());
    markers.current.clear();
    for (const { s, pin } of pinned) {
      const price = s.minRent != null ? formatRent(s.minRent) : 'Ask';
      const marker = L.marker([pin.lat, pin.lng], { title: `${stayHeading(s)}, ${price}`, icon: L.divIcon({ className: '', iconSize: [0, 0], html: (() => { const chip = el('span', PIN, price); paint(chip, false); return chip; })() }) });
      const card = el('button', 'block w-48 text-left');
      card.type = 'button';
      if (s.photos[0]) { const img = el('img', 'mb-2 aspect-[4/3] w-full rounded-md object-cover'); img.src = s.photos[0]; img.alt = ''; card.append(img); }
      card.append(el('span', 'block text-[14px] font-semibold', stayHeading(s)), el('span', 'block text-[13px]', `${price} / month`));
      if (pin.approx) card.append(el('span', 'block text-[12px] opacity-70', 'Approximate location'));
      card.append(el('span', 'block text-[13px] font-semibold underline', 'View details'));
      card.onclick = () => open.current(s.id);
      marker.bindPopup(card, { offset: [0, -8] }).addTo(m);
      markers.current.set(s.id, marker);
    }
    bounds.current = pinned.length ? L.latLngBounds(pinned.map((p) => [p.pin.lat, p.pin.lng])) : null;
    fit();
    // `key` stands for `pinned`, which is a new array on every render
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    markers.current.forEach((mk, id) => {
      const chip = mk.getElement()?.firstElementChild;
      if (chip instanceof HTMLElement) paint(chip, id === activeId);
      mk.setZIndexOffset(id === activeId ? 1000 : 0);
    });
  }, [activeId, key]);

  const hidden = stays.length - pinned.length;
  return (
    <div className="relative isolate h-full w-full overflow-hidden rounded-card border border-line">
      <div ref={box} className="h-full w-full" role="region" aria-label="Map of rents" />
      {hidden > 0 && <p className="absolute bottom-6 left-2 z-[1000] rounded-full bg-surface px-3 py-1 text-[12px] font-semibold text-ink shadow-card">{hidden} not on the map (no location yet)</p>}
    </div>
  );
}
