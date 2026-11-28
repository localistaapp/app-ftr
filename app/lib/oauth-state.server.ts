import { createCookie, type Cookie } from "react-router";

import { cookieSecret } from "./crypto.server";
import { env } from "./env.server";

/*
 * Short-lived, signed cookie that carries the sign-in attempt from
 * /app/auth/linkedin to the callback: the random `state` sent to LinkedIn
 * (checked on return, which blocks forged callbacks) and the name being
 * claimed, or null when someone is logging in to an existing account. It only
 * travels on /app/auth paths and expires after 10 minutes.
 */

export type OAuthState = { state: string; name: string | null };

let cookie: Cookie | undefined;
export function oauthStateCookie(): Cookie {
  cookie ??= createCookie("ft_oauth", {
    httpOnly: true,
    secure: env.secureCookies,
    // Lax, not Strict: the cookie must come back on LinkedIn's redirect.
    sameSite: "lax",
    path: "/app/auth",
    maxAge: 10 * 60,
    secrets: [cookieSecret()],
  });
  return cookie;
}

export async function readOAuthState(request: Request): Promise<OAuthState | null> {
  const value = await oauthStateCookie().parse(request.headers.get("cookie"));
  if (value && typeof value === "object" && typeof value.state === "string") {
    return { state: value.state, name: typeof value.name === "string" ? value.name : null };
  }
  return null;
}
