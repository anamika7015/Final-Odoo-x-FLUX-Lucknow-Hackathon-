import { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { AlertTriangle, Wifi, WifiOff } from 'lucide-react';
import { connectSocket } from '@/services/socket';
import { useSelector } from 'react-redux';
import { formatDateTime } from '@/lib/utils';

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
  }, [center, map]);
  return null;
}

export function LiveTrackingMap({ bookingId, initialLocation, destinationCoords }) {
  const { accessToken } = useSelector((state) => state.auth);
  const [livePos, setLivePos] = useState(
    initialLocation?.lat && initialLocation?.lng ? initialLocation : null
  );
  const [connected, setConnected] = useState(false);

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

  const center = livePos
    ? [livePos.lat, livePos.lng]
    : destinationCoords
      ? [destinationCoords[1], destinationCoords[0]]
      : [22.7196, 75.8577]; // Indore default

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

      <div className="h-[380px] w-full overflow-hidden rounded-xl border border-[#E3E9E1]">
        <MapContainer center={center} zoom={12} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Recenter center={center} />
          {livePos && (
            <Marker position={[livePos.lat, livePos.lng]}>
              <Popup>
                <strong>Equipment Live Position</strong>
                <br />
                Updated: {formatDateTime(livePos.recordedAt)}
              </Popup>
            </Marker>
          )}
          {destinationCoords && (
            <Marker position={[destinationCoords[1], destinationCoords[0]]}>
              <Popup>
                <strong>Destination Field</strong>
              </Popup>
            </Marker>
          )}
        </MapContainer>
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
