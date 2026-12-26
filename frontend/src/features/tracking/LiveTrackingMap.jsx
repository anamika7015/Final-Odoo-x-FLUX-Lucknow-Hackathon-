import { useCallback, useEffect, useRef, useState } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { AlertTriangle, LocateFixed, MapPin, Minus, Plus, Wifi, WifiOff } from 'lucide-react';
import { connectSocket } from '@/services/socket';
import { useSelector } from 'react-redux';
import { formatDateTime } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';

// Fix default marker icons under Vite bundling
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

function Recenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView(center, map.getZoom(), { animate: true });
  }, [center?.[0], center?.[1], map]);
  return null;
}

function ResizeMap() {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    const resizeMap = () => map.invalidateSize({ pan: false });
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', resizeMap);
      resizeMap();
      return () => window.removeEventListener('resize', resizeMap);
    }
    const observer = new ResizeObserver(resizeMap);
    observer.observe(container);
    resizeMap();
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function MapApi({ onMap }) {
  const map = useMap();
  useEffect(() => onMap(map), [map, onMap]);
  return null;
}

function FitInitialBounds({ points }) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (!fitted.current && points.length > 1) {
      map.fitBounds(points, { padding: [36, 36], maxZoom: 14 });
      fitted.current = true;
    }
  }, [map, points]);
  return null;
}

const isValidPosition = (position) => (
  position
  && Number.isFinite(Number(position.lat))
  && Number.isFinite(Number(position.lng))
);

const geoJsonToLatLng = (coordinates) => (
  Array.isArray(coordinates)
  && coordinates.length === 2
  && coordinates.every((coordinate) => Number.isFinite(Number(coordinate)))
    ? [Number(coordinates[1]), Number(coordinates[0])]
    : null
);

function AddressLabel({ title, address }) {
  const text = address && [address.village, address.district, address.state, address.pincode].filter(Boolean).join(', ');
  if (!text) return null;
  return <p className="text-sm text-[#647067]"><strong className="text-[#17221A]">{title}:</strong> {text}</p>;
}

export function LiveTrackingMap({
  bookingId,
  initialLocation,
  destinationCoords,
  equipmentCoords,
  destinationAddress,
  equipmentAddress,
}) {
  const { accessToken } = useSelector((state) => state.auth);
  const [livePos, setLivePos] = useState(isValidPosition(initialLocation) ? initialLocation : null);
  const [connected, setConnected] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [serverOffset, setServerOffset] = useState(0);
  const [map, setMap] = useState(null);
  const [trackingActive, setTrackingActive] = useState(false);
  const { data: tracking, isError: trackingError } = useQuery({
    queryKey: ['tracking', bookingId],
    queryFn: async () => (await api.get(`/bookings/${bookingId}/tracking`)).data.data,
    enabled: Boolean(bookingId),
    staleTime: 15_000,
  });
  const { data: history = [], isError: historyError } = useQuery({
    queryKey: ['tracking-history', bookingId],
    queryFn: async () => (await api.get(`/tracking/${bookingId}/history`)).data.data,
    enabled: Boolean(bookingId),
    staleTime: 30_000,
  });

  useEffect(() => {
    const fetched = tracking?.latestLocation;
    const next = isValidPosition(fetched) ? fetched : initialLocation;
    setLivePos(isValidPosition(next) ? next : null);
    setTrackingActive(Boolean(tracking?.trackingActive));
  }, [
    bookingId,
    initialLocation?.lat,
    initialLocation?.lng,
    initialLocation?.recordedAt,
    tracking?.latestLocation?.lat,
    tracking?.latestLocation?.lng,
    tracking?.latestLocation?.recordedAt,
    tracking?.trackingActive,
  ]);

  useEffect(() => {
    if (!bookingId || !accessToken) return;
    const socket = connectSocket(accessToken);
    if (!socket) return;

    const onConnect = () => {
      setConnected(true);
      socket.emit('tracking:join', { bookingId });
    };
    const onDisconnect = () => setConnected(false);
    const onBroadcast = (payload) => {
      if (payload.bookingId === bookingId) {
        setLivePos({
          lat: payload.lat,
          lng: payload.lng,
          accuracy: payload.accuracy,
          recordedAt: payload.recordedAt,
        });
      }
    };
    const onJoined = (payload) => {
      if (payload.bookingId === bookingId && isValidPosition(payload.latestLocation)) {
        setLivePos(payload.latestLocation);
      }
      if (payload.bookingId === bookingId) setTrackingActive(Boolean(payload.trackingActive));
    };
    const onStopped = (payload) => {
      if (payload.bookingId === bookingId) {
        setTrackingActive(false);
      }
    };
    const onTrackingStatus = (payload) => {
      if (payload.bookingId === bookingId) setTrackingActive(Boolean(payload.trackingActive));
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('tracking:location:broadcast', onBroadcast);
    socket.on('tracking:joined', onJoined);
    socket.on('tracking:stopped', onStopped);
    socket.on('tracking:status', onTrackingStatus);
    if (socket.connected) onConnect();

    return () => {
      socket.emit('tracking:leave', { bookingId });
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('tracking:location:broadcast', onBroadcast);
      socket.off('tracking:joined', onJoined);
      socket.off('tracking:stopped', onStopped);
      socket.off('tracking:status', onTrackingStatus);
    };
  }, [bookingId, accessToken]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (tracking?.serverNow) {
      setServerOffset(new Date(tracking.serverNow).getTime() - Date.now());
    }
  }, [tracking?.serverNow]);

  const historyPoints = [...history]
    .sort((a, b) => new Date(a.recordedAt) - new Date(b.recordedAt))
    .map((point) => geoJsonToLatLng(point.location?.coordinates))
    .filter(Boolean);
  const livePoint = isValidPosition(livePos) ? [Number(livePos.lat), Number(livePos.lng)] : null;
  const routePoints = historyPoints.slice();
  if (livePoint && (
    !routePoints.length
    || routePoints[routePoints.length - 1][0] !== livePoint[0]
    || routePoints[routePoints.length - 1][1] !== livePoint[1]
  )) routePoints.push(livePoint);
  const destinationPoint = geoJsonToLatLng(destinationCoords);
  const equipmentPoint = geoJsonToLatLng(equipmentCoords);
  const center = livePoint || routePoints.at(-1) || destinationPoint || equipmentPoint;
  const boundsPoints = [livePoint, destinationPoint, equipmentPoint].filter(Boolean);
  const locationOnline = Boolean(
    livePos?.recordedAt
    && now + serverOffset - new Date(livePos.recordedAt).getTime() <= 60_000
    && now + serverOffset >= new Date(livePos.recordedAt).getTime()
  );
  const handleMapReady = useCallback((instance) => setMap(instance), []);

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className={`badge ${trackingActive ? 'bg-[#EAF5E8] text-[#287A3D]' : 'bg-[#F3F4F2] text-[#647067]'}`}>
            {trackingActive ? 'Booking tracking enabled' : 'Booking tracking stopped'}
          </span>
          <span className={`badge ${locationOnline ? 'bg-[#EAF5E8] text-[#287A3D]' : 'bg-amber-50 text-[#9A6B00]'}`}>
            {locationOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {locationOnline ? 'GPS location fresh' : 'GPS signal offline or stale'}
          </span>
          <span className={`badge ${connected ? 'bg-[#EAF5E8] text-[#287A3D]' : 'bg-[#F3F4F2] text-[#647067]'}`}>
            {connected ? 'Socket connected' : 'Socket disconnected'}
          </span>
          {livePos?.recordedAt && (
            <span className="text-[#647067]">Last update: {formatDateTime(livePos.recordedAt)}</span>
          )}
        </div>
        {livePos?.accuracy ? (
          <span className="text-[#647067]">GPS accuracy: ±{Math.round(livePos.accuracy)}m</span>
        ) : null}
      </div>

      {center ? (
        <div className="relative h-[380px] w-full overflow-hidden rounded-xl border border-[#E3E9E1]">
          <MapContainer center={center} zoom={12} className="h-full w-full">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Recenter center={center} />
            <ResizeMap />
            <MapApi onMap={handleMapReady} />
            <FitInitialBounds points={boundsPoints} />
            {routePoints.length > 1 && <Polyline positions={routePoints} pathOptions={{ color: '#287A3D', weight: 4 }} />}
            {livePoint && destinationPoint && (
              <Polyline positions={[livePoint, destinationPoint]} pathOptions={{ color: '#5372A3', weight: 2, dashArray: '6 8' }} />
            )}
            {livePoint && (
              <Marker position={livePoint}>
                <Popup>
                  <strong>Operator / Owner GPS Position</strong>
                  {livePos.recordedAt && <><br />Updated: {formatDateTime(livePos.recordedAt)}</>}
                </Popup>
              </Marker>
            )}
            {destinationPoint && (
              <Marker position={destinationPoint}>
                <Popup><strong>Delivery / Farm Location</strong></Popup>
              </Marker>
            )}
            {equipmentPoint && (
              <Marker position={equipmentPoint}>
                <Popup><strong>Equipment Owner Location</strong></Popup>
              </Marker>
            )}
          </MapContainer>
          <div className="absolute right-3 top-3 z-[1000] flex flex-col gap-1">
            <button
              type="button"
              onClick={() => boundsPoints.length > 1
                ? map?.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 14 })
                : map?.setView(center, Math.max(map.getZoom(), 14))}
              aria-label="Recenter map"
              className="rounded-md border border-[#D8E0D5] bg-white p-2 text-[#17221A] shadow"
            >
              <LocateFixed className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => map?.zoomIn()} aria-label="Zoom in" className="rounded-md border border-[#D8E0D5] bg-white p-2 text-[#17221A] shadow">
              <Plus className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => map?.zoomOut()} aria-label="Zoom out" className="rounded-md border border-[#D8E0D5] bg-white p-2 text-[#17221A] shadow">
              <Minus className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#C7D3C5] bg-[#F8FAF7] p-6 text-center">
          <MapPin className="h-6 w-6 text-[#758074]" />
          <p className="font-medium text-[#17221A]">No verified GPS coordinates are available yet.</p>
          <p className="text-sm text-[#647067]">The map will appear after the operator shares a real GPS position.</p>
        </div>
      )}

      <div className="space-y-1">
        <AddressLabel title="Equipment location" address={equipmentAddress} />
        <AddressLabel title="Delivery location" address={destinationAddress} />
        {trackingError && <p className="text-xs text-red-700">Could not refresh the latest booking location.</p>}
        {historyError && <p className="text-xs text-red-700">Could not load past GPS points. Live updates will continue when connected.</p>}
        {routePoints.length > 1 && <p className="text-xs text-[#647067]">Green line: recorded GPS trail. Dashed line: straight-line guide to destination, not road directions.</p>}
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-[#E5A11B]/30 bg-amber-50/70 p-3 text-xs text-[#78530A]">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#E5A11B]" />
        <p>
          <strong>Foreground GPS notice:</strong> Operator tracking uses the browser Geolocation API and pauses if the browser is closed, phone sleeps, or internet drops. ETA is not estimated from straight-line distance.
        </p>
      </div>
    </div>
  );
}
