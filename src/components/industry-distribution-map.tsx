'use client';

import { useState, useMemo } from 'react';
import { Compass } from 'lucide-react';

export interface IndustryRegionStat {
  label: string;
  count: number;
}

export interface IndustryMapPoint {
  lat: number;
  lng: number;
  regency: string;
  label?: string;
}

interface IndustryDistributionMapProps {
  title: string;
  subtitle: string;
  schoolShortName?: string;
  regions: IndustryRegionStat[];
  mapPoints: IndustryMapPoint[];
  unitLabel?: string;
  emptyMessage?: string;
  isDark: boolean;
  compact?: boolean;
}

const REGION_DOT_COLORS = [
  'bg-emerald-500',
  'bg-blue-500',
  'bg-amber-500',
  'bg-indigo-500',
  'bg-slate-400'
];

function projectGeoPoint(lat: number, lng: number): { x: number; y: number } {
  const minLng = 105.0;
  const maxLng = 115.0;
  const minLat = -8.8;
  const maxLat = -5.5;

  const normX = (lng - minLng) / (maxLng - minLng);
  const normY = (maxLat - lat) / (maxLat - minLat);

  const clampedX = Math.max(0.08, Math.min(0.92, normX));
  const clampedY = Math.max(0.14, Math.min(0.86, normY));

  return {
    x: Math.round(clampedX * 520),
    y: Math.round(clampedY * 250)
  };
}

export default function IndustryDistributionMap({
  title,
  subtitle,
  schoolShortName = 'SMKN 1 Adiwerna',
  regions,
  mapPoints,
  unitLabel = 'mitra',
  emptyMessage = 'Belum ada data wilayah industri yang tercatat.',
  isDark,
  compact = false
}: IndustryDistributionMapProps) {
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);

  const plottedMapNodes = useMemo(() => {
    if (mapPoints.length > 0) {
      return mapPoints.map((pt, idx) => {
        const coords = projectGeoPoint(pt.lat, pt.lng);
        return {
          id: `geo-${idx}`,
          x: coords.x,
          y: coords.y,
          regency: pt.regency,
          label: pt.label
        };
      });
    }

    const fallbackCoords = [
      { x: 225, y: 122 },
      { x: 248, y: 108 },
      { x: 165, y: 102 },
      { x: 310, y: 118 },
      { x: 380, y: 145 }
    ];
    return regions.map((reg, idx) => ({
      id: `reg-${idx}`,
      x: fallbackCoords[idx % fallbackCoords.length].x,
      y: fallbackCoords[idx % fallbackCoords.length].y,
      regency: reg.label,
      label: reg.label
    }));
  }, [mapPoints, regions]);

  const schoolHub = { x: 228, y: 120 };
  const subSurface = isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className="flex flex-col justify-between space-y-4 h-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Compass className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>{title}</span>
          </h3>
          <p className={`text-xs mt-0.5 ${mutedText}`}>{subtitle}</p>
        </div>
        {selectedRegion && (
          <button
            type="button"
            onClick={() => setSelectedRegion(null)}
            className="text-xs font-medium text-emerald-500 hover:text-emerald-400 cursor-pointer"
          >
            Tampilkan Semua Wilayah
          </button>
        )}
      </div>

      {/* Vector Map Canvas */}
      <div className={`relative rounded-xl border overflow-hidden ${subSurface}`}>
        <svg
          viewBox="0 0 520 250"
          className={`w-full block ${compact ? 'h-48 sm:h-52' : 'h-56 sm:h-64'}`}
          role="img"
          aria-label={title}
        >
          <defs>
            <pattern id="sierinMapGrid" width="26" height="26" patternUnits="userSpaceOnUse">
              <path
                d="M 26 0 L 0 0 0 26"
                fill="none"
                stroke={isDark ? '#1e293b' : '#e2e8f0'}
                strokeWidth="0.8"
              />
            </pattern>
            <radialGradient id="sierinHubRadar" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect width="520" height="250" fill="url(#sierinMapGrid)" />

          {/* Stylized Java / Regional Landmass Silhouette */}
          <path
            d="M 28,118 Q 75,88 135,96 T 230,92 Q 290,94 345,108 T 455,130 Q 485,142 496,158 L 478,176 Q 420,164 360,166 T 245,156 Q 170,152 105,158 T 32,142 Z"
            fill={isDark ? '#0f172a' : '#e2e8f0'}
            fillOpacity={isDark ? '0.9' : '0.65'}
            stroke={isDark ? '#334155' : '#cbd5e1'}
            strokeWidth="1.2"
          />
          <path
            d="M 65,62 Q 150,48 245,56 T 420,66"
            fill="none"
            stroke={isDark ? '#1e293b' : '#cbd5e1'}
            strokeWidth="1"
            strokeDasharray="4 4"
          />

          {/* Radar Rings */}
          <circle cx={schoolHub.x} cy={schoolHub.y} r="72" fill="url(#sierinHubRadar)" />
          <circle
            cx={schoolHub.x}
            cy={schoolHub.y}
            r="44"
            fill="none"
            stroke="#10b981"
            strokeOpacity="0.3"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <circle
            cx={schoolHub.x}
            cy={schoolHub.y}
            r="86"
            fill="none"
            stroke="#3b82f6"
            strokeOpacity="0.2"
            strokeWidth="1"
            strokeDasharray="4 4"
          />

          {/* Connection Arcs & Industry Nodes */}
          {plottedMapNodes.map(node => {
            const isHighlighted = !selectedRegion || node.regency === selectedRegion;
            const midX = (schoolHub.x + node.x) / 2;
            const midY = Math.min(schoolHub.y, node.y) - 18;
            return (
              <g key={node.id} opacity={isHighlighted ? 1 : 0.2}>
                <path
                  d={`M ${schoolHub.x},${schoolHub.y} Q ${midX},${midY} ${node.x},${node.y}`}
                  fill="none"
                  stroke="#10b981"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                />
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="4.5"
                  fill="#3b82f6"
                  stroke={isDark ? '#020617' : '#ffffff'}
                  strokeWidth="1.5"
                >
                  {node.label && <title>{`${node.label} (${node.regency})`}</title>}
                </circle>
              </g>
            );
          })}

          {/* School Hub Marker */}
          <g>
            <circle
              cx={schoolHub.x}
              cy={schoolHub.y}
              r="7"
              fill="#10b981"
              stroke={isDark ? '#020617' : '#ffffff'}
              strokeWidth="2"
            />
            <text
              x={schoolHub.x + 11}
              y={schoolHub.y + 4}
              fontSize="10"
              fontWeight="600"
              fill={isDark ? '#e2e8f0' : '#0f172a'}
            >
              {schoolShortName}
            </text>
          </g>

          <text x="12" y="20" fontSize="9" fill={isDark ? '#64748b' : '#94a3b8'}>
            6.9° LS · 109.1° BT
          </text>
          <text x="415" y="238" fontSize="9" fill={isDark ? '#64748b' : '#94a3b8'}>
            KORIDOR MITRA DUDI
          </text>
        </svg>
      </div>

      {/* Region Filter Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        {regions.length === 0 ? (
          <div className={`col-span-full py-2 text-center ${mutedText}`}>
            {emptyMessage}
          </div>
        ) : (
          regions.slice(0, 4).map((reg, idx) => {
            const active = selectedRegion === reg.label;
            return (
              <button
                key={reg.label}
                type="button"
                onClick={() => setSelectedRegion(active ? null : reg.label)}
                className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : `${subSurface} ${isDark ? 'hover:border-slate-700' : 'hover:border-slate-300'}`
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${REGION_DOT_COLORS[idx % REGION_DOT_COLORS.length]}`} />
                  <span className="font-medium truncate">{reg.label}</span>
                </div>
                <div className={`mt-1 font-semibold tabular-nums ${mutedText}`}>
                  {reg.count} {unitLabel}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
