import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { HOLDER_TYPE_LABELS, type SearchResultItem } from '../types';

interface ResultsMapProps {
  center: { lat: number; lng: number };
  estateLabel: string;
  items: SearchResultItem[];
  selectedStockId: string | null;
  onSelect: (stockId: string) => void;
}

function makePinIcon(color: string, label: string, selected: boolean) {
  const size = selected ? 34 : 28;
  const ring = selected ? 'box-shadow: 0 0 0 4px rgba(217,119,6,0.35);' : 'box-shadow: 0 2px 6px rgba(0,0,0,0.28);';
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<div style="
      width:${size}px;height:${size}px;border-radius:9999px;
      background:${color};color:#ffffff;font-weight:700;font-size:12px;
      display:flex;align-items:center;justify-content:center;
      border:2px solid #ffffff;${ring}
    ">${label}</div>`,
  });
}

const userIcon = L.divIcon({
  className: '',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  popupAnchor: [0, -10],
  html: `<div style="
    width:18px;height:18px;border-radius:4px;
    background:#111111;border:3px solid #ffffff;
    box-shadow:0 2px 6px rgba(0,0,0,0.35);
  "></div>`,
});

function FitBounds({
  center,
  items,
}: {
  center: { lat: number; lng: number };
  items: SearchResultItem[];
}) {
  const map = useMap();

  useEffect(() => {
    const points: Array<[number, number]> = [[center.lat, center.lng]];
    for (const item of items) {
      points.push([item.lat, item.lng]);
    }
    if (points.length === 1) {
      map.setView(points[0], 13);
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 14 });
    }
  }, [map, center.lat, center.lng, items]);

  return null;
}

export function ResultsMap({
  center,
  estateLabel,
  items,
  selectedStockId,
  onSelect,
}: ResultsMapProps) {
  const boundsItems = useMemo(() => items, [items]);

  return (
    <div className="rounded-lg border border-border overflow-hidden bg-surface-elevated">
      <div className="px-4 py-2 border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
        <span className="font-medium text-text-primary">Map · OpenStreetMap</span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-text-primary inline-block" /> You
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-success inline-block" /> Exact
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-accent inline-block" /> Equivalent
          </span>
        </div>
      </div>

      <div className="h-[320px] lg:h-[560px] w-full relative z-0">
        <MapContainer
          center={[center.lat, center.lng]}
          zoom={12}
          className="h-full w-full"
          scrollWheelZoom={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitBounds center={center} items={boundsItems} />

          <Marker position={[center.lat, center.lng]} icon={userIcon}>
            <Popup>
              <div className="text-xs">
                <p className="font-semibold">Your location</p>
                <p>{estateLabel}</p>
              </div>
            </Popup>
          </Marker>

          {items.map((item, idx) => {
            const color = item.matchType === 'exact' ? '#15803D' : '#D97706';
            const selected = item.stockId === selectedStockId;
            return (
              <Marker
                key={item.stockId}
                position={[item.lat, item.lng]}
                icon={makePinIcon(color, String(idx + 1), selected)}
                eventHandlers={{ click: () => onSelect(item.stockId) }}
              >
                <Popup>
                  <div className="text-xs space-y-1 min-w-[160px]">
                    <p className="font-bold text-text-primary">
                      #{idx + 1} · {item.holderName}
                    </p>
                    <p className="text-text-muted">
                      {HOLDER_TYPE_LABELS[item.holderType]} · {item.matchLabel}
                    </p>
                    <p className="font-mono">{item.canonicalCode ?? item.rawName}</p>
                    <p>
                      {item.distanceKm.toFixed(1)} km · ETA ~{item.etaMin} min · {item.qty} {item.unit}
                    </p>
                    <p className="text-text-muted">Phone hidden until accepted</p>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
