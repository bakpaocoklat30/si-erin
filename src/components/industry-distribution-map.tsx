'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Compass, MapPin, RotateCcw, Maximize2, Minimize2, Flame } from 'lucide-react';

export interface IndustryRegionStat {
  label: string;
  count: number;
}

export interface IndustryMapPoint {
  id?: string;
  lat: number;
  lng: number;
  regency: string;
  label?: string;
  sector?: string | null;
  address?: string | null;
  phone?: string | null;
  contactPerson?: string | null;
  contactPersonPhone?: string | null;
  workType?: string | null;
  detailHref?: string | null;
  studentNames?: string[];
  studentCount?: number;
  quotaRemaining?: number | null;
  quotaTotal?: number;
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
  hidePointPopups?: boolean;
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

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function calcDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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
  compact = false,
  hidePointPopups = false
}: IndustryDistributionMapProps) {
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [mapLibreReady, setMapLibreReady] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(8.8);
  const [renderTick, setRenderTick] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(false);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  const visiblePoints = useMemo(() => {
    if (!selectedRegion) return mapPoints;
    return mapPoints.filter(pt => pt.regency === selectedRegion);
  }, [mapPoints, selectedRegion]);

  // Kelompokkan titik GPS berdasarkan Kabupaten/Kota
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

    return Array.from(groups.entries())
      .map(([regency, data]) => ({
        regency,
        lat: data.latSum / data.count,
        lng: data.lngSum / data.count,
        count: data.count
      }))
      .sort((a, b) => b.count - a.count);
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

    const handleViewportChange = () => {
      setZoomLevel(map.getZoom());
      setRenderTick(t => t + 1);
    };
    map.on('zoomend', handleViewportChange);
    map.on('moveend', handleViewportChange);
    map.on('styledata', () => setRenderTick(t => t + 1));

    mapInstanceRef.current = map;

    return () => {
      map.off('zoomend', handleViewportChange);
      map.off('moveend', handleViewportChange);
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

  // Sync Heatmap Layer
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!mapLibreReady || !map || !map.isStyleLoaded()) return;

    const sourceId = 'sierin-heatmap-src';
    const layerId = 'sierin-heatmap-layer';

    if (!showHeatmap) {
      if (map.getLayer(layerId)) map.removeLayer(layerId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);
      return;
    }

    const geojson = {
      type: 'FeatureCollection',
      features: visiblePoints.map(pt => ({
        type: 'Feature',
        properties: {
          weight: pt.studentNames && pt.studentNames.length > 0 ? Math.min(5, pt.studentNames.length) : 1
        },
        geometry: {
          type: 'Point',
          coordinates: [pt.lng, pt.lat]
        }
      }))
    };

    const existingSource = map.getSource(sourceId);
    if (existingSource) {
      existingSource.setData(geojson);
    } else {
      map.addSource(sourceId, { type: 'geojson', data: geojson });
      map.addLayer({
        id: layerId,
        type: 'heatmap',
        source: sourceId,
        paint: {
          'heatmap-weight': ['get', 'weight'],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 7, 1, 13, 2.5],
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0,
            'rgba(16,185,129,0)',
            0.25,
            'rgba(16,185,129,0.55)',
            0.55,
            'rgba(59,130,246,0.75)',
            0.8,
            'rgba(245,158,11,0.85)',
            1,
            'rgba(239,68,68,0.95)'
          ],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 7, 18, 13, 34],
          'heatmap-opacity': 0.8
        }
      });
    }
  }, [mapLibreReady, showHeatmap, visiblePoints, renderTick]);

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

  // Render markers with dynamic screen-space merging for overlapping regency labels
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
    const schoolPopup = new maplibregl.Popup({ offset: 12 }).setHTML(
      `<div style="color:#0f172a;font-size:12px;line-height:1.4;"><strong>${escapeHtml(schoolShortName)}</strong><br/><span style="color:#475569;font-size:11px;">Pusat Koordinasi PKL</span></div>`
    );
    const schoolMarker = new maplibregl.Marker({ element: schoolEl })
      .setLngLat(SCHOOL_LNG_LAT)
      .setPopup(schoolPopup)
      .addTo(map);
    markersRef.current.push(schoolMarker);

    // 2. Progressive Zoom Clustering
    if (!isDetailZoom) {
      const mergedGroups: {
        latSum: number;
        lngSum: number;
        totalCount: number;
        regencies: string[];
        px: { x: number; y: number };
      }[] = [];

      for (const c of regencyClusters) {
        const projected = map.project([c.lng, c.lat]);
        const targetGroup = mergedGroups.find(g => {
          const dx = g.px.x - projected.x;
          const dy = g.px.y - projected.y;
          return Math.hypot(dx, dy) < 95;
        });

        if (targetGroup) {
          targetGroup.latSum += c.lat * c.count;
          targetGroup.lngSum += c.lng * c.count;
          targetGroup.totalCount += c.count;
          targetGroup.regencies.push(c.regency);
        } else {
          mergedGroups.push({
            latSum: c.lat * c.count,
            lngSum: c.lng * c.count,
            totalCount: c.count,
            regencies: [c.regency],
            px: { x: projected.x, y: projected.y }
          });
        }
      }

      mergedGroups.forEach(group => {
        const centerLat = group.latSum / group.totalCount;
        const centerLng = group.lngSum / group.totalCount;
        const isMulti = group.regencies.length > 1;
        const labelText = isMulti
          ? `${group.regencies[0]} +${group.regencies.length - 1}`
          : group.regencies[0];

        const el = document.createElement('button');
        el.type = 'button';
        el.style.cssText =
          'display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:9999px;background:rgba(15,23,42,0.92);color:#f8fafc;border:1.5px solid #3b82f6;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.35);cursor:pointer;';
        el.innerHTML = `<span>${escapeHtml(labelText)}</span><span style="background:#2563eb;color:#fff;padding:1px 6px;border-radius:9999px;font-size:10px;">${group.totalCount}</span>`;
        el.title = isMulti
          ? `${group.regencies.join(', ')} (${group.totalCount} titik) — Klik untuk memperdekat`
          : `${group.regencies[0]} (${group.totalCount} titik) — Klik untuk memperdekat`;

        el.addEventListener('click', e => {
          e.stopPropagation();
          const nextZoom = isMulti ? Math.max(zoomLevel + 1.4, 10.2) : 12.2;
          map.flyTo({
            center: [centerLng, centerLat],
            zoom: nextZoom,
            pitch: 50,
            duration: 850
          });
        });

        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([centerLng, centerLat])
          .addTo(map);
        markersRef.current.push(marker);
      });
    } else {
      const coordBuckets = new Map<string, { lat: number; lng: number; items: IndustryMapPoint[] }>();
      for (const pt of visiblePoints) {
        const key = `${pt.lat.toFixed(4)},${pt.lng.toFixed(4)}`;
        const existing = coordBuckets.get(key);
        if (existing) {
          existing.items.push(pt);
        } else {
          coordBuckets.set(key, { lat: pt.lat, lng: pt.lng, items: [pt] });
        }
      }

      coordBuckets.forEach(bucket => {
        const el = document.createElement('div');
        el.style.cssText = hidePointPopups
          ? 'width:12px;height:12px;border-radius:9999px;background:#2563eb;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.4);'
          : 'width:14px;height:14px;border-radius:9999px;background:#2563eb;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.45);cursor:pointer;';

        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([bucket.lng, bucket.lat]);

        if (!hidePointPopups) {
          const distKm = calcDistanceKm(SCHOOL_LNG_LAT[1], SCHOOL_LNG_LAT[0], bucket.lat, bucket.lng);
          const mapsUrl = `https://www.google.com/maps?q=${bucket.lat},${bucket.lng}`;

          const listHtml = bucket.items
            .map(item => {
              const name = escapeHtml(item.label || item.regency || 'Mitra Industri');
              const reg = escapeHtml(item.regency || '');
              const sector = item.sector ? escapeHtml(item.sector) : '';
              const workType = item.workType ? escapeHtml(item.workType) : '';
              const address = item.address ? escapeHtml(item.address) : '';
              const phone = item.phone ? escapeHtml(item.phone) : '';
              const pic = item.contactPerson ? escapeHtml(item.contactPerson) : '';
              const picPhone = item.contactPersonPhone ? escapeHtml(item.contactPersonPhone) : '';

              const badgeParts = [sector, workType].filter(Boolean);
              const metaHtml = badgeParts.length > 0
                ? `<div style="color:#4f46e5;font-size:10px;font-weight:600;margin-top:2px;">${badgeParts.join(' · ')}</div>`
                : '';
              const addressHtml = address
                ? `<div style="color:#475569;font-size:11px;margin-top:3px;">Alamat: ${address}</div>`
                : '';
              const contactLine = [
                phone ? `Telp: ${phone}` : '',
                pic ? `PIC: ${pic}${picPhone ? ` (${picPhone})` : ''}` : ''
              ].filter(Boolean).join(' · ');
              const contactHtml = contactLine
                ? `<div style="color:#475569;font-size:11px;margin-top:2px;">${contactLine}</div>`
                : '';

              const quotaHtml =
                typeof item.quotaRemaining === 'number'
                  ? `<div style="color:#059669;font-size:11px;font-weight:600;margin-top:3px;">Sisa kuota: ${item.quotaRemaining}${typeof item.quotaTotal === 'number' ? ` / ${item.quotaTotal}` : ''}</div>`
                  : '';

              let studentsHtml = '';
              if (item.studentNames && item.studentNames.length > 0) {
                const previewNames = item.studentNames.slice(0, 4).map(escapeHtml).join(', ');
                const extra = item.studentNames.length > 4 ? ` (+${item.studentNames.length - 4} lainnya)` : '';
                studentsHtml = `<div style="color:#334155;font-size:11px;margin-top:3px;"><strong>Siswa (${item.studentNames.length}):</strong> ${previewNames}${extra}</div>`;
              }

              const detailHtml = item.detailHref
                ? `<div style="margin-top:4px;"><a href="${escapeHtml(item.detailHref)}" style="color:#059669;font-size:11px;font-weight:600;text-decoration:none;">Detail Profil DUDI →</a></div>`
                : '';

              return `<div style="margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid #e2e8f0;"><strong>${name}</strong>${item.label && reg ? `<br/><span style="color:#64748b;font-size:11px;">${reg}</span>` : ''}${metaHtml}${addressHtml}${contactHtml}${quotaHtml}${studentsHtml}${detailHtml}</div>`;
            })
            .join('');

          const footerHtml = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;margin-top:2px;"><span style="color:#64748b;">~${distKm.toFixed(1)} km dr sekolah</span><a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;font-weight:600;text-decoration:none;">Google Maps &#8599;</a></div>`;

          const popup = new maplibregl.Popup({ offset: 12 }).setHTML(
            `<div style="color:#0f172a;font-size:12px;line-height:1.4;max-width:240px;">${listHtml}${footerHtml}</div>`
          );
          marker.setPopup(popup);
        }

        marker.addTo(map);
        markersRef.current.push(marker);
      });
    }
  }, [mapLibreReady, isDetailZoom, regencyClusters, visiblePoints, schoolShortName, zoomLevel, renderTick, hidePointPopups]);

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

  useEffect(() => {
    const handleFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      setTimeout(() => mapInstanceRef.current?.resize(), 120);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
        setTimeout(() => mapInstanceRef.current?.resize(), 120);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  const toggleFullscreen = useCallback(async () => {
    const target = wrapperRef.current;
    if (!target) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (target.requestFullscreen) {
        await target.requestFullscreen();
      } else {
        setIsFullscreen(prev => {
          setTimeout(() => mapInstanceRef.current?.resize(), 120);
          return !prev;
        });
      }
    } catch {
      setIsFullscreen(prev => {
        setTimeout(() => mapInstanceRef.current?.resize(), 120);
        return !prev;
      });
    }
  }, []);

  const subSurface = isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-500';

  return (
    <div
      ref={wrapperRef}
      className={
        isFullscreen
          ? `fixed inset-0 z-[100] flex flex-col justify-between p-4 sm:p-6 space-y-4 ${
              isDark ? 'bg-slate-950 text-slate-100' : 'bg-white text-slate-900'
            }`
          : 'flex flex-col justify-between space-y-4 h-full'
      }
    >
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
            onClick={() => setShowHeatmap(prev => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
              showHeatmap
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-500'
                : `${subSurface} ${isDark ? 'text-slate-200 hover:border-slate-700' : 'text-slate-700 hover:border-slate-300'}`
            }`}
            title="Tampilkan kepadatan penempatan (Heatmap)"
          >
            <Flame className="w-3 h-3" />
            <span>Heatmap</span>
          </button>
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
          <button
            type="button"
            onClick={toggleFullscreen}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${subSurface} ${
              isDark ? 'text-slate-200 hover:border-slate-700' : 'text-slate-700 hover:border-slate-300'
            }`}
            title={isFullscreen ? 'Keluar dari layar penuh' : 'Tampilkan peta layar penuh'}
          >
            {isFullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            <span>{isFullscreen ? 'Tutup Layar Penuh' : 'Layar Penuh'}</span>
          </button>
        </div>
      </div>

      {/* MapLibre GL 3D Canvas */}
      <div className={`relative rounded-xl border overflow-hidden z-0 ${subSurface} ${isFullscreen ? 'flex-1 min-h-0' : ''}`}>
        <div
          ref={mapContainerRef}
          className={`w-full ${isFullscreen ? 'h-full' : compact ? 'h-60 sm:h-64' : 'h-64 sm:h-72'}`}
        />

        <div className="absolute bottom-2.5 left-2.5 z-10 rounded-lg bg-slate-950/85 backdrop-blur-md text-slate-100 px-2.5 py-1 text-[11px] border border-white/10 pointer-events-none">
          {isDetailZoom
            ? hidePointPopups
              ? 'Mode Detail: Sebaran titik lokasi mitra DUDI'
              : 'Mode Detail: Klik titik biru untuk melihat nama industri & jarak'
            : 'Mode Wilayah: Klik cluster wilayah atau zoom masuk untuk melihat sebaran titik'}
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
