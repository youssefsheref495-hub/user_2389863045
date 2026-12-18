import React from 'react';
import type { MapBuildingRect, MinimapBlip } from '../game/types';

interface RadarMinimapProps {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  blips: MinimapBlip[];
  buildings: MapBuildingRect[];
  districtName: string;
  missionActive: boolean;
  onOpenMap?: () => void;
}

const RADAR_RADIUS = 56;
const WORLD_RANGE = 112;
const WEST_ROADS_NS = [-90, -60, -30, 0, 30, 60, 90];
const EAST_ROADS_NS = [170, 200, 230, 260];
const ROAD_EW = [-90, -60, -30, 0, 30, 60, 90];
const BRIDGE_Z = [-60, 0, 60];

export const RadarMinimap: React.FC<RadarMinimapProps> = ({
  playerX,
  playerZ,
  playerHeading,
  blips,
  buildings,
  districtName,
  missionActive,
  onOpenMap,
}) => {
  const mapCoord = (wx: number, wz: number) => {
    const dx = ((wx - playerX) / WORLD_RANGE) * RADAR_RADIUS;
    const dz = ((wz - playerZ) / WORLD_RANGE) * RADAR_RADIUS;
    const dist = Math.hypot(dx, dz);
    if (dist > RADAR_RADIUS - 5) {
      const scale = (RADAR_RADIUS - 5) / dist;
      return { x: 64 + dx * scale, y: 64 + dz * scale, clamped: true };
    }
    return { x: 64 + dx, y: 64 + dz, clamped: false };
  };

  const toRawX = (wx: number) => 64 + ((wx - playerX) / WORLD_RANGE) * RADAR_RADIUS;
  const toRawZ = (wz: number) => 64 + ((wz - playerZ) / WORLD_RANGE) * RADAR_RADIUS;
  const scaleFactor = RADAR_RADIUS / WORLD_RANGE;

  const deg = (-playerHeading * 180) / Math.PI + 180;
  const roadW = 9.4 * scaleFactor;
  const riverX = toRawX(106);
  const riverW = (154 - 106) * scaleFactor;
  const westLeft = toRawX(-118);
  const westWidth = (106 - -118) * scaleFactor;
  const eastLeft = toRawX(154);
  const eastWidth = (278 - 154) * scaleFactor;

  return (
    <div className="flex flex-col items-start gap-1.5 select-none">
      <button
        type="button"
        onClick={onOpenMap}
        title="فتح خريطة المدينتين"
        className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#120922]/92 border-2 border-pink-500/55 overflow-hidden shadow-lg cursor-pointer hover:border-cyan-400 transition-colors"
      >
        <svg viewBox="0 0 128 128" className="w-full h-full">
          <defs>
            <clipPath id="radar-clip">
              <circle cx="64" cy="64" r="56" />
            </clipPath>
          </defs>

          <circle cx="64" cy="64" r="56" fill="#180d2c" stroke="rgba(34,211,238,0.25)" strokeWidth="1" />

          <g clipPath="url(#radar-clip)">
            {/* Water Channel between West & East Cities (x: 106..154) */}
            {riverX < 128 && riverX + riverW > 0 && (
              <rect
                x={riverX}
                y="0"
                width={riverW}
                height="128"
                fill="rgba(6, 182, 212, 0.38)"
              />
            )}

            {/* Golden Sandy Beach (x: 274..318) & Open Vice Ocean (x >= 318) */}
            <rect
              x={toRawX(274)}
              y="0"
              width={(318 - 274) * scaleFactor}
              height="128"
              fill="rgba(251, 191, 36, 0.36)"
            />
            <rect
              x={toRawX(318)}
              y="0"
              width={180 * scaleFactor}
              height="128"
              fill="rgba(14, 165, 233, 0.42)"
            />
            {/* Harbor Piers & Lighthouse Causeway */}
            <rect
              x={toRawX(282)}
              y={toRawZ(52)}
              width={(344 - 282) * scaleFactor}
              height={8 * scaleFactor}
              fill="rgba(180, 120, 68, 0.85)"
            />
            <rect
              x={toRawX(282)}
              y={toRawZ(88)}
              width={(344 - 282) * scaleFactor}
              height={8 * scaleFactor}
              fill="rgba(180, 120, 68, 0.85)"
            />
            <rect
              x={toRawX(274)}
              y={toRawZ(-86)}
              width={(336 - 274) * scaleFactor}
              height={8 * scaleFactor}
              fill="rgba(148, 163, 184, 0.72)"
            />
            <circle
              cx={toRawX(336)}
              cy={toRawZ(-82)}
              r={9 * scaleFactor}
              fill="rgba(148, 163, 184, 0.85)"
            />

            {/* West & East Asphalt Roads */}
            {WEST_ROADS_NS.map((c) => {
              const rx = toRawX(c);
              return (
                <rect
                  key={`wns-${c}`}
                  x={rx - roadW / 2}
                  y="0"
                  width={roadW}
                  height="128"
                  fill="rgba(15, 23, 42, 0.88)"
                />
              );
            })}
            {EAST_ROADS_NS.map((c) => {
              const rx = toRawX(c);
              return (
                <rect
                  key={`ens-${c}`}
                  x={rx - roadW / 2}
                  y="0"
                  width={roadW}
                  height="128"
                  fill="rgba(15, 23, 42, 0.88)"
                />
              );
            })}
            {ROAD_EW.map((c) => {
              const rz = toRawZ(c);
              return (
                <g key={`ew-${c}`}>
                  <rect
                    x={westLeft}
                    y={rz - roadW / 2}
                    width={westWidth}
                    height={roadW}
                    fill="rgba(15, 23, 42, 0.88)"
                  />
                  <rect
                    x={eastLeft}
                    y={rz - roadW / 2}
                    width={eastWidth}
                    height={roadW}
                    fill="rgba(15, 23, 42, 0.88)"
                  />
                </g>
              );
            })}

            {/* 3 Waterfront Bridges + Elevated East Overpass */}
            {BRIDGE_Z.map((bz) => (
              <rect
                key={`br-${bz}`}
                x={toRawX(92)}
                y={toRawZ(bz) - roadW / 2}
                width={(168 - 92) * scaleFactor}
                height={roadW}
                fill="#ec4899"
                opacity="0.72"
              />
            ))}
            <rect
              x={toRawX(200) - roadW / 2}
              y={toRawZ(-76)}
              width={roadW}
              height={152 * scaleFactor}
              fill="#22d3ee"
              opacity="0.58"
            />

            {/* Actual 3D Building Footprints */}
            {buildings.map((b, idx) => {
              const x1 = toRawX(b.minX);
              const z1 = toRawZ(b.minZ);
              const w = (b.maxX - b.minX) * scaleFactor;
              const h = (b.maxZ - b.minZ) * scaleFactor;
              if (x1 + w < 0 || x1 > 128 || z1 + h < 0 || z1 > 128) return null;
              const fill =
                b.kind === 'house'
                  ? '#f43f8e'
                  : b.kind === 'diner'
                    ? '#22d3ee'
                    : b.kind === 'barber'
                      ? '#fbbf24'
                      : b.kind === 'bank'
                        ? '#a855f7'
                        : b.kind === 'club'
                          ? '#ec4899'
                          : b.kind === 'hospital'
                            ? '#ef4444'
                            : b.kind === 'mall'
                              ? '#10b981'
                              : b.kind === 'lounge'
                                ? '#38bdf8'
                                : b.kind === 'port'
                                  ? '#0284c7'
                                  : b.kind === 'lighthouse'
                                    ? '#f97316'
                                    : 'rgba(148, 163, 184, 0.36)';
              return (
                <rect
                  key={`b-${idx}`}
                  x={x1}
                  y={z1}
                  width={Math.max(1.5, w)}
                  height={Math.max(1.5, h)}
                  rx="0.8"
                  fill={fill}
                  stroke={b.kind !== 'building' ? '#ffffff' : 'rgba(244,114,182,0.22)'}
                  strokeWidth={b.kind !== 'building' ? '0.6' : '0.35'}
                />
              );
            })}
          </g>

          <circle cx="64" cy="64" r="34" fill="none" stroke="rgba(244,114,182,0.16)" strokeWidth="1" />

          {blips.map((b, i) => {
            const pos = mapCoord(b.x, b.z);
            if (b.kind === 'npc') {
              return (
                <circle key={`n-${i}`} cx={pos.x} cy={pos.y} r="1.2" fill="#e2e8f0" opacity="0.35" />
              );
            }
            if (b.kind === 'interior') {
              return (
                <rect
                  key={`in-${i}`}
                  x={pos.x - 2.2}
                  y={pos.y - 2.2}
                  width="4.4"
                  height="4.4"
                  rx="0.8"
                  fill="#fde047"
                  stroke="#0f172a"
                  strokeWidth="0.7"
                />
              );
            }
            if (b.kind === 'gang') {
              return (
                <circle
                  key={`g-${i}`}
                  cx={pos.x}
                  cy={pos.y}
                  r="2.4"
                  fill="#a855f7"
                  stroke="#ffffff"
                  strokeWidth="0.6"
                />
              );
            }
            if (b.kind === 'coin') {
              return (
                <circle
                  key={`c-${i}`}
                  cx={pos.x}
                  cy={pos.y}
                  r={pos.clamped ? 1.5 : 2.0}
                  fill="#fbbf24"
                  opacity={pos.clamped ? 0.45 : 0.9}
                />
              );
            }
            if (b.kind === 'medkit') {
              return (
                <rect
                  key={`m-${i}`}
                  x={pos.x - 2.1}
                  y={pos.y - 2.1}
                  width="4.2"
                  height="4.2"
                  rx="1"
                  fill="#f43f8e"
                />
              );
            }
            if (b.kind === 'shop') {
              return (
                <rect
                  key={`s-${i}`}
                  x={pos.x - 3}
                  y={pos.y - 3}
                  width="6"
                  height="6"
                  rx="1"
                  fill="#f59e0b"
                  stroke="#ffffff"
                  strokeWidth="0.8"
                />
              );
            }
            if (b.kind === 'property') {
              return (
                <polygon
                  key={`pr-${i}`}
                  points={`${pos.x},${pos.y - 3.6} ${pos.x + 3.6},${pos.y + 3} ${pos.x - 3.6},${pos.y + 3}`}
                  fill="#ec4899"
                  stroke="#ffffff"
                  strokeWidth="0.7"
                />
              );
            }
            if (b.kind === 'car') {
              return (
                <rect
                  key={`v-${i}`}
                  x={pos.x - 2.4}
                  y={pos.y - 2.4}
                  width="4.8"
                  height="4.8"
                  rx="1"
                  fill="#a5f3fc"
                  stroke="#0f172a"
                  strokeWidth="0.8"
                />
              );
            }
            if (b.kind === 'landmark') {
              return (
                <rect
                  key={`l-${i}`}
                  x={pos.x - 2.6}
                  y={pos.y - 2.6}
                  width="5.2"
                  height="5.2"
                  rx="1.2"
                  fill="#10b981"
                  stroke="#ffffff"
                  strokeWidth="0.9"
                />
              );
            }
            if (b.kind === 'port') {
              return (
                <rect
                  key={`pt-${i}`}
                  x={pos.x - 2.8}
                  y={pos.y - 2.8}
                  width="5.6"
                  height="5.6"
                  rx="1.2"
                  fill="#0ea5e9"
                  stroke="#ffffff"
                  strokeWidth="0.9"
                />
              );
            }
            if (b.kind === 'lighthouse') {
              return (
                <circle
                  key={`lh-${i}`}
                  cx={pos.x}
                  cy={pos.y}
                  r="3.2"
                  fill="#fbbf24"
                  stroke="#ef4444"
                  strokeWidth="1.2"
                />
              );
            }
            if (b.kind === 'mission') {
              return (
                <g key={`ms-${i}`} transform={`translate(${pos.x}, ${pos.y})`}>
                  <polygon
                    points="0,-5.5 5.5,0 0,5.5 -5.5,0"
                    fill={missionActive ? '#22d3ee' : '#f43f8e'}
                    stroke="#ffffff"
                    strokeWidth="1.1"
                  />
                </g>
              );
            }
            return (
              <circle
                key={`p-${i}`}
                cx={pos.x}
                cy={pos.y}
                r="3.8"
                fill="#ef4444"
                stroke="#3b82f6"
                strokeWidth="1.4"
              />
            );
          })}

          <g transform={`translate(64, 64) rotate(${deg})`}>
            <polygon points="0,-6.5 4.8,5 0,2.5 -4.8,5" fill="#22d3ee" stroke="#ffffff" strokeWidth="1" />
          </g>
        </svg>
      </button>
      <div className="text-[11px] sm:text-xs font-semibold text-cyan-200 bg-[#120922]/90 border border-pink-500/30 px-2.5 py-1 rounded-md whitespace-nowrap">
        {districtName}
      </div>
    </div>
  );
};
