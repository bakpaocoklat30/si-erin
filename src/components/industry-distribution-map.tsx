'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { Compass, MapPin } from 'lucide-react';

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

// Koordinat default SMKN 1 Adiwerna, Kab. Tegal
const SCHOOL_CENTER: [number, number] = [-6.9412, 109.1365];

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
  const [leafletReady, setLeafletReady] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const layerGroupRef = useRef<any>(null);

  const visiblePoints = useMemo(() => {
    if (!selectedRegion) return mapPoints;
    return mapPoints.filter(pt => pt.regency === selectedRegion);
  }, [mapPoints, selectedRegion]);

  // Load Leaflet CSS & JS from unpkg CDN (matching existing repo pattern & CSP)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    if ((window as any).L) {
      setLeafletReady(true);
      return;
    }

    let script = document.getElementById('leaflet-js') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'leaflet-js';
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.async = true;
      document.head.appendChild(script);
    }

    const handleLoad = () => {
      if ((window as any).L) setLeafletReady(true);
    };
    script.addEventListener('load', handleLoad);

    const poll = window.setInterval(() => {
      if ((window as any).L) {
        setLeafletReady(true);
        window.clearInterval(poll);
      }
    }, 200);

    return () => {
      script?.removeEventListener('load', handleLoad);
      window.clearInterval(poll);
    };
  }, []);

  // Initialize Leaflet Map instance once ready
  useEffect(() => {
    if (!leafletReady || !mapContainerRef.current || mapInstanceRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    const map = L.map(mapContainerRef.current, {
      center: SCHOOL_CENTER,
      zoom: 10,
      scrollWheelZoom: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, [leafletReady]);

  // Render markers & connection lines whenever points or filter change
  useEffect(() => {
    if (!leafletReady || !mapInstanceRef.current || !layerGroupRef.current) return;
    const L = (window as any).L;
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;

    layerGroup.clearLayers();

    // School Hub marker
    const schoolMarker = L.circleMarker(SCHOOL_CENTER, {
      radius: 8,
      color: '#ffffff',
      weight: 2,
      fillColor: '#10b981',
      fillOpacity: 1
    }).bindPopup(`<strong>${schoolShortName}</strong><br/>Pusat Koordinasi PKL`);
    schoolMarker.addTo(layerGroup);

    const boundsCoords: [number, number][] = [SCHOOL_CENTER];

    visiblePoints.forEach(pt => {
      const coord: [number, number] = [pt.lat, pt.lng];
      boundsCoords.push(coord);

      L.polyline([SCHOOL_CENTER, coord], {
        color: '#10b981',
        weight: 1.5,
        opacity: 0.45,
        dashArray: '4 4'
      }).addTo(layerGroup);

      const titleText = pt.label ? `<strong>${pt.label}</strong><br/>${pt.regency}` : `<strong>${pt.regency}</strong>`;
      L.circleMarker(coord, {
        radius: 6,
        color: '#ffffff',
        weight: 1.5,
        fillColor: '#2563eb',
        fillOpacity: 0.95
      })
        .bindPopup(titleText)
        .addTo(layerGroup);
    });

    if (boundsCoords.length > 1) {
      map.fitBounds(L.latLngBounds(boundsCoords), {
        padding: [28, 28],
        maxZoom: 13
      });
    } else {
      map.setView(SCHOOL_CENTER, 10);
    }
  }, [leafletReady, visiblePoints, schoolShortName]);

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

        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium tabular-nums ${subSurface} ${mutedText}`}>
            <MapPin className="w-3 h-3 text-blue-500" />
            <span>{visiblePoints.length} titik GPS</span>
          </span>
          {selectedRegion && (
            <button
              type="button"
              onClick={() => setSelectedRegion(null)}
              className="text-xs font-medium text-emerald-500 hover:text-emerald-400 cursor-pointer"
            >
              Semua Wilayah
            </button>
          )}
        </div>
      </div>

      {/* Real OpenStreetMap Leaflet Canvas */}
      <div className={`relative rounded-xl border overflow-hidden z-0 ${subSurface}`}>
        <div
          ref={mapContainerRef}
          className={`w-full ${compact ? 'h-56 sm:h-64' : 'h-64 sm:h-72'}`}
        />
        {!leafletReady && (
          <div className={`absolute inset-0 flex items-center justify-center text-xs ${mutedText} ${subSurface}`}>
            Memuat peta interaktif OpenStreetMap...
          </div>
        )}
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
