import { env } from "./env.server";

/*
 * Sign In with LinkedIn using OpenID Connect: the authorization-code flow.
 * Sign-in asks only for openid, profile and email. Posting (w_member_social)
 * is requested later, the first time someone shares a story, so the sign-up
 * consent screen doesn't ask to "create posts on your behalf".
 */

export const signInScopes = ["openid", "profile", "email"];

export function redirectUri() {
  return `${env.appOrigin}/app/auth/linkedin/callback`;
}

export function authorizationUrl(state: string, scopes = signInScopes): string {
  const url = new URL("https://www.linkedin.com/oauth/v2/authorization");
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: env.linkedInClientId,
    redirect_uri: redirectUri(),
    state,
    scope: scopes.join(" "),
  }).toString();
  return url.toString();
}

export type LinkedInToken = {
  accessToken: string;
  expiresInSeconds: number;
  scopes: string[];
  refreshToken: string | null;
  refreshExpiresInSeconds: number | null;
};

/** Exchanges the one-time code from the callback for an access token (server to server). */
export async function exchangeCode(code: string): Promise<LinkedInToken> {
  const response = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(),
      client_id: env.linkedInClientId,
      client_secret: env.linkedInClientSecret,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok || typeof body.access_token !== "string") {
    // LinkedIn's error codes are safe to log; the request body (with the secret) is not.
    throw new Error(`LinkedIn token exchange failed: ${response.status} ${String(body.error ?? "")}`);
  }
  return {
    accessToken: body.access_token,
    expiresInSeconds: Number(body.expires_in) || 0,
    scopes: String(body.scope ?? "").split(/[\s,]+/).filter(Boolean),
    refreshToken: typeof body.refresh_token === "string" ? body.refresh_token : null,
    refreshExpiresInSeconds: Number(body.refresh_token_expires_in) || null,
  };
}

export type LinkedInProfile = {
  /** LinkedIn's stable member ID for this app. */
  sub: string;
  name: string;
  picture: string | null;
  email: string | null;
};

/** The signed-in member's basic profile (OpenID Connect userinfo). */
export async function fetchProfile(accessToken: string): Promise<LinkedInProfile> {
  const response = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok || typeof body.sub !== "string") {
    throw new Error(`LinkedIn userinfo failed: ${response.status}`);
  }
  const name =
    typeof body.name === "string" && body.name.trim()
      ? body.name.trim()
      : [body.given_name, body.family_name].filter((part) => typeof part === "string").join(" ").trim();
  return {
    sub: body.sub,
    name: name || "LinkedIn member",
    picture: typeof body.picture === "string" ? body.picture : null,
    email: typeof body.email === "string" ? body.email : null,
  };
}
