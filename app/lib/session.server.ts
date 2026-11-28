import { createCookie, type Cookie } from "react-router";

import { cookieSecret, randomToken, sha256 } from "./crypto.server";
import { db } from "./db.server";
import { env } from "./env.server";
import { isExperienceLevel, parseWorkDomains, type ExperienceLevel, type WorkDomain } from "./profile-fields";

/*
 * Database-backed sessions (ft_sessions). The cookie holds a random token;
 * only its SHA-256 hash is stored, so a database leak doesn't hand out
 * working sessions. Deleting the row signs that browser out immediately.
 */

const sessionDays = 30;

let cookie: Cookie | undefined;
function sessionCookie(): Cookie {
  cookie ??= createCookie("ft_session", {
    httpOnly: true,
    secure: env.secureCookies,
    sameSite: "lax",
    path: "/",
    maxAge: sessionDays * 24 * 60 * 60,
    secrets: [cookieSecret()],
  });
  return cookie;
}

export type CurrentUser = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  /** The claimed profile name, or null if they signed in but haven't claimed one. */
  handle: string | null;
  /** True once they've finished the setup wizard (picked a story theme). */
  setupDone: boolean;
  /** Experience level and work domain(s) from wizard step 2 (ft_profiles.seniority / domains). */
  experienceLevel: ExperienceLevel | null;
  workDomains: WorkDomain[];
};

/** Starts a session for the user; returns the Set-Cookie header value. */
export async function createSession(userId: string, request: Request): Promise<string> {
  const token = randomToken();
  await db().query(
    `insert into ft_sessions (token_hash, user_id, expires_at, user_agent)
     values ($1, $2, now() + make_interval(days => $3), $4)`,
    [sha256(token), userId, sessionDays, request.headers.get("user-agent")?.slice(0, 500) ?? null],
  );
  return sessionCookie().serialize(token);
}

async function tokenFrom(request: Request): Promise<string | null> {
  const value = await sessionCookie().parse(request.headers.get("cookie"));
  return typeof value === "string" && value ? value : null;
}

/** The signed-in user, or null. Deactivated accounts and expired sessions count as signed out. */
export async function getCurrentUser(request: Request): Promise<CurrentUser | null> {
  const token = await tokenFrom(request);
  if (!token) return null;
  const { rows } = await db().query<{
    id: string;
    display_name: string;
    avatar_url: string | null;
    handle: string | null;
    onboarding_step: number | null;
    seniority: string | null;
    domains: string[] | null;
  }>(
    `select u.id, coalesce(p.display_name, u.display_name) as display_name, u.avatar_url, p.handle,
            p.onboarding_step, p.seniority, p.domains
     from ft_sessions s
     join ft_users u on u.id = s.user_id
     left join ft_profiles p on p.user_id = u.id
     where s.token_hash = $1 and s.expires_at > now() and u.status = 'active'`,
    [sha256(token)],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    handle: row.handle,
    setupDone: (row.onboarding_step ?? 0) >= 4,
    experienceLevel: isExperienceLevel(row.seniority) ? row.seniority : null,
    workDomains: parseWorkDomains(row.domains ?? []),
  };
}

/** Ends this browser's session; returns the Set-Cookie header that clears the cookie. */
export async function destroySession(request: Request): Promise<string> {
  const token = await tokenFrom(request);
  if (token) await db().query("delete from ft_sessions where token_hash = $1", [sha256(token)]);
  return sessionCookie().serialize("", { maxAge: 0 });
}
