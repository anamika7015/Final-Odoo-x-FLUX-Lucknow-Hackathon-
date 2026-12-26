import { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'sonner';
import { api } from '@/services/api';

const MIN_SYNC_INTERVAL_MS = 5 * 60 * 1000;
const MIN_MOVEMENT_METERS = 200;

function distanceMeters(first, second) {
  const radians = (value) => (value * Math.PI) / 180;
  const deltaLat = radians(second.latitude - first.latitude);
  const deltaLng = radians(second.longitude - first.longitude);
  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(radians(first.latitude)) *
      Math.cos(radians(second.latitude)) *
      Math.sin(deltaLng / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function CurrentLocationSync() {
  const { user } = useSelector((state) => state.auth);
  const lastSyncRef = useRef(null);
  const lastAttemptAtRef = useRef(0);
  const requestInFlightRef = useRef(false);
  const errorShownRef = useRef(false);

  useEffect(() => {
    if (!['FARMER', 'OWNER'].includes(user?.role) || !navigator.geolocation || !navigator.permissions?.query) {
      return undefined;
    }

    let watchId = null;
    let permissionStatus = null;
    let active = true;

    const syncPosition = async (position) => {
      const current = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      const lastSync = lastSyncRef.current;
      if (
        requestInFlightRef.current ||
        Date.now() - lastAttemptAtRef.current < MIN_SYNC_INTERVAL_MS ||
        (lastSync && distanceMeters(lastSync.position, current) < MIN_MOVEMENT_METERS)
      ) return;

      requestInFlightRef.current = true;
      lastAttemptAtRef.current = Date.now();
      try {
        await api.patch('/location/current', {
          lat: current.latitude,
          lng: current.longitude,
          accuracy: position.coords.accuracy,
        });
        lastSyncRef.current = { position: current, at: Date.now() };
        errorShownRef.current = false;
      } catch (error) {
        if (active && !errorShownRef.current) {
          toast.error(error.response?.data?.message || 'Could not synchronize your current location.');
          errorShownRef.current = true;
        }
      } finally {
        requestInFlightRef.current = false;
      }
    };

    const startWatching = () => {
      if (watchId !== null || permissionStatus?.state !== 'granted') return;
      watchId = navigator.geolocation.watchPosition(
        syncPosition,
        (error) => {
          if (error.code === error.PERMISSION_DENIED && active) {
            toast.error('Location access was disabled. Enable it in browser settings to resume location sync.');
          }
        },
        { enableHighAccuracy: false, maximumAge: 60_000, timeout: 15_000 }
      );
    };
    const stopWatching = () => {
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
    };
    const onPermissionChange = () => {
      if (permissionStatus?.state === 'granted') startWatching();
      else stopWatching();
    };

    navigator.permissions.query({ name: 'geolocation' }).then((status) => {
      if (!active) return;
      permissionStatus = status;
      startWatching();
      status.addEventListener('change', onPermissionChange);
    }).catch(() => undefined);

    return () => {
      active = false;
      stopWatching();
      permissionStatus?.removeEventListener('change', onPermissionChange);
    };
  }, [user?.role]);

  return null;
}
