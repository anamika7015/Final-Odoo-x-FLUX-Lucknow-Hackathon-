import axios from 'axios';
import { API_BASE_URL } from '@/lib/utils';

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
  },
});

let getAccessTokenFn = () => null;
let onTokenRefreshedFn = () => {};
let onAuthFailedFn = () => {};
let refreshPromise = null;

export function bindAuthCallbacks({ getAccessToken, onTokenRefreshed, onAuthFailed }) {
  getAccessTokenFn = getAccessToken;
  onTokenRefreshedFn = onTokenRefreshed;
  onAuthFailedFn = onAuthFailed;
}

export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = api.post('/auth/refresh').finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

api.interceptors.request.use((config) => {
  const token = getAccessTokenFn();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let pendingQueue = [];

function processQueue(error, token = null) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token);
  });
  pendingQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      original &&
      !original?._retry &&
      !original?.url?.includes('/auth/refresh') &&
      !original?.url?.includes('/auth/login') &&
      !original?.url?.includes('/auth/google')
    ) {
      if (isRefreshing) {
        original._retry = true;
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        });
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const res = await refreshAccessToken();
        const nextToken = res.data?.data?.accessToken;
        const user = res.data?.data?.user;
        if (nextToken) {
          onTokenRefreshedFn({ accessToken: nextToken, user });
          processQueue(null, nextToken);
          original.headers.Authorization = `Bearer ${nextToken}`;
          return api(original);
        }
        throw new Error('Refresh failed');
      } catch (err) {
        processQueue(err, null);
        if (err.response?.status === 401) onAuthFailedFn();
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);
