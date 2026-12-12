import { sharedTrips } from "./shared-account";
import { publicAPI } from "./public-services.mjs";
import config from "../public/config.json";
import type { Capabilities, Place, Trip } from "./types";
const base = (import.meta.env.VITE_API_URL || config.apiURL || "").replace(
  /\/$/,
  "",
);
export const configured = Boolean(base);
let lastCapabilities: Capabilities | null = null;
const pending = new Map<string, Promise<any>>();
const direct = new Set(["/places", "/route", "/weather", "/currency"]);
export async function api<T = any>(
  path: string,
  body?: unknown,
  token?: string,
): Promise<T> {
  if (!import.meta.env.VITE_PIXELID_CLIENT_ID && path === "/trips")
    return sharedTrips((body as any)?.trip) as Promise<T>;
  if (
    direct.has(path) ||
    !base ||
    (["/intent", "/plan"].includes(path) && lastCapabilities?.ai === false)
  )
    return publicAPI(path, body || {}) as Promise<T>;
  const key = path + JSON.stringify(body) + Boolean(token);
  if (!token && pending.has(key)) return pending.get(key)!;
  const task = (async () => {
    try {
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
      if (path === "/health") {
        lastCapabilities = data;
        return {
          ...data,
          routing: true,
          cloud: !import.meta.env.VITE_PIXELID_CLIENT_ID || data.cloud,
        };
      }
      if(path==='/plan'&&data.planningMode==='ai'&&data.places?.[0])data.weather=await publicAPI('/weather',data.places[0]).catch(()=>null);
      return data;
    } catch (error) {
      if (["/health", "/intent", "/plan"].includes(path)) {
        const fallback = await publicAPI(path, body || {});
        return path === "/plan"
          ? {
              ...fallback,
              notice:
                "AI was unavailable for this request; this draft uses mapped places and proximity rules.",
            }
          : fallback;
      }
      throw error;
    }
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
