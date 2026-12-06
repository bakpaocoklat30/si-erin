'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Compass, MapPin, RotateCcw } from 'lucide-react';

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

// Koordinat default SMKN 1 Adiwerna, Kab. Tegal ([lng, lat] untuk MapLibre)
const SCHOOL_LNG_LAT: [number, number] = [109.1365, -6.9412];
const DETAIL_ZOOM_THRESHOLD = 10.8;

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
  const [mapLibreReady, setMapLibreReady] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(8.8);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  const visiblePoints = useMemo(() => {
    if (!selectedRegion) return mapPoints;
    return mapPoints.filter(pt => pt.regency === selectedRegion);
  }, [mapPoints, selectedRegion]);

  // Kelompokkan titik GPS berdasarkan Kabupaten/Kota untuk tampilan level wilayah
  const regencyClusters = useMemo(() => {
    const groups = new Map<string, { latSum: number; lngSum: number; count: number }>();
    for (const pt of visiblePoints) {
      const key = pt.regency || 'Wilayah Lainnya';
      const cur = groups.get(key) || { latSum: 0, lngSum: 0, count: 0 };
      cur.latSum += pt.lat;
      cur.lngSum += pt.lng;
      cur.count += 1;
      groups.set(key, cur);
    }

    return Array.from(groups.entries()).map(([regency, data]) => ({
      regency,
      lat: data.latSum / data.count,
      lng: data.lngSum / data.count,
      count: data.count
    }));
  }, [visiblePoints]);

  const isDetailZoom = zoomLevel >= DETAIL_ZOOM_THRESHOLD;

  // Load MapLibre GL CSS & JS from unpkg CDN
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!document.getElementById('maplibre-css')) {
      const link = document.createElement('link');
      link.id = 'maplibre-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css';
      document.head.appendChild(link);
    }

    if ((window as any).maplibregl) {
      setMapLibreReady(true);
      return;
    }

    let script = document.getElementById('maplibre-js') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'maplibre-js';
      script.src = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
      script.async = true;
      document.head.appendChild(script);
    }

    const handleLoad = () => {
      if ((window as any).maplibregl) setMapLibreReady(true);
    };
    script.addEventListener('load', handleLoad);

    const poll = window.setInterval(() => {
      if ((window as any).maplibregl) {
        setMapLibreReady(true);
        window.clearInterval(poll);
      }
    }, 200);

    return () => {
      script?.removeEventListener('load', handleLoad);
      window.clearInterval(poll);
    };
  }, []);

  // Initialize MapLibre 3D instance
  useEffect(() => {
    if (!mapLibreReady || !mapContainerRef.current || mapInstanceRef.current) return;
    const maplibregl = (window as any).maplibregl;
    if (!maplibregl) return;

    const styleUrl = isDark
      ? 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
      : 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: styleUrl,
      center: SCHOOL_LNG_LAT,
      zoom: 8.8,
      pitch: 46,
      bearing: -12
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'top-right');

    const handleZoom = () => {
      setZoomLevel(map.getZoom());
    };
    map.on('zoom', handleZoom);

    mapInstanceRef.current = map;

    return () => {
      map.off('zoom', handleZoom);
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [mapLibreReady]);

  // Switch vector style dynamically when user toggles light/dark theme
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const styleUrl = isDark
      ? 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
      : 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';
    mapInstanceRef.current.setStyle(styleUrl);
  }, [isDark]);

  // Fit bounds when points or selectedRegion changes
  useEffect(() => {
    if (!mapLibreReady || !mapInstanceRef.current) return;
    const maplibregl = (window as any).maplibregl;
    const map = mapInstanceRef.current;

    if (selectedRegion && visiblePoints.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      visiblePoints.forEach(pt => bounds.extend([pt.lng, pt.lat]));
      map.fitBounds(bounds, {
        padding: 48,
        maxZoom: 12.2,
        pitch: 50,
        duration: 850
      });
    } else if (!selectedRegion && mapPoints.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      bounds.extend(SCHOOL_LNG_LAT);
      mapPoints.forEach(pt => bounds.extend([pt.lng, pt.lat]));
      map.fitBounds(bounds, {
        padding: 44,
        maxZoom: 9.8,
        pitch: 46,
        bearing: -12,
        duration: 750
      });
    }
  }, [mapLibreReady, selectedRegion, visiblePoints, mapPoints]);

  // Render markers according to zoom level (Regency clusters when zoomed out, Industry pins when zoomed in)
  useEffect(() => {
    if (!mapLibreReady || !mapInstanceRef.current) return;
    const maplibregl = (window as any).maplibregl;
    const map = mapInstanceRef.current;

    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    // 1. School Hub Marker (always visible)
    const schoolEl = document.createElement('div');
    schoolEl.style.cssText =
      'width:16px;height:16px;border-radius:9999px;background:#10b981;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(16,185,129,0.55);cursor:pointer;';
    const schoolMarker = new maplibregl.Marker({ element: schoolEl })
      .setLngLat(SCHOOL_LNG_LAT)
      .setPopup(new maplibregl.Popup({ offset: 12 }).setHTML(`<strong>${schoolShortName}</strong><br/>Pusat Koordinasi PKL`))
      .addTo(map);
    markersRef.current.push(schoolMarker);

    // 2. Progressive Zoom Clustering
    if (!isDetailZoom) {
      regencyClusters.forEach(cluster => {
        const el = document.createElement('button');
        el.type = 'button';
        el.style.cssText =
          'display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:9999px;background:rgba(15,23,42,0.9);color:#f8fafc;border:1.5px solid #3b82f6;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.35);cursor:pointer;';
        el.innerHTML = `<span>${cluster.regency}</span><span style="background:#2563eb;color:#fff;padding:1px 6px;border-radius:9999px;font-size:10px;">${cluster.count}</span>`;
        el.title = `Klik untuk memperdekat ke ${cluster.regency}`;
        el.addEventListener('click', e => {
          e.stopPropagation();
          map.flyTo({
            center: [cluster.lng, cluster.lat],
            zoom: 12.2,
            pitch: 50,
            duration: 900
          });
        });

        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([cluster.lng, cluster.lat])
          .addTo(map);
        markersRef.current.push(marker);
      });
    } else {
      visiblePoints.forEach(pt => {
        const el = document.createElement('div');
        el.style.cssText =
          'width:13px;height:13px;border-radius:9999px;background:#2563eb;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.4);cursor:pointer;';
        const popupHtml = pt.label
          ? `<strong>${pt.label}</strong><br/><span style="color:#64748b;font-size:11px;">${pt.regency}</span>`
          : `<strong>${pt.regency}</strong>`;

        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([pt.lng, pt.lat])
          .setPopup(new maplibregl.Popup({ offset: 10 }).setHTML(popupHtml))
          .addTo(map);
        markersRef.current.push(marker);
      });
    }
  }, [mapLibreReady, isDetailZoom, regencyClusters, visiblePoints, schoolShortName]);

  const handleResetView = useCallback(() => {
    setSelectedRegion(null);
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.flyTo({
      center: SCHOOL_LNG_LAT,
      zoom: 8.8,
      pitch: 46,
      bearing: -12,
      duration: 800
    });
  }, []);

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

        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium tabular-nums ${subSurface} ${mutedText}`}>
            <MapPin className="w-3 h-3 text-blue-500" />
            <span>{visiblePoints.length} titik GPS</span>
          </span>
          <button
            type="button"
            onClick={handleResetView}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${subSurface} ${
              isDark ? 'text-slate-200 hover:border-slate-700' : 'text-slate-700 hover:border-slate-300'
            }`}
            title="Kembalikan tampilan peta 3D ke awal"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset 3D</span>
          </button>
        </div>
      </div>

      {/* MapLibre GL 3D Canvas */}
      <div className={`relative rounded-xl border overflow-hidden z-0 ${subSurface}`}>
        <div
          ref={mapContainerRef}
          className={`w-full ${compact ? 'h-60 sm:h-64' : 'h-64 sm:h-72'}`}
        />

        {/* Zoom Mode Indicator Overlay */}
        <div className="absolute bottom-2.5 left-2.5 z-10 rounded-lg bg-slate-950/85 backdrop-blur-md text-slate-100 px-2.5 py-1 text-[11px] border border-white/10 pointer-events-none">
          {isDetailZoom
            ? 'Mode Detail: Titik Industri Aktif'
            : 'Mode Wilayah: Klik Kab/Kota atau zoom masuk untuk lihat DUDI'}
        </div>

        {!mapLibreReady && (
          <div className={`absolute inset-0 flex items-center justify-center text-xs ${mutedText} ${subSurface}`}>
            Memuat peta vektor 3D MapLibre...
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
