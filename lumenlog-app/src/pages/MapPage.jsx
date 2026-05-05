// src/pages/MapPage.jsx
import { ExternalLink, Layers, List, MapPin, Phone, Search, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getFillPercent, getWarehouseStatus } from '../utils/helpers';
import useAppStore from '../store/useAppStore';
import './MapPage.css';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
const USE_MAPBOX = MAPBOX_TOKEN && MAPBOX_TOKEN !== 'YOUR_MAPBOX_TOKEN';

const FILTER_OPTIONS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'available', label: 'Còn trống', color: '#10B981' },
  { key: 'almost', label: 'Gần hết', color: '#F59E0B' },
  { key: 'full', label: 'Hết chỗ', color: '#EF4444' },
];

const STATUS_COLOR = {
  available: '#10B981',
  almost: '#F59E0B',
  full: '#EF4444',
};

export default function MapPage() {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const dockMarkersRef = useRef([]);
  const navigate = useNavigate();

  const { warehouses, docks, warehouseFilter, setWarehouseFilter, warehouseSearch, setWarehouseSearch, mapSelectedWarehouse, setMapSelectedWarehouse } = useAppStore();
  const [showList, setShowList] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [areaSearch, setAreaSearch] = useState('');

  const getFilteredWarehouses = useCallback(() => {
    let result = warehouses;
    // Filter by text search (name/district/province)
    if (warehouseSearch) {
      const q = warehouseSearch.toLowerCase();
      result = result.filter(w =>
        w.name.toLowerCase().includes(q) ||
        w.district.toLowerCase().includes(q) ||
        w.province.toLowerCase().includes(q) ||
        w.fullAddress?.toLowerCase().includes(q)
      );
    }
    // Filter by area (address-level search)
    if (areaSearch) {
      const q = areaSearch.toLowerCase();
      result = result.filter(w =>
        w.district?.toLowerCase().includes(q) ||
        w.province?.toLowerCase().includes(q) ||
        w.fullAddress?.toLowerCase().includes(q) ||
        w.address?.toLowerCase().includes(q)
      );
    }
    if (warehouseFilter !== 'all') {
      result = result.filter(w => {
        const pct = (w.usedCapacity / w.totalCapacity) * 100;
        if (warehouseFilter === 'available') return pct < 80;
        if (warehouseFilter === 'almost') return pct >= 80 && pct < 100;
        if (warehouseFilter === 'full') return pct >= 100;
        return true;
      });
    }
    return result;
  }, [warehouses, warehouseFilter, warehouseSearch, areaSearch]);

  // Initialize Leaflet map (fallback - always works)
  useEffect(() => {
    // Guard against double init (React Strict Mode)
    if (mapRef.current) return;
    let destroyed = false;

    const initLeaflet = async () => {
      if (destroyed || mapRef.current) return;
      const L = (await import('leaflet')).default;
      await import('leaflet/dist/leaflet.css');
      if (destroyed || mapRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: [10.8231, 106.6297],
        zoom: 10,
        zoomControl: false,
      });

      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '\u00a9 OpenStreetMap \u00a9 CARTO',
        maxZoom: 19,
      }).addTo(map);

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      mapRef.current = { map, L, type: 'leaflet' };
      setMapLoaded(true);
    };

    initLeaflet();

    return () => {
      destroyed = true;
      if (mapRef.current?.map) {
        mapRef.current.map.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Add warehouse markers
  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;
    const { map, L } = mapRef.current;

    // Clear old markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const filtered = getFilteredWarehouses();

    filtered.forEach(wh => {
      const status = getWarehouseStatus(wh);
      const pct = getFillPercent(wh);
      const color = STATUS_COLOR[status.key];
      // Marker size in pixels — MUST match iconSize exactly
      const S = 44;

      const icon = L.divIcon({
        // Empty className prevents Leaflet's default marker shadow/icon
        className: '',
        html: `<div style="
          width:${S}px;height:${S}px;
          border-radius:50%;
          background:${color}22;
          border:3px solid ${color};
          display:flex;align-items:center;justify-content:center;
          font-size:12px;font-weight:700;color:${color};
          font-family:'Inter',sans-serif;
          box-shadow:0 2px 8px rgba(0,0,0,0.4);
          cursor:pointer;
          transition:transform .15s ease;
        ">${pct}%</div>`,
        iconSize: [S, S],
        iconAnchor: [S / 2, S / 2],
        popupAnchor: [0, -(S / 2 + 6)],
      });

      const marker = L.marker([wh.lat, wh.lng], { icon })
        .addTo(map)
        .bindPopup(`
          <div class="map-popup">
            <div class="popup-header">
              <span class="popup-status-dot" style="background:${color}"></span>
              <strong>${wh.name}</strong>
            </div>
            <div class="popup-detail">📍 ${wh.district}, ${wh.province}</div>
            <div class="popup-detail">📦 ${wh.typeLabel}</div>
            <div class="popup-capacity">
              <span>Lấp đầy: <strong style="color:${color}">${pct}%</strong></span>
              <span>${wh.totalCapacity - wh.usedCapacity} ${wh.capacityUnit} trống</span>
            </div>
            <button class="popup-link" data-whid="${wh.id}">Xem chi tiết →</button>
          </div>
        `, { className: 'custom-popup', maxWidth: 260 });

      marker.on('popupopen', () => {
        const btn = document.querySelector(`[data-whid="${wh.id}"]`);
        if (btn) btn.onclick = () => navigate(`/warehouses/${wh.id}`);
      });

      marker.on('click', () => setMapSelectedWarehouse(wh));
      markersRef.current.push(marker);
    });
  }, [mapLoaded, warehouses, warehouseFilter, warehouseSearch, areaSearch]);

  // Add dock markers
  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;
    const { map, L } = mapRef.current;

    dockMarkersRef.current.forEach(m => m.remove());
    dockMarkersRef.current = [];

    docks.forEach(dock => {
      const DS = 34;
      const icon = L.divIcon({
        className: '',
        html: `<div style="
          width:${DS}px;height:${DS}px;
          border-radius:50%;
          background:rgba(56,189,248,0.15);
          border:2.5px solid #38BDF8;
          display:flex;align-items:center;justify-content:center;
          font-size:14px;
          box-shadow:0 2px 6px rgba(0,0,0,0.35);
          cursor:pointer;
        ">⚓</div>`,
        iconSize: [DS, DS],
        iconAnchor: [DS / 2, DS / 2],
        popupAnchor: [0, -(DS / 2 + 4)],
      });

      const marker = L.marker([dock.lat, dock.lng], { icon })
        .addTo(map)
        .bindPopup(`
          <div class="map-popup">
            <div class="popup-header">
              <span>⚓</span>
              <strong>${dock.name}</strong>
            </div>
            <div class="popup-detail">📍 ${dock.address}</div>
            <div class="popup-detail">🏷️ ${dock.typeLabel}</div>
            <div class="popup-detail text-muted">${dock.description}</div>
          </div>
        `, { className: 'custom-popup', maxWidth: 240 });

      dockMarkersRef.current.push(marker);
    });
  }, [mapLoaded, docks]);

  const flyTo = (lat, lng) => {
    if (mapRef.current?.map) {
      mapRef.current.map.flyTo([lat, lng], 14, { duration: 1.5 });
    }
  };

  const filtered = getFilteredWarehouses();

  return (
    <div className="map-page">
      {/* Toolbar */}
      <div className="map-toolbar">
        <div className="map-search">
          <Search size={15} />
          <input
            className="map-search-input"
            placeholder="Tìm kho theo tên, quận, tỉnh..."
            value={warehouseSearch}
            onChange={e => setWarehouseSearch(e.target.value)}
            id="map-search-input"
          />
          {warehouseSearch && (
            <button className="map-search-clear" onClick={() => setWarehouseSearch('')}>
              <X size={13} />
            </button>
          )}
        </div>

        {/* Area search */}
        <div className="map-search" style={{ maxWidth: 220 }}>
          <MapPin size={15} />
          <input
            className="map-search-input"
            placeholder="Lọc theo khu vực (VD: Biên Hòa)..."
            value={areaSearch}
            onChange={e => {
              setAreaSearch(e.target.value);
              // Auto fly to area if match found
              if (e.target.value.length > 2) {
                const q = e.target.value.toLowerCase();
                const match = warehouses.find(w =>
                  w.district?.toLowerCase().includes(q) ||
                  w.province?.toLowerCase().includes(q)
                );
                if (match && mapRef.current?.map) {
                  mapRef.current.map.flyTo([match.lat, match.lng], 12, { duration: 1.2 });
                }
              }
            }}
            id="map-area-search"
          />
          {areaSearch && (
            <button className="map-search-clear" onClick={() => setAreaSearch('')}>
              <X size={13} />
            </button>
          )}
        </div>

        <div className="map-filters">
          {FILTER_OPTIONS.map(opt => (
            <button
              key={opt.key}
              className={`filter-btn ${warehouseFilter === opt.key ? 'active' : ''}`}
              onClick={() => setWarehouseFilter(opt.key)}
              id={`filter-${opt.key}`}
              style={opt.color ? { '--filter-color': opt.color } : {}}
            >
              {opt.color && <span className="dot" style={{ background: opt.color }} />}
              {opt.label}
              {opt.key !== 'all' && (
                <span className="filter-count">
                  ({warehouses.filter(w => {
                    const pct = (w.usedCapacity / w.totalCapacity) * 100;
                    if (opt.key === 'available') return pct < 80;
                    if (opt.key === 'almost') return pct >= 80 && pct < 100;
                    if (opt.key === 'full') return pct >= 100;
                    return true;
                  }).length})
                </span>
              )}
              {opt.key === 'all' && <span className="filter-count">({warehouses.length})</span>}
            </button>
          ))}
        </div>

        <button
          className={`map-list-toggle btn btn-secondary btn-sm ${showList ? 'active' : ''}`}
          onClick={() => setShowList(v => !v)}
          id="toggle-warehouse-list"
        >
          <List size={15} />
          Danh sách
        </button>
      </div>

      <div className="map-content">
        {/* Map Container */}
        <div className="map-container" ref={mapContainerRef}>
          {!mapLoaded && (
            <div className="map-loading">
              <div className="loading-spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
              <span>Đang tải bản đồ...</span>
            </div>
          )}
        </div>

        {/* Warehouse List Panel */}
        {showList && (
          <div className="map-list-panel animate-slide-up">
            <div className="map-list-header">
              <span className="map-list-title">Danh sách Kho ({filtered.length})</span>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowList(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="map-list-body">
              {filtered.map(wh => {
                const status = getWarehouseStatus(wh);
                const pct = getFillPercent(wh);
                return (
                  <div
                    key={wh.id}
                    className={`map-list-item ${mapSelectedWarehouse?.id === wh.id ? 'selected' : ''}`}
                    onClick={() => { flyTo(wh.lat, wh.lng); setMapSelectedWarehouse(wh); }}
                  >
                    <div className="list-item-header">
                      <span className={`badge badge-${status.color} badge-sm`}>
                        <span className="badge-dot" />
                        {status.label}
                      </span>
                      <span className="list-item-pct" style={{ color: STATUS_COLOR[status.key] }}>
                        {pct}%
                      </span>
                    </div>
                    <div className="list-item-name">{wh.name}</div>
                    <div className="list-item-addr">
                      <MapPin size={11} />
                      {wh.district}, {wh.province}
                    </div>
                    <div className="progress-bar" style={{ marginTop: 6 }}>
                      <div
                        className={`progress-fill ${status.key === 'full' ? 'danger' : status.key === 'almost' ? 'warning' : 'success'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              {filtered.length === 0 && (
                <div className="map-list-empty">Không tìm thấy kho phù hợp</div>
              )}
            </div>
          </div>
        )}

        {/* Selected Warehouse Detail Panel */}
        {mapSelectedWarehouse && (
          <div className="map-detail-panel animate-slide-up">
            <button
              className="btn btn-ghost btn-icon map-detail-close"
              onClick={() => setMapSelectedWarehouse(null)}
            >
              <X size={16} />
            </button>
            <WarehouseDetailCard warehouse={mapSelectedWarehouse} />
          </div>
        )}

        {/* Legend */}
        <div className="map-legend">
          <div className="legend-title"><Layers size={12} /> Chú giải</div>
          {[
            { label: 'Hết chỗ', color: '#EF4444', count: warehouses.filter(w => getFillPercent(w) >= 100).length },
            { label: 'Gần hết', color: '#F59E0B', count: warehouses.filter(w => { const p = getFillPercent(w); return p >= 80 && p < 100; }).length },
            { label: 'Còn trống', color: '#10B981', count: warehouses.filter(w => getFillPercent(w) < 80).length },
            { label: 'Cảng/Dock', color: '#38BDF8', count: docks.length, isAnchor: true },
          ].map(item => (
            <div key={item.label} className="legend-item">
              <span className="legend-icon">
                {item.isAnchor ? '⚓' : '🏭'}
              </span>
              <span className="legend-dot" style={{ background: item.color }} />
              <span className="legend-label">{item.label}</span>
              <span className="legend-count">{item.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function WarehouseDetailCard({ warehouse: wh }) {
  const navigate = useNavigate();
  const status = getWarehouseStatus(wh);
  const pct = getFillPercent(wh);

  return (
    <div className="wh-detail-card">
      <div className="wh-detail-top">
        <div className="wh-detail-icon" style={{ background: STATUS_COLOR[status.key] + '20', color: STATUS_COLOR[status.key] }}>
          🏭
        </div>
        <div>
          <div className="wh-detail-name">{wh.name}</div>
          <div className="wh-detail-type">{wh.typeLabel}</div>
        </div>
        <span className={`badge badge-${status.color}`}>
          <span className="badge-dot" /> {status.label}
        </span>
      </div>

      <div className="wh-detail-capacity">
        <div className="wh-cap-row">
          <span>Mức lấp đầy</span>
          <span style={{ color: STATUS_COLOR[status.key], fontWeight: 700 }}>{pct}%</span>
        </div>
        <div className="progress-bar">
          <div
            className={`progress-fill ${status.key === 'full' ? 'danger' : status.key === 'almost' ? 'warning' : 'success'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="wh-cap-stats">
          <div className="cap-stat">
            <span style={{ color: STATUS_COLOR[status.key], fontWeight: 700 }}>{wh.usedCapacity.toLocaleString()}</span>
            <span>{wh.capacityUnit} đang dùng</span>
          </div>
          <div className="cap-stat">
            <span style={{ color: 'var(--success)', fontWeight: 700 }}>{(wh.totalCapacity - wh.usedCapacity).toLocaleString()}</span>
            <span>{wh.capacityUnit} trống</span>
          </div>
          <div className="cap-stat">
            <span style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>{wh.totalCapacity.toLocaleString()}</span>
            <span>Tổng sức chứa</span>
          </div>
        </div>
      </div>

      <div className="wh-detail-info">
        <div className="wh-info-row"><MapPin size={13} /> <span>{wh.fullAddress}</span></div>
        <div className="wh-info-row"><Phone size={13} /> <span>{wh.hotline}</span></div>
      </div>

      <button
        onClick={() => navigate(`/warehouses/${wh.id}`)}
        className="btn btn-primary btn-full btn-sm"
        style={{ marginTop: 8, width: '100%' }}
      >
        <ExternalLink size={14} /> Xem chi tiết kho
      </button>
    </div>
  );
}
