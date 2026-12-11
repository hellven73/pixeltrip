import { UserManager, WebStorageStateStore } from "oidc-client-ts";
const issuer = import.meta.env.VITE_PIXELID_ISSUER;
const clientId = import.meta.env.VITE_PIXELID_CLIENT_ID;
const redirect =
  import.meta.env.VITE_PIXELID_REDIRECT_URI ||
  "https://trip.pixelarcade.com.au/";
export const authConfigured = Boolean(issuer && clientId);
export function auth() {
  if (!authConfigured)
    throw Error(
      "PixelID needs a registered PixelTrip OAuth client. Guest trips are saved on this device. See README for the exact callback and setup.",
    );
  const url = new URL(redirect);
  if (
    url.protocol !== "https:" ||
    !["trip.pixelarcade.com.au", "hellven73.github.io"].includes(
      url.hostname,
    ) ||
    url.hash
  )
    throw Error("PixelID callback must be an approved production HTTPS URL.");
  return (manager ??= new UserManager({
    authority: issuer,
    client_id: clientId,
    redirect_uri: redirect,
    response_type: "code",
    scope: "openid profile email",
    disablePKCE: false,
    loadUserInfo: true,
    automaticSilentRenew: false,
    stateStore: new WebStorageStateStore({ store: sessionStorage }),
    userStore: new WebStorageStateStore({ store: sessionStorage }),
  }));
}
let manager: UserManager | undefined;
export async function signOut() {
  const m = auth();
  try {
    await m.revokeTokens(["refresh_token", "access_token"]);
  } finally {
    await m.removeUser();
  }
}
