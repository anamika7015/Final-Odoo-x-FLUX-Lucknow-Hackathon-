import { useEffect, useState } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { AlertTriangle, MapPin, Wifi, WifiOff } from 'lucide-react';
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
  const { data: history = [], isError: historyError } = useQuery({
    queryKey: ['tracking-history', bookingId],
    queryFn: async () => (await api.get(`/tracking/${bookingId}/history`)).data.data,
    enabled: Boolean(bookingId),
    staleTime: 30_000,
  });

  useEffect(() => {
    setLivePos(isValidPosition(initialLocation) ? initialLocation : null);
    setConnected(false);
  }, [bookingId, initialLocation?.lat, initialLocation?.lng, initialLocation?.recordedAt]);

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

    if (socket.connected) onConnect();
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('tracking:location:broadcast', onBroadcast);

    return () => {
      socket.emit('tracking:leave', { bookingId });
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('tracking:location:broadcast', onBroadcast);
    };
  }, [bookingId, accessToken]);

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

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          {connected ? (
            <span className="badge bg-[#EAF5E8] text-[#287A3D]">
              <Wifi className="h-3 w-3" /> Socket Connected
            </span>
          ) : (
            <span className="badge bg-amber-50 text-[#9A6B00]">
              <WifiOff className="h-3 w-3" /> Waiting for Live Signal
            </span>
          )}
          {livePos?.recordedAt && (
            <span className="text-[#647067]">Last update: {formatDateTime(livePos.recordedAt)}</span>
          )}
        </div>
        {livePos?.accuracy ? (
          <span className="text-[#647067]">GPS accuracy: ±{Math.round(livePos.accuracy)}m</span>
        ) : null}
      </div>

      {center ? (
        <div className="h-[380px] w-full overflow-hidden rounded-xl border border-[#E3E9E1]">
          <MapContainer center={center} zoom={12} className="h-full w-full">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Recenter center={center} />
            <ResizeMap />
            {routePoints.length > 1 && <Polyline positions={routePoints} pathOptions={{ color: '#287A3D', weight: 4 }} />}
            {livePoint && (
              <Marker position={livePoint}>
                <Popup>
                  <strong>Equipment Live Position</strong>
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
        {historyError && <p className="text-xs text-red-700">Could not load past GPS points. Live updates will continue when connected.</p>}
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
