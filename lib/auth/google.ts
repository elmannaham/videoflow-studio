import type { NextRequest } from "next/server";

export const OAUTH_STATE_COOKIE = "vf_oauth_state";
export const OAUTH_REDIRECT_COOKIE = "vf_oauth_redirect";

export type GoogleConfig = { clientId: string; clientSecret: string };

export type GoogleProfile = {
  sub: string;
  email: string;
  name: string | null;
  picture_url: string | null;
};

/** Identifiants OAuth Google (Google Cloud Console → APIs & Services → Credentials). */
export function googleConfig(): GoogleConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

function requestOrigin(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto =
    request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return host ? `${proto}://${host}` : request.nextUrl.origin;
}

export function requestIsSecure(request: NextRequest) {
  return requestOrigin(request).startsWith("https://");
}

/** URI de redirection déclarée côté Google (surchargeable via GOOGLE_REDIRECT_URI). */
export function googleRedirectUri(request: NextRequest) {
  const explicit = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (explicit) return explicit;
  return `${requestOrigin(request)}/api/auth/google/callback`;
}

export function googleAuthUrl(config: GoogleConfig, redirectUri: string, state: string) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

async function readJson(response: Response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      (payload as { error_description?: string; error?: string }).error_description ||
        (payload as { error?: string }).error ||
        `Google a refusé la requête (${response.status})`
    );
  }
  return payload as Record<string, unknown>;
}

/** Échange le code d'autorisation contre le profil Google de l'utilisateur. */
export async function exchangeGoogleCode(
  config: GoogleConfig,
  code: string,
  redirectUri: string
): Promise<GoogleProfile> {
  const token = await readJson(
    await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    })
  );

  const accessToken = token.access_token;
  if (typeof accessToken !== "string" || !accessToken) {
    throw new Error("Google n'a pas renvoyé de jeton d'accès");
  }

  const profile = await readJson(
    await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    })
  );

  const sub = typeof profile.sub === "string" ? profile.sub : "";
  const email = typeof profile.email === "string" ? profile.email : "";
  if (!sub || !email) throw new Error("Profil Google incomplet");

  return {
    sub,
    email,
    name: typeof profile.name === "string" ? profile.name : null,
    picture_url: typeof profile.picture === "string" ? profile.picture : null,
  };
}
