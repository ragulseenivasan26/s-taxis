import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { KOVILPATTI_CENTER } from '../data/kovilpatti';
import { LatLng } from '../types/taxi';

interface LeafletMapProps {
  pickup: LatLng | null;
  destination: LatLng | null;
  routeGeometry?: [number, number][];
  pickMode?: 'pickup' | 'destination' | null;
  onMapPick?: (point: LatLng) => void;
  height?: number | string;
  driverSpot?: LatLng | null;
}

function makePinIcon(color: string, label: string) {
  return L.divIcon({
    className: 'staxi-custom-pin',
    html: `<div style="
      display:flex;align-items:center;justify-content:center;
      width:30px;height:30px;border-radius:999px;
      background:${color};color:#fff;font-weight:800;font-size:12px;
      border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.3);
      font-family:'Plus Jakarta Sans',sans-serif;
    ">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  pickup,
  destination,
  routeGeometry = [],
  pickMode,
  onMapPick,
  height = 460,
  driverSpot,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onMapPickRef = useRef(onMapPick);
  const pickModeRef = useRef(pickMode);

  onMapPickRef.current = onMapPick;
  pickModeRef.current = pickMode;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [KOVILPATTI_CENTER.lat, KOVILPATTI_CENTER.lng],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (pickModeRef.current && onMapPickRef.current) {
        onMapPickRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    });

    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    if (routeGeometry.length > 1) {
      L.polyline(routeGeometry, {
        color: '#E2231A',
        weight: 5,
        opacity: 0.9,
      }).addTo(group);
      routeGeometry.forEach((pt) => boundsPoints.push(pt));
    } else if (pickup && destination) {
      L.polyline(
        [
          [pickup.lat, pickup.lng],
          [destination.lat, destination.lng],
        ],
        {
          color: '#E2231A',
          weight: 4,
          dashArray: '8, 8',
          opacity: 0.85,
        }
      ).addTo(group);
    }

    if (pickup) {
      L.marker([pickup.lat, pickup.lng], {
        icon: makePinIcon('#16A34A', 'P'),
      })
        .bindPopup('<b>Pickup Point</b>')
        .addTo(group);
      boundsPoints.push([pickup.lat, pickup.lng]);
    }

    if (destination) {
      L.marker([destination.lat, destination.lng], {
        icon: makePinIcon('#E2231A', 'D'),
      })
        .bindPopup('<b>Drop Destination</b>')
        .addTo(group);
      boundsPoints.push([destination.lat, destination.lng]);
    }

    if (driverSpot) {
      L.marker([driverSpot.lat, driverSpot.lng], {
        icon: makePinIcon('#111315', '🚕'),
      })
        .bindPopup('<b>S-TAXI Driver</b>')
        .addTo(group);
      boundsPoints.push([driverSpot.lat, driverSpot.lng]);
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [48, 48], maxZoom: 14 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    }
  }, [pickup, destination, routeGeometry, driverSpot]);

  return (
    <div style={{ position: 'relative', width: '100%', height }}>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '18px',
          overflow: 'hidden',
          cursor: pickMode ? 'crosshair' : 'grab',
        }}
      />
      {pickMode && (
        <div
          style={{
            position: 'absolute',
            top: 14,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 450,
            background: '#111315',
            color: '#F5C518',
            padding: '8px 16px',
            borderRadius: 999,
            fontSize: 12.5,
            fontWeight: 700,
            boxShadow: '0 8px 20px rgba(0,0,0,0.28)',
            pointerEvents: 'none',
          }}
        >
          Click anywhere on the map to set {pickMode === 'pickup' ? 'Pickup' : 'Destination'}
        </div>
      )}
    </div>
  );
};
