import { createClient, type Session } from "@supabase/supabase-js";
import { User } from "oidc-client-ts";
import type { Trip } from "./types";
import { validateTrip } from "./core.mjs";
const projectURL =
  import.meta.env.VITE_PIXELID_SUPABASE_URL ||
  "https://lgnlijjtpwkqoavkddhb.supabase.co";
const publicKey =
  import.meta.env.VITE_PIXELID_SUPABASE_KEY ||
  "sb_publishable_jZ0usWSUj9FTHBfkAht7TQ_jkFdSkmS";
export const sharedClient = createClient(projectURL, publicKey, {
  auth: {
    storageKey: "pixeltrip-pixelid",
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
export function asUser(session: Session | null) {
  if (!session) return null;
  return new User({
    access_token: session.access_token,
    token_type: "Bearer",
    expires_at: session.expires_at,
    profile: {
      iss: projectURL + "/auth/v1",
      aud: "authenticated",
      sub: session.user.id,
      exp: session.expires_at || 0,
      iat: Math.max(0, (session.expires_at || 0) - session.expires_in),
      email: session.user.email,
      name: session.user.user_metadata?.display_name || session.user.email,
    },
  });
}
export async function sharedSession() {
  const { data, error } = await sharedClient.auth.getSession();
  if (error) throw error;
  return asUser(data.session);
}
export async function passwordSignIn(email: string, password: string) {
  const { data, error } = await sharedClient.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return asUser(data.session);
}
export async function sharedSignOut() {
  const { error } = await sharedClient.auth.signOut({ scope: "local" });
  if (error) throw error;
}
export async function sharedTrips(trip?: Trip) {
  const {
    data: { user },
    error: authError,
  } = await sharedClient.auth.getUser();
  if (authError || !user)
    throw Error("Sign in with your existing PixelID email and password first.");
  if (trip) {
    if (!validateTrip(trip)) throw Error("The trip data is invalid.");
    const { error } = await sharedClient.from("pixeltrip_trips").upsert(
      {
        owner: user.id,
        id: trip.id,
        data: trip,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "owner,id" },
    );
    if (error) throw error;
    return { saved: true };
  }
  const { data, error } = await sharedClient
    .from("pixeltrip_trips")
    .select("data")
    .eq("owner", user.id)
    .order("updated_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return { trips: (data || []).map((row) => row.data).filter(validateTrip) };
}
