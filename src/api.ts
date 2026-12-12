import { sharedTrips } from "./shared-account";
import { publicAPI } from "./public-services.mjs";
import type { Capabilities, Place, Trip } from "./types";
const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export const configured = Boolean(base);
const pending = new Map<string, Promise<any>>();
export async function api<T = any>(
  path: string,
  body?: unknown,
  token?: string,
): Promise<T> {
  if (!import.meta.env.VITE_PIXELID_CLIENT_ID && path === "/trips")
    return sharedTrips((body as any)?.trip) as Promise<T>;
  if (!base) return publicAPI(path, body || {}) as Promise<T>;
  const key = path + JSON.stringify(body) + Boolean(token);
  if (!token && pending.has(key)) return pending.get(key)!;
  const task = (async () => {
    const r = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(60000),
    });
    const data = await r.json();
    if (!r.ok) throw Error(data.error || `Service returned ${r.status}`);
    return data as T;
  })();
  if (!token) pending.set(key, task);
  try {
    return await task;
  } finally {
    pending.delete(key);
  }
}
export const capabilities = () => api<Capabilities>("/health");
export const findPlaces = (query: string) =>
  api<{ places: Place[] }>("/places", { query });
export const saveCloud = (trip: Trip, token: string) =>
  api("/trips", { trip }, token);
