import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { useEffect, useMemo, useRef } from 'react';
import type { Urgency } from '../../types/api';

export interface MapMarkerItem {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  urgency: Urgency;
  categoryName?: string;
}

interface LeafletMapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  draggablePin?: boolean;
  onPinMove?: (lat: number, lng: number) => void;
  markers?: MapMarkerItem[];
  onMarkerClick?: (id: string) => void;
  className?: string;
}

const URGENCY_HEX: Record<Urgency, string> = {
  KRITIS: '#DC2626',
  TINGGI: '#EF4444',
  SEDANG: '#F97316',
  RENDAH: '#16A34A',
};

function createPinIcon(color: string) {
  return L.divIcon({
    className: 'laporwarga-pin',
    html: `<span style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;"><span style="display:block;width:18px;height:18px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span></span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function createNeutralClusterIcon(cluster: L.MarkerCluster) {
  const count = cluster.getChildCount();
  return L.divIcon({
    className: 'laporwarga-cluster',
    html: `<span style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#1e293b;color:#ffffff;font-weight:700;font-size:13px;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.35);">${count}</span>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

export function LeafletMap({
  center,
  zoom = 14,
  draggablePin = false,
  onPinMove,
  markers = [],
  onMarkerClick,
  className = 'h-64 w-full rounded-DEFAULT overflow-hidden',
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pinRef = useRef<L.Marker | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const onPinMoveRef = useRef(onPinMove);
  const onMarkerClickRef = useRef(onMarkerClick);
  const lastPanRef = useRef<{ lat: number; lng: number }>({ lat: center.lat, lng: center.lng });

  onPinMoveRef.current = onPinMove;
  onMarkerClickRef.current = onMarkerClick;

  const markersKey = useMemo(
    () => markers.map((m) => `${m.id}:${m.latitude}:${m.longitude}:${m.urgency}`).join('|'),
    [markers],
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([center.lat, center.lng], zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    lastPanRef.current = { lat: center.lat, lng: center.lng };

    return () => {
      map.remove();
      mapRef.current = null;
      pinRef.current = null;
      clusterRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !draggablePin) return;

    if (!pinRef.current) {
      const marker = L.marker([center.lat, center.lng], {
        draggable: true,
        icon: createPinIcon('#0037b0'),
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        lastPanRef.current = { lat: pos.lat, lng: pos.lng };
        onPinMoveRef.current?.(pos.lat, pos.lng);
      });

      const handleMapClick = (e: L.LeafletMouseEvent) => {
        marker.setLatLng(e.latlng);
        lastPanRef.current = { lat: e.latlng.lat, lng: e.latlng.lng };
        onPinMoveRef.current?.(e.latlng.lat, e.latlng.lng);
      };

      map.on('click', handleMapClick);
      pinRef.current = marker;

      return () => {
        map.off('click', handleMapClick);
      };
    }

    pinRef.current.setLatLng([center.lat, center.lng]);
    return undefined;
  }, [center.lat, center.lng, draggablePin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (
      Math.abs(lastPanRef.current.lat - center.lat) < 1e-6 &&
      Math.abs(lastPanRef.current.lng - center.lng) < 1e-6
    ) {
      return;
    }
    lastPanRef.current = { lat: center.lat, lng: center.lng };
    map.panTo([center.lat, center.lng]);
  }, [center.lat, center.lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || draggablePin) return;

    if (clusterRef.current) {
      map.removeLayer(clusterRef.current);
      clusterRef.current = null;
    }

    const cluster = L.markerClusterGroup({
      iconCreateFunction: createNeutralClusterIcon,
    });

    for (const item of markers) {
      const m = L.marker([item.latitude, item.longitude], {
        icon: createPinIcon(URGENCY_HEX[item.urgency]),
      });
      m.bindTooltip(item.title, { direction: 'top' });
      m.on('click', () => onMarkerClickRef.current?.(item.id));
      cluster.addLayer(m);
    }

    cluster.addTo(map);
    clusterRef.current = cluster;
  }, [markersKey, draggablePin]);

  return <div ref={containerRef} className={className} />;
}
