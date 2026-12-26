import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, Navigation, Wifi, WifiOff } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { toast } from 'sonner';
import { EmptyState, LoadingSkeleton, PageHeader } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatDateTime } from '@/lib/utils';
import { api } from '@/services/api';
import { connectSocket } from '@/services/socket';

const equipmentIcon = L.divIcon({
  className: 'tracking-tractor-marker',
  html: '<div role="img" aria-label="Tracked equipment" style="width:42px;height:42px;border-radius:9999px;background:#287A3D;border:3px solid white;box-shadow:0 2px 8px #0005;display:flex;align-items:center;justify-content:center;font-size:23px">🚜</div>',
  iconSize: [42, 42],
  iconAnchor: [21, 21],
});

function MapResizer() {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    const resize = () => map.invalidateSize({ pan: false });
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', resize);
      resize();
      return () => window.removeEventListener('resize', resize);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function InitialMapBounds({ points }) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (!fitted.current && points.length > 1) {
      map.fitBounds(points, { padding: [40, 40], maxZoom: 13 });
      fitted.current = true;
    }
  }, [map, points]);
  return null;
}

function sessionCoordinates(session) {
  const location = session.latestLocation;
  if (
    !location
    || !Number.isFinite(Number(location.lat))
    || !Number.isFinite(Number(location.lng))
    || Number(location.lat) < -90
    || Number(location.lat) > 90
    || Number(location.lng) < -180
    || Number(location.lng) > 180
  ) return null;
  return [Number(location.lat), Number(location.lng)];
}

export function AdminTrackingPage() {
  const accessToken = useSelector((state) => state.auth.accessToken);
  const [categoryId, setCategoryId] = useState('');
  const [bookingStatus, setBookingStatus] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [liveSessions, setLiveSessions] = useState([]);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-active-tracking', categoryId, bookingStatus],
    queryFn: async () => (await api.get('/tracking/active', {
      params: { categoryId: categoryId || undefined, bookingStatus: bookingStatus || undefined },
    })).data.data,
    refetchInterval: 30_000,
  });
  const sessions = useMemo(() => data?.sessions || [], [data?.sessions]);
  const sessionIds = sessions.map((session) => String(session.bookingId)).sort().join(',');

  useEffect(() => {
    setLiveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    if (!accessToken || !sessionIds) {
      setSocketConnected(false);
      return undefined;
    }
    const socket = connectSocket(accessToken);
    if (!socket) return undefined;
    const ids = sessionIds.split(',');
    const joinRooms = () => {
      setSocketConnected(true);
      ids.forEach((bookingId) => socket.emit('join_tracking', { bookingId }));
    };
    const onDisconnect = () => setSocketConnected(false);
    const onLocation = (payload) => {
      setLiveSessions((current) => current.map((session) => (
        String(session.bookingId) === String(payload.bookingId)
          ? {
            ...session,
            latestLocation: {
              lat: payload.lat,
              lng: payload.lng,
              accuracy: payload.accuracy,
              recordedAt: payload.recordedAt,
            },
            trackingStatus: 'ONLINE',
          }
          : session
      )));
    };
    const onStatus = (payload) => {
      if (!payload.trackingActive) {
        setLiveSessions((current) => current.filter((session) => (
          String(session.bookingId) !== String(payload.bookingId)
        )));
        return;
      }
      setLiveSessions((current) => current.map((session) => (
        String(session.bookingId) === String(payload.bookingId)
          ? { ...session, trackingActive: true }
          : session
      )));
    };
    const onError = (payload) => toast.error(payload?.message || 'Tracking room access failed');
    socket.on('connect', joinRooms);
    socket.on('disconnect', onDisconnect);
    socket.on('location_updated', onLocation);
    socket.on('tracking_status_changed', onStatus);
    socket.on('tracking_error', onError);
    if (socket.connected) joinRooms();
    return () => {
      ids.forEach((bookingId) => socket.emit('leave_tracking', { bookingId }));
      socket.off('connect', joinRooms);
      socket.off('disconnect', onDisconnect);
      socket.off('location_updated', onLocation);
      socket.off('tracking_status_changed', onStatus);
      socket.off('tracking_error', onError);
    };
  }, [accessToken, sessionIds]);

  const points = liveSessions.map(sessionCoordinates).filter(Boolean);

  return (
    <div className="space-y-5">
      <PageHeader title="Live Equipment Tracking" description="Monitor currently shared operator GPS locations. Positions are private to authorized booking participants and administrators." />
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <label className="text-xs font-medium text-[#647067]">
          Equipment category
          <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className="input-field mt-1 min-w-48">
            <option value="">All categories</option>
            {(data?.categories || []).map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium text-[#647067]">
          Booking status
          <select value={bookingStatus} onChange={(event) => setBookingStatus(event.target.value)} className="input-field mt-1 min-w-48">
            <option value="">All active statuses</option>
            {['CONFIRMED', 'READY', 'ON_THE_WAY', 'IN_PROGRESS', 'RETURN_PENDING', 'OVERDUE'].map((status) => (
              <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
            ))}
          </select>
        </label>
        <span className={`ml-auto inline-flex items-center gap-1.5 text-xs ${socketConnected ? 'text-[#287A3D]' : 'text-[#647067]'}`}>
          {socketConnected ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
          {socketConnected ? 'Live connection' : 'Reconnecting'}
        </span>
      </div>

      {isLoading ? <LoadingSkeleton rows={5} /> : isError ? (
        <div role="alert" className="card p-5 text-sm text-red-700">Could not load active tracking sessions. Retry the page or check your connection.</div>
      ) : liveSessions.length === 0 ? (
        <EmptyState icon={Navigation} title="No active tracking sessions" description="Equipment appears here after an assigned operator starts live GPS sharing." />
      ) : (
        <>
          {points.length ? (
            <div className="h-[420px] w-full overflow-hidden rounded-xl border border-[#E3E9E1]">
              <MapContainer center={points[0]} zoom={11} className="h-full w-full">
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapResizer />
                <InitialMapBounds points={points} />
                {liveSessions.map((session) => {
                  const position = sessionCoordinates(session);
                  if (!position) return null;
                  return (
                    <Marker key={session.bookingId} position={position} icon={equipmentIcon}>
                      <Popup>
                        <strong>{session.equipment?.name || 'Equipment'}</strong>
                        <br />Booking: {session.bookingNumber}
                        <br />Operator: {session.operator?.name || 'Not assigned'}
                        {session.latestLocation?.recordedAt && <><br />Updated: {formatDateTime(session.latestLocation.recordedAt)}</>}
                      </Popup>
                    </Marker>
                  );
                })}
              </MapContainer>
            </div>
          ) : (
            <div className="flex min-h-40 items-center justify-center rounded-xl border border-dashed border-[#C7D3C5] bg-[#F8FAF7] p-6 text-center text-sm text-[#647067]">
              GPS sharing is active, but no operator has sent the first location fix.
            </div>
          )}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-[#17221A]">Active tracking sessions ({liveSessions.length})</h2>
            {liveSessions.map((session) => (
              <article key={session.bookingId} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-[220px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-[#17221A]">{session.equipment?.name || 'Equipment'}</h3>
                    <StatusBadge status={session.bookingStatus} />
                    <span className={`badge ${session.trackingStatus === 'ONLINE' ? 'bg-[#EAF5E8] text-[#287A3D]' : 'bg-amber-50 text-[#9A6B00]'}`}>
                      {session.trackingStatus}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#647067]">
                    {session.equipment?.equipmentCode ? `${session.equipment.equipmentCode} • ` : ''}
                    Booking {session.bookingNumber}
                    {session.equipment?.categoryId?.name ? ` • ${session.equipment.categoryId.name}` : ''}
                  </p>
                  <p className="mt-1 text-xs text-[#647067]">
                    Operator: {session.operator?.name || 'Not assigned'}{session.operator?.phone ? ` (${session.operator.phone})` : ''}
                    {' • '}Farmer: {session.farmer?.name || '—'}
                  </p>
                </div>
                <div className="text-xs text-[#647067]">
                  {session.latestLocation?.recordedAt ? (
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />Last update {formatDateTime(session.latestLocation.recordedAt)}</span>
                  ) : 'Waiting for first GPS fix'}
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
