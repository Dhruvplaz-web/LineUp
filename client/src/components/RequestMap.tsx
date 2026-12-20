import { Fragment, useEffect, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import { ESTATE_OPTIONS, HOLDER_TYPE_LABELS, type RequestTargetItem } from '../types';

interface RequestMapProps {
  targets: RequestTargetItem[];
}

const DEFAULT_ENGINEER_ESTATE = ESTATE_OPTIONS[0]; // MIDC Hingna (21.1, 78.99)
const TARGET_ANGLES_RAD = [-Math.PI / 4, (5 * Math.PI) / 12, (11 * Math.PI) / 12];

function makeHolderIcon(status: RequestTargetItem['status'], label: string) {
  const isAccepted = status === 'accepted';
  const isClosed = status === 'no_response' || status === 'declined';
  const size = isAccepted ? 34 : 28;
  const bg = isAccepted ? '#15803D' : isClosed ? '#71717A' : '#D97706';
  const opacity = isClosed ? 'opacity:0.65;' : '';
  const ring = isAccepted
    ? 'box-shadow:0 0 0 4px rgba(21,128,61,0.3);'
    : 'box-shadow:0 2px 6px rgba(0,0,0,0.28);';

  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<div style="
      width:${size}px;height:${size}px;border-radius:9999px;
      background:${bg};color:#ffffff;font-weight:700;font-size:12px;
      display:flex;align-items:center;justify-content:center;
      border:2px solid #ffffff;${ring}${opacity}
    ">${label}</div>`,
  });
}

const engineerIcon = L.divIcon({
  className: '',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
  popupAnchor: [0, -10],
  html: `<div style="
    width:20px;height:20px;border-radius:4px;
    background:#111111;border:3px solid #ffffff;
    box-shadow:0 2px 6px rgba(0,0,0,0.35);
  "></div>`,
});

function resolveTargetCoords(target: RequestTargetItem, index: number): [number, number] {
  const estateCenter =
    ESTATE_OPTIONS.find((e) => e.id === target.estate) ?? DEFAULT_ENGINEER_ESTATE;
  const angle = TARGET_ANGLES_RAD[index % TARGET_ANGLES_RAD.length];

  // Spread markers around their estate center (scaled gently by ETA when in Hingna)
  const isSameEstateAsEngineer = estateCenter.id === DEFAULT_ENGINEER_ESTATE.id;
  const radiusDeg = isSameEstateAsEngineer
    ? Math.min(0.025, Math.max(0.009, ((target.etaMin ?? 15) / 1000) * 0.9))
    : 0.008;

  return [
    estateCenter.lat + Math.sin(angle) * radiusDeg,
    estateCenter.lng + Math.cos(angle) * radiusDeg,
  ];
}

function FitBounds({ points }: { points: Array<[number, number]> }) {
  const map = useMap();

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (points.length <= 1) {
      map.setView(points[0] ?? [DEFAULT_ENGINEER_ESTATE.lat, DEFAULT_ENGINEER_ESTATE.lng], 13, {
        animate: !reducedMotion,
      });
    } else {
      map.fitBounds(L.latLngBounds(points), {
        padding: [40, 40],
        maxZoom: 14,
        animate: !reducedMotion,
      });
    }
  }, [map, points]);

  return null;
}

export function RequestMap({ targets }: RequestMapProps) {
  const engineerPos: [number, number] = [
    DEFAULT_ENGINEER_ESTATE.lat,
    DEFAULT_ENGINEER_ESTATE.lng,
  ];

  const mappedTargets = useMemo(
    () =>
      targets.map((target, index) => ({
        target,
        index,
        pos: resolveTargetCoords(target, index),
      })),
    [targets]
  );

  const boundsPoints = useMemo(
    () => [engineerPos, ...mappedTargets.map((m) => m.pos)],
    [engineerPos[0], engineerPos[1], mappedTargets]
  );

  return (
    <div className="rounded-lg border border-border overflow-hidden bg-surface-elevated">
      <div className="px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
        <span className="font-display font-bold text-text-primary">
          Dispatch Map · Simulated data
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-text-primary inline-block" aria-hidden="true" />
            Engineer
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-accent inline-block" aria-hidden="true" />
            Pinged
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-success inline-block" aria-hidden="true" />
            Accepted
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-500 inline-block" aria-hidden="true" />
            Closed
          </span>
        </div>
      </div>

      <div className="h-[320px] lg:h-[420px] w-full relative z-0">
        <MapContainer
          center={engineerPos}
          zoom={12}
          className="h-full w-full"
          scrollWheelZoom={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitBounds points={boundsPoints} />

          {/* Engineer-to-holder dispatch lines */}
          {mappedTargets.map(({ target, pos }) => {
            const isAccepted = target.status === 'accepted';
            const isPinged = target.status === 'pinged';

            return (
              <Fragment key={`${target.id}-lines`}>
                <Polyline
                  positions={[engineerPos, pos]}
                  pathOptions={{
                    className: 'request-line-base',
                    color: isAccepted ? '#15803D' : '#D97706',
                    weight: isAccepted ? 5 : 3,
                    opacity: isAccepted ? 0.95 : isPinged ? 0.45 : 0,
                  }}
                />
                <Polyline
                  positions={[engineerPos, pos]}
                  pathOptions={{
                    className: 'request-line-pulse',
                    color: '#D97706',
                    weight: 4,
                    opacity: isPinged ? 0.95 : 0,
                    dashArray: '10 18',
                  }}
                />
              </Fragment>
            );
          })}

          {/* Engineer marker */}
          <Marker position={engineerPos} icon={engineerIcon}>
            <Popup>
              <div className="text-xs space-y-0.5">
                <p className="font-bold text-text-primary">Engineer location</p>
                <p className="text-text-muted">{DEFAULT_ENGINEER_ESTATE.label}</p>
              </div>
            </Popup>
          </Marker>

          {/* Target holder markers */}
          {mappedTargets.map(({ target, index, pos }) => {
            const statusText =
              target.status === 'accepted'
                ? 'Accepted'
                : target.status === 'pinged'
                  ? 'Pinged'
                  : 'Closed';

            return (
              <Marker
                key={target.id}
                position={pos}
                icon={makeHolderIcon(target.status, String(index + 1))}
              >
                <Popup>
                  <div className="text-xs space-y-1 min-w-[160px]">
                    <p className="font-bold text-text-primary">
                      #{index + 1} · {target.holderName}
                    </p>
                    <p className="text-text-muted">
                      {HOLDER_TYPE_LABELS[target.holderType]} · {target.estate} (estate location)
                    </p>
                    <p className="font-semibold">
                      Status: {statusText}
                      {target.etaMin !== null ? ` · ETA ~${target.etaMin} min` : ''}
                    </p>
                    <p className="text-text-muted">
                      {target.contactHidden ? 'Phone hidden until accepted' : target.contactPhone}
                    </p>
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
