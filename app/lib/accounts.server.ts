import type pg from "pg";

import { encryptSecret, tokenKeyVersion } from "./crypto.server";
import { db, transaction } from "./db.server";
import type { LinkedInProfile, LinkedInToken } from "./linkedin.server";
import type { ExperienceLevel, WorkDomain } from "./profile-fields";
import { profileNameError } from "./profile-name";

/*
 * Accounts: creating or updating a user from a LinkedIn sign-in, and claiming
 * a profile name. See docs/database-design.md (H1–H3).
 */

/** True if nobody has claimed, retired or reserved this (valid, normalized) name. */
export async function isNameAvailable(name: string): Promise<boolean> {
  const { rowCount } = await db().query("select 1 from ft_handles where handle = $1", [name]);
  return rowCount === 0;
}

/**
 * Claims `name` for a user who has no profile yet, inside an open transaction.
 * Returns false if the name was taken meanwhile; nothing is written then.
 */
async function claimName(client: pg.PoolClient, userId: string, name: string, displayName: string) {
  const { rowCount } = await client.query(
    `insert into ft_handles (handle, status, user_id) values ($1, 'active', $2)
     on conflict do nothing`,
    [name, userId],
  );
  if (rowCount === 0) return false;
  await client.query(
    "insert into ft_profiles (user_id, handle, display_name) values ($1, $2, $3)",
    [userId, name, displayName],
  );
  return true;
}

export type SignInResult =
  | {
      userId: string;
      /** "claimed": new profile created · "existing": already had one · "taken": the name went to someone else · "none": no name was given */
      name: "claimed" | "existing" | "taken" | "none";
      handle: string | null;
    }
  /** Logging in (no name given) with a LinkedIn account that has no Wikific account: nothing is saved. */
  | { userId: null; name: "no-account"; handle: null };

/**
 * Finds or creates the user for this LinkedIn member, stores the (encrypted)
 * token, and claims `requestedName` if they don't have a profile yet. One
 * transaction: if any step fails, nothing is saved.
 *
 * Without a `requestedName` this is a log-in: a LinkedIn member who has no
 * Wikific account yet gets { name: "no-account" } and no user is created.
 */
export async function signInWithLinkedIn(
  profile: LinkedInProfile,
  token: LinkedInToken,
  requestedName: string | null,
): Promise<SignInResult> {
  return transaction(async (client) => {
    const existing = await client.query<{ user_id: string }>(
      `select user_id from ft_identities
       where provider = 'linkedin' and provider_subject = $1
       for update`,
      [profile.sub],
    );

    const tokenColumns = [
      token.scopes,
      encryptSecret(token.accessToken),
      token.expiresInSeconds,
      token.refreshToken ? encryptSecret(token.refreshToken) : null,
      token.refreshExpiresInSeconds,
      tokenKeyVersion,
    ];

    if (!existing.rows[0] && !requestedName) return { userId: null, name: "no-account", handle: null };

    let userId: string;
    if (existing.rows[0]) {
      userId = existing.rows[0].user_id;
      // Sign-in refreshes LinkedIn's copy of the name and photo (ft_users);
      // the profile's display name is the user's to edit and isn't touched.
      await client.query(
        `update ft_users set display_name = $2, avatar_url = $3, email = coalesce($4, email)
         where id = $1`,
        [userId, profile.name, profile.picture, profile.email],
      );
      await client.query(
        `update ft_identities set
           scopes = $2,
           access_token_ciphertext = $3,
           access_token_expires_at = now() + make_interval(secs => $4),
           refresh_token_ciphertext = $5,
           refresh_token_expires_at = case when $6::int is null then null
                                           else now() + make_interval(secs => $6) end,
           token_key_version = $7,
           last_sign_in_at = now()
         where provider = 'linkedin' and provider_subject = $1`,
        [profile.sub, ...tokenColumns],
      );
    } else {
      const created = await client.query<{ id: string }>(
        `insert into ft_users (email, display_name, avatar_url) values ($1, $2, $3) returning id`,
        [profile.email, profile.name, profile.picture],
      );
      userId = created.rows[0].id;
      await client.query(
        `insert into ft_identities
           (user_id, provider, provider_subject, scopes, access_token_ciphertext,
            access_token_expires_at, refresh_token_ciphertext, refresh_token_expires_at,
            token_key_version)
         values ($1, 'linkedin', $2, $3, $4, now() + make_interval(secs => $5), $6,
                 case when $7::int is null then null else now() + make_interval(secs => $7) end,
                 $8)`,
        [userId, profile.sub, ...tokenColumns],
      );
    }

    const owned = await client.query<{ handle: string }>(
      "select handle from ft_profiles where user_id = $1",
      [userId],
    );
    if (owned.rows[0]) return { userId, name: "existing", handle: owned.rows[0].handle };

    if (!requestedName || profileNameError(requestedName)) return { userId, name: "none", handle: null };
    const claimed = await claimName(client, userId, requestedName, profile.name);
    return claimed
      ? { userId, name: "claimed", handle: requestedName }
      : { userId, name: "taken", handle: null };
  });
}

/** Saves experience level and work domain(s) (both optional) to the user's profile. */
export async function saveExperience(
  userId: string,
  experienceLevel: ExperienceLevel | null,
  workDomains: readonly WorkDomain[],
): Promise<void> {
  await db().query("update ft_profiles set seniority = $2, domains = $3 where user_id = $1", [
    userId,
    experienceLevel,
    workDomains,
  ]);
}

/** Claims a name for a signed-in user who doesn't have a profile yet. */
export async function claimNameForUser(userId: string, name: string): Promise<"claimed" | "taken" | "has-profile"> {
  return transaction(async (client) => {
    const user = await client.query<{ display_name: string; handle: string | null }>(
      `select u.display_name, p.handle from ft_users u
       left join ft_profiles p on p.user_id = u.id
       where u.id = $1 for update of u`,
      [userId],
    );
    if (!user.rows[0]) throw new Error("User not found");
    if (user.rows[0].handle) return "has-profile";
    return (await claimName(client, userId, name, user.rows[0].display_name)) ? "claimed" : "taken";
  });
}
