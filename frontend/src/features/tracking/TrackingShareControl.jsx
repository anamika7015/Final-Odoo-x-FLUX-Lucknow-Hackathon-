import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Navigation, Square } from 'lucide-react';
import { toast } from 'sonner';
import { useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { connectSocket } from '@/services/socket';

const GPS_OPTIONS = {
  enableHighAccuracy: true,
  maximumAge: 0,
  timeout: 20_000,
};

const MIN_UPDATE_INTERVAL_MS = 5_000;
const SIGNIFICANT_MOVEMENT_METERS = 20;

function distanceMeters(first, second) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const lat1 = radians(first.lat);
  const lat2 = radians(second.lat);
  const dLat = lat2 - lat1;
  const dLng = radians(second.lng - first.lng);
  const value = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function locationErrorMessage(error) {
  if (error.code === 1) return 'Location permission was denied. Allow location access in your browser settings and try again.';
  if (error.code === 2) return 'Your device could not determine a GPS location. Move to an area with a clearer signal and retry.';
  if (error.code === 3) return 'GPS timed out. Check your device location settings and try again.';
  return error.message || 'Could not read the device GPS location.';
}

export function TrackingShareControl({ bookingId, trackingActive = false, bookingStatus }) {
  const accessToken = useSelector((state) => state.auth.accessToken);
  const queryClient = useQueryClient();
  const watchIdRef = useRef(null);
  const socketRef = useRef(null);
  const lastPublishedRef = useRef(null);
  const [sharing, setSharing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [hasFix, setHasFix] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState('unknown');
  const [currentPosition, setCurrentPosition] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [bookingClosed, setBookingClosed] = useState(false);

  const clearDeviceWatch = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSharing(false);
  }, []);

  const publishPosition = useCallback((position, socket) => {
    setHasFix(true);
    setPermissionStatus('granted');
    if (!socket?.connected) return;
    const nextPosition = {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
    };
    const now = Date.now();
    const previous = lastPublishedRef.current;
    if (
      previous
      && now - previous.sentAt < MIN_UPDATE_INTERVAL_MS
      && distanceMeters(previous, nextPosition) < SIGNIFICANT_MOVEMENT_METERS
    ) return;
    const payload = {
      bookingId,
      ...nextPosition,
      accuracy: position.coords.accuracy,
      heading: position.coords.heading,
      speed: position.coords.speed,
      positionTimestamp: position.timestamp,
    };
    socket.volatile.emit('update_location', payload);
    lastPublishedRef.current = { ...nextPosition, sentAt: now };
    setCurrentPosition(nextPosition);
    setLastUpdated(new Date(now));
  }, [bookingId]);

  const onConnect = useCallback(() => {
    setConnected(true);
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (watchIdRef.current !== null) publishPosition(position, socketRef.current);
        },
        (error) => toast.error(locationErrorMessage(error)),
        GPS_OPTIONS
      );
    }
  }, [publishPosition]);
  const onDisconnect = useCallback(() => setConnected(false), []);
  const onConnectionError = useCallback(() => setConnected(false), []);
  const onTrackingError = useCallback((error) => {
    const message = error?.message || 'GPS update was rejected by the server';
    if (message.startsWith('Session expired')) clearDeviceWatch();
    toast.error(message);
  }, [clearDeviceWatch]);

  const removeSocketListeners = useCallback(() => {
    const socket = socketRef.current;
    socket?.off('connect', onConnect);
    socket?.off('disconnect', onDisconnect);
    socket?.off('connect_error', onConnectionError);
    socket?.off('tracking_error', onTrackingError);
  }, [onConnect, onConnectionError, onDisconnect, onTrackingError]);

  useEffect(() => {
    if (!accessToken || !bookingId) return undefined;
    const socket = connectSocket(accessToken);
    if (!socket) return undefined;
    const onConnectAndJoin = () => {
      setConnected(true);
      socket.emit('join_tracking', { bookingId });
    };
    const onSocketDisconnect = () => setConnected(false);
    const onBookingTrackingStatus = (payload) => {
      if (payload.bookingId !== bookingId || payload.trackingActive) return;
      clearDeviceWatch();
      removeSocketListeners();
      const closed = ['RETURNED', 'COMPLETED', 'CANCELLED', 'EXPIRED'].includes(payload.bookingStatus);
      setBookingClosed(closed);
      if (closed) toast.info('Location sharing stopped because this booking is closed');
    };
    socket.on('connect', onConnectAndJoin);
    socket.on('disconnect', onSocketDisconnect);
    socket.on('tracking_status_changed', onBookingTrackingStatus);
    if (socket.connected) onConnectAndJoin();
    return () => {
      socket.emit('leave_tracking', { bookingId });
      socket.off('connect', onConnectAndJoin);
      socket.off('disconnect', onSocketDisconnect);
      socket.off('tracking_status_changed', onBookingTrackingStatus);
    };
  }, [accessToken, bookingId, clearDeviceWatch, removeSocketListeners]);

  useEffect(() => () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    removeSocketListeners();
  }, [removeSocketListeners]);

  useEffect(() => {
    let permission;
    let onPermissionChange;
    let cancelled = false;
    if (!navigator.permissions?.query) return undefined;
    navigator.permissions.query({ name: 'geolocation' })
      .then((result) => {
        if (cancelled) return;
        permission = result;
        setPermissionStatus(result.state);
        onPermissionChange = () => setPermissionStatus(result.state);
        result.addEventListener('change', onPermissionChange);
      })
      .catch(() => setPermissionStatus('unknown'));
    return () => {
      cancelled = true;
      if (permission && onPermissionChange) permission.removeEventListener('change', onPermissionChange);
    };
  }, []);

  const startSharing = async () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by this browser');
      return;
    }
    if (!window.isSecureContext) {
      toast.error('GPS tracking requires a secure HTTPS connection');
      return;
    }
    if (!accessToken) {
      toast.error('Sign in again before sharing your location');
      return;
    }

    setConnecting(true);
    let serverTrackingStarted = false;
    try {
      const socket = connectSocket(accessToken);
      if (!socket) throw new Error('Could not connect to the live tracking service');
      socketRef.current = socket;
      removeSocketListeners();
      socket.on('connect', onConnect);
      socket.on('disconnect', onDisconnect);
      socket.on('connect_error', onConnectionError);
      socket.on('tracking_error', onTrackingError);
      setConnected(socket.connected);

      await api.patch(`/bookings/${bookingId}/tracking`);
      serverTrackingStarted = true;
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => publishPosition(position, socket),
        async (error) => {
          if (error.code === 1) setPermissionStatus('denied');
          clearDeviceWatch();
          removeSocketListeners();
          try {
            await api.patch(`/bookings/${bookingId}/tracking/stop`);
          } catch {
            toast.error('GPS stopped on this device, but server tracking could not be disabled.');
          }
          toast.error(locationErrorMessage(error));
        },
        GPS_OPTIONS
      );
      setSharing(true);
      setHasFix(false);
      lastPublishedRef.current = null;
      queryClient.invalidateQueries({ queryKey: ['tracking', bookingId] });
      toast.success(trackingActive ? 'GPS sharing resumed on this device' : 'Live GPS sharing started');
    } catch (error) {
      if (serverTrackingStarted) {
        await api.patch(`/bookings/${bookingId}/tracking/stop`).catch(() => {
          toast.error('Tracking could not be disabled after GPS initialization failed.');
        });
      }
      clearDeviceWatch();
      removeSocketListeners();
      toast.error(error.response?.data?.message || error.message || 'Could not start GPS sharing');
    } finally {
      setConnecting(false);
    }
  };

  const stopSharing = async () => {
    clearDeviceWatch();
    removeSocketListeners();
    try {
      await api.patch(`/bookings/${bookingId}/tracking/stop`);
      queryClient.invalidateQueries({ queryKey: ['tracking', bookingId] });
      toast.info('Live GPS sharing stopped');
    } catch (error) {
      toast.error(error.response?.data?.message || 'GPS stopped on this device, but server tracking could not be disabled.');
    }
  };

  useEffect(() => {
    setBookingClosed(['RETURNED', 'COMPLETED', 'CANCELLED', 'EXPIRED'].includes(bookingStatus));
  }, [bookingId, bookingStatus]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {bookingClosed ? (
          <span className="text-xs font-medium text-[#647067]">Tracking unavailable — booking closed</span>
        ) : sharing ? (
          <button type="button" onClick={stopSharing} className="btn-secondary py-1.5 text-xs text-red-700">
            <Square className="h-3.5 w-3.5" /> Stop Live Tracking
          </button>
        ) : (
          <button type="button" onClick={startSharing} disabled={connecting} className="btn-primary py-1.5 text-xs disabled:opacity-60">
            <Navigation className="h-3.5 w-3.5" /> {connecting ? 'Starting GPS…' : 'Start Live Tracking'}
          </button>
        )}
        <span className={`text-xs ${connected && sharing ? 'text-[#287A3D]' : 'text-[#647067]'}`}>
          {sharing
            ? connected && hasFix
              ? 'GPS sharing live'
              : connected
                ? 'Waiting for first GPS fix…'
                : 'GPS watch active; reconnecting…'
            : trackingActive ? 'Booking tracking enabled' : 'Location sharing off'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#647067]">
        <span>Location permission: {permissionStatus}</span>
        {currentPosition && (
          <span>
            Current coordinates: {currentPosition.lat.toFixed(5)}, {currentPosition.lng.toFixed(5)}
            {lastUpdated ? ` • Updated ${lastUpdated.toLocaleTimeString()}` : ''}
          </span>
        )}
      </div>
      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-[#78530A]">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>Keep this page open. Browser GPS may pause when the device is locked or the browser is suspended.</p>
      </div>
    </div>
  );
}
