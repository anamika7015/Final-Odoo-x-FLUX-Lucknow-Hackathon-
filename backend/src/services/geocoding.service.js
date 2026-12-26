import { env } from '../config/env.js';
import { ApiError } from '../utils/api.js';

const cache = new Map();
let lastRequestAt = 0;
let requestQueue = Promise.resolve();

function cacheKey(lat, lng) {
  return `${Number(lat).toFixed(4)},${Number(lng).toFixed(4)}`;
}

function firstAddressValue(address, keys) {
  for (const key of keys) {
    if (address?.[key]) return address[key];
  }
  return '';
}

export async function reverseGeocode(lat, lng) {
  const key = cacheKey(lat, lng);
  const cached = cache.get(key);
  if (cached) return cached;

  const request = requestQueue.then(async () => {
    const wait = Math.max(0, 1100 - (Date.now() - lastRequestAt));
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    lastRequestAt = Date.now();
    const url = new URL(env.reverseGeocodingUrl);
    if (url.protocol !== 'https:') {
      throw new ApiError(500, 'Reverse-geocoding provider must use HTTPS');
    }
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('lat', String(lat));
    url.searchParams.set('lon', String(lng));
    url.searchParams.set('addressdetails', '1');
    let response;
    try {
      response = await fetch(url, {
        headers: { 'User-Agent': env.reverseGeocodingUserAgent, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
        redirect: 'error',
      });
    } catch {
      throw new ApiError(502, 'Address lookup service could not be reached');
    }
    if (!response.ok) throw new ApiError(502, 'Address lookup service is temporarily unavailable');
    let result;
    try {
      result = await response.json();
    } catch {
      throw new ApiError(502, 'Address lookup service returned an invalid response');
    }
    if (!result?.display_name || !result?.address) {
      throw new ApiError(502, 'Address could not be determined for this location');
    }
    const address = result.address;
    return {
      formatted: String(result.display_name).slice(0, 500),
      village: firstAddressValue(address, ['village', 'town', 'city', 'suburb', 'hamlet']),
      district: firstAddressValue(address, ['county', 'state_district', 'district']),
      state: firstAddressValue(address, ['state']),
      pincode: firstAddressValue(address, ['postcode']),
    };
  });
  requestQueue = request.catch(() => undefined);
  const resolved = await request;
  cache.set(key, resolved);
  if (cache.size > 2000) cache.delete(cache.keys().next().value);
  return resolved;
}
