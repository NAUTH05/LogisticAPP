// src/pages/DriverRoutePage.jsx — Driver route visualization with OSRM real routing
import { ChevronDown, ChevronUp, Navigation, Package, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getDriverRouteAPI } from '../services/api';
import './DriverRoutePage.css';

const STOP_COLORS = {
  pickup: '#10B981',    // Green
  handover: '#F59E0B',  // Yellow
  delivery: '#EF4444',  // Red
};

const STOP_ICONS = { pickup: '🟢', handover: '🟡', delivery: '🔴' };
const STOP_LABELS = { pickup: 'Lấy hàng', handover: 'Trung chuyển', delivery: 'Giao hàng' };

export default function DriverRoutePage() {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const routeLayerRef = useRef(null);
  const { currentUser } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);

  // Fetch driver orders
  const fetchRoute = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDriverRouteAPI();
      setOrders(res.data || []);
    } catch { setOrders([]); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchRoute(); }, [fetchRoute]);

  // Derive stops + missing coords from orders — pure computation, no setState
  const { stops, missingCoordOrders } = useMemo(() => {
    const stops = [];
    const seen = new Set();
    const missingCoordOrders = [];
    orders.forEach(o => {
      const timeline = o.timeline || [];
      const hasLegs = timeline.some(t => t.type === 'pickup' || t.type === 'handover' || t.type === 'delivery');

      if (hasLegs) {
        timeline.forEach(t => {
          if (['pickup', 'handover', 'delivery'].includes(t.type) && t.lat && t.lng) {
            const key = `${t.lat},${t.lng}`;
            if (!seen.has(key)) {
              seen.add(key);
              stops.push({ type: t.type, lat: t.lat, lng: t.lng, name: t.name || t.note || '', orderId: o.id, orderCode: o.code });
            }
          }
        });
      } else {
        if (o.fromLat && o.fromLng && !isNaN(o.fromLat) && !isNaN(o.fromLng)) {
          const keyF = `${o.fromLat},${o.fromLng}`;
          if (!seen.has(keyF)) {
            seen.add(keyF);
            stops.push({ type: 'pickup', lat: o.fromLat, lng: o.fromLng, name: o.fromWarehouseName, orderId: o.id, orderCode: o.code });
          }
        } else {
          console.warn(`[DriverRoute] Missing FROM coordinates for order ${o.code} (warehouse: ${o.fromWarehouseName})`);
          missingCoordOrders.push({ code: o.code, side: 'from', name: o.fromWarehouseName });
        }
        if (o.toLat && o.toLng && !isNaN(o.toLat) && !isNaN(o.toLng)) {
          const keyT = `${o.toLat},${o.toLng}`;
          if (!seen.has(keyT)) {
            seen.add(keyT);
            stops.push({ type: 'delivery', lat: o.toLat, lng: o.toLng, name: o.toWarehouseName, orderId: o.id, orderCode: o.code });
          }
        } else {
          console.warn(`[DriverRoute] Missing TO coordinates for order ${o.code} (warehouse: ${o.toWarehouseName})`);
          missingCoordOrders.push({ code: o.code, side: 'to', name: o.toWarehouseName });
        }
      }
    });
    return { stops, missingCoordOrders };
  }, [orders]);

  // Initialize Leaflet map
  useEffect(() => {
    if (mapRef.current) return;
    let destroyed = false;

    const initMap = async () => {
      if (destroyed || mapRef.current) return;
      const L = (await import('leaflet')).default;
      await import('leaflet/dist/leaflet.css');
      if (destroyed || mapRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: [10.8231, 106.6297],
        zoom: 11,
        zoomControl: false,
      });

      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap © CARTO',
        maxZoom: 19,
      }).addTo(map);

      L.control.zoom({ position: 'bottomright' }).addTo(map);
      mapRef.current = { map, L };
    };

    initMap();
    return () => { destroyed = true; };
  }, []);

  // Render stops + OSRM route on map
  useEffect(() => {
    if (!mapRef.current || stops.length === 0) return;
    const { map, L } = mapRef.current;
    if (stops.length === 0) return;

    // Clear previous
    if (routeLayerRef.current) {
      routeLayerRef.current.forEach(layer => map.removeLayer(layer));
    }
    const layers = [];

    // Add markers
    stops.forEach((stop, i) => {
      const color = STOP_COLORS[stop.type] || '#38BDF8';
      const icon = L.divIcon({
        className: 'driver-route-marker',
        html: `<div style="background:${color};width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#fff;border:2px solid rgba(255,255,255,0.3);box-shadow:0 2px 8px ${color}66;">${i + 1}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      const marker = L.marker([stop.lat, stop.lng], { icon }).addTo(map);
      marker.bindPopup(`<b>${STOP_LABELS[stop.type]}</b><br/>${stop.name}<br/><small>${stop.orderCode}</small>`);
      layers.push(marker);
    });

    // Fit bounds
    const bounds = L.latLngBounds(stops.map(s => [s.lat, s.lng]));
    map.fitBounds(bounds, { padding: [60, 60] });

    // OSRM routing (real road route)
    if (stops.length >= 2) {
      const coords = stops.map(s => `${s.lng},${s.lat}`).join(';');
      fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`)
        .then(r => r.json())
        .then(data => {
          if (data.code === 'Ok' && data.routes?.[0]) {
            const route = data.routes[0];
            const geojson = route.geometry;
            const routeLine = L.geoJSON(geojson, {
              style: {
                color: '#38BDF8',
                weight: 4,
                opacity: 0.8,
                dashArray: null,
              },
            }).addTo(map);
            layers.push(routeLine);

            // Route info
            setRouteInfo({
              distance: (route.distance / 1000).toFixed(1),
              duration: Math.round(route.duration / 60),
            });
          }
        })
        .catch(() => {
          // Fallback: simple polyline if OSRM fails
          const polyline = L.polyline(stops.map(s => [s.lat, s.lng]), {
            color: '#38BDF8', weight: 3, opacity: 0.6, dashArray: '8,8',
          }).addTo(map);
          layers.push(polyline);
        });
    }

    routeLayerRef.current = layers;
  }, [stops]);

  return (
    <div className="driver-route-page">
      {/* Sidebar */}
      <div className="driver-route-sidebar">
        <div className="driver-route-header">
          <div className="driver-route-title">
            <Navigation size={18} color="var(--accent-primary)" />
            <span>Tuyến đường giao hàng</span>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={fetchRoute} title="Làm mới">
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
          </button>
        </div>

        {/* Route summary */}
        {routeInfo && (
          <div className="driver-route-summary">
            <div className="route-stat">
              <span className="route-stat-value">{routeInfo.distance}</span>
              <span className="route-stat-label">km</span>
            </div>
            <div className="route-stat">
              <span className="route-stat-value">{routeInfo.duration}</span>
              <span className="route-stat-label">phút</span>
            </div>
            <div className="route-stat">
              <span className="route-stat-value">{stops.length}</span>
              <span className="route-stat-label">điểm dừng</span>
            </div>
          </div>
        )}

        {/* Missing coordinates warning */}
        {missingCoordOrders.length > 0 && (
          <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: 'var(--radius-sm)', padding: '8px 12px', margin: '8px 0', fontSize: '0.78rem', color: 'var(--warning)' }}>
            ⚠️ Một số điểm không có tọa độ, route có thể không chính xác:{' '}
            {missingCoordOrders.map(m => m.code).join(', ')}
          </div>
        )}

        {/* Stops timeline */}
        <div className="driver-route-stops">
          {stops.map((stop, i) => (
            <div key={i} className="route-stop">
              <div className="route-stop-dot" style={{ background: STOP_COLORS[stop.type] }} />
              {i < stops.length - 1 && <div className="route-stop-line" />}
              <div className="route-stop-info">
                <div className="route-stop-type">{STOP_ICONS[stop.type]} {STOP_LABELS[stop.type]}</div>
                <div className="route-stop-name">{stop.name}</div>
                <div className="route-stop-code">{stop.orderCode}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Orders list */}
        <div className="driver-route-orders-title">
          <Package size={14} /> Đơn hàng ({orders.length})
        </div>
        {loading && <div className="driver-route-loading">Đang tải...</div>}
        {!loading && orders.length === 0 && (
          <div className="driver-route-empty">
            <Navigation size={32} color="var(--text-muted)" />
            <div>Chưa có đơn hàng nào được gán</div>
          </div>
        )}
        {orders.map(o => (
          <div key={o.id} className={`driver-order-card ${expandedOrder === o.id ? 'expanded' : ''}`}
            onClick={() => setExpandedOrder(expandedOrder === o.id ? null : o.id)}>
            <div className="driver-order-header">
              <div>
                <div className="driver-order-code">{o.code}</div>
                <div className="driver-order-cargo">{o.cargoName}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className={`badge badge-${o.status === 'in_transit' ? 'warning' : 'accent'}`}>
                  {o.status === 'in_transit' ? 'Đang chở' : 'Đã ghép'}
                </span>
                {expandedOrder === o.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </div>
            </div>
            {expandedOrder === o.id && (
              <div className="driver-order-details">
                <div>📍 {o.fromWarehouseName} → {o.toWarehouseName}</div>
                <div>🏋️ {o.cargoWeight}T · 📦 {o.cargoVolume}m³</div>
                {o.transportBatchId && <div>🔗 Batch: {o.transportBatchId.slice(0, 8)}...</div>}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Map */}
      <div className="driver-route-map" ref={mapContainerRef} />
    </div>
  );
}
