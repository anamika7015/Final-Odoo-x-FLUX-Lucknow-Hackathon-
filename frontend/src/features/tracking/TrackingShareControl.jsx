import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigation, Square } from 'lucide-react';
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

function locationErrorMessage(error) {
  if (error.code === 1) return 'Location permission was denied. Allow location access in your browser settings and try again.';
  if (error.code === 2) return 'Your device could not determine a GPS location. Move to an area with a clearer signal and retry.';
  if (error.code === 3) return 'GPS timed out. Check your device location settings and try again.';
  return error.message || 'Could not read the device GPS location.';
}

export function TrackingShareControl({ bookingId, trackingActive = false }) {
  const accessToken = useSelector((state) => state.auth.accessToken);
  const queryClient = useQueryClient();
  const watchIdRef = useRef(null);
  const socketRef = useRef(null);
  const [sharing, setSharing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [hasFix, setHasFix] = useState(false);

  const clearDeviceWatch = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSharing(false);
  };

  const publishPosition = useCallback((position, socket) => {
    setHasFix(true);
    if (!socket?.connected) return;
    const payload = {
      bookingId,
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracy: position.coords.accuracy,
      heading: position.coords.heading,
      speed: position.coords.speed,
    };
    socket.volatile.emit('tracking:location:update', payload);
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
  const onTrackingError = useCallback((error) => toast.error(error?.message || 'GPS update was rejected by the server'), []);

  const removeSocketListeners = useCallback(() => {
    const socket = socketRef.current;
    socket?.off('connect', onConnect);
    socket?.off('disconnect', onDisconnect);
    socket?.off('connect_error', onConnectionError);
    socket?.off('tracking:error', onTrackingError);
  }, [onConnect, onConnectionError, onDisconnect, onTrackingError]);

  useEffect(() => () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    removeSocketListeners();
  }, [removeSocketListeners]);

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
      socket.on('tracking:error', onTrackingError);
      setConnected(socket.connected);

      await api.patch(`/bookings/${bookingId}/tracking`);
      serverTrackingStarted = true;
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => publishPosition(position, socket),
        async (error) => {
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

  return (
    <div className="flex flex-wrap items-center gap-2">
      {sharing ? (
        <button type="button" onClick={stopSharing} className="btn-secondary py-1.5 text-xs text-red-700">
          <Square className="h-3.5 w-3.5" /> Stop GPS Sharing
        </button>
      ) : (
        <button type="button" onClick={startSharing} disabled={connecting} className="btn-primary py-1.5 text-xs disabled:opacity-60">
          <Navigation className="h-3.5 w-3.5" /> {connecting ? 'Starting GPS…' : 'Share My GPS'}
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
  );
}
