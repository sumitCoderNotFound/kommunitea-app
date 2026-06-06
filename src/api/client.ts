import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";

// Base URL comes from app.json -> expo.extra.apiUrl (your live Railway backend).
const BASE_URL =
  (Constants.expoConfig?.extra?.apiUrl as string) ??
  "https://kommunitea-production.up.railway.app/api";

const ACCESS_KEY = "kommunitea_access";
const REFRESH_KEY = "kommunitea_refresh";

// --- token helpers (SecureStore is async, unlike web localStorage) ---
export async function saveTokens(access: string, refresh: string) {
  await SecureStore.setItemAsync(ACCESS_KEY, access);
  await SecureStore.setItemAsync(REFRESH_KEY, refresh);
}
export async function getAccess() {
  return SecureStore.getItemAsync(ACCESS_KEY);
}
export async function getRefresh() {
  return SecureStore.getItemAsync(REFRESH_KEY);
}
export async function clearTokens() {
  await SecureStore.deleteItemAsync(ACCESS_KEY);
  await SecureStore.deleteItemAsync(REFRESH_KEY);
}

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// Attach the access token to every request.
api.interceptors.request.use(async (config) => {
  const token = await getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh the access token once on a 401.
let isRefreshing = false;
let queue: { resolve: (t: string) => void; reject: (e: unknown) => void }[] = [];

function flushQueue(error: unknown, token: string | null) {
  queue.forEach((p) => (token ? p.resolve(token) : p.reject(error)));
  queue = [];
}

// Optional hook so the app can react to a forced logout (set from the auth store).
let onForceLogout: (() => void) | null = null;
export function setForceLogoutHandler(fn: () => void) {
  onForceLogout = fn;
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<{ detail?: string }>) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes("/auth/login") &&
      !original.url?.includes("/auth/refresh")
    ) {
      const refresh = await getRefresh();
      if (!refresh) {
        await clearTokens();
        onForceLogout?.();
        return Promise.reject(new Error("Session expired"));
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          queue.push({
            resolve: (token: string) => {
              original.headers.Authorization = `Bearer ${token}`;
              resolve(api(original));
            },
            reject,
          });
        });
      }

      original._retry = true;
      isRefreshing = true;
      try {
        const { data } = await axios.post(`${BASE_URL}/auth/refresh/`, { refresh });
        const newAccess = data.access as string;
        await SecureStore.setItemAsync(ACCESS_KEY, newAccess);
        api.defaults.headers.common.Authorization = `Bearer ${newAccess}`;
        flushQueue(null, newAccess);
        original.headers.Authorization = `Bearer ${newAccess}`;
        return api(original);
      } catch (e) {
        flushQueue(e, null);
        await clearTokens();
        onForceLogout?.();
        return Promise.reject(new Error("Session expired, please log in again"));
      } finally {
        isRefreshing = false;
      }
    }

    const message =
      error.response?.data?.detail ?? error.message ?? "Something went wrong";
    return Promise.reject(new Error(message));
  }
);
