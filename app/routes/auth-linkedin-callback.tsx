import { redirect } from "react-router";

import { stepUrl } from "~/components/profile-wizard";
import { signInWithLinkedIn } from "~/lib/accounts.server";
import { exchangeCode, fetchProfile } from "~/lib/linkedin.server";
import { oauthStateCookie, readOAuthState } from "~/lib/oauth-state.server";
import { createSession } from "~/lib/session.server";

import type { Route } from "./+types/auth-linkedin-callback";

/**
 * Where a sign-in that didn't finish goes: claiming a name returns to wizard
 * step 1; logging in (no name) returns to the homepage. Both show `error`.
 */
function backToStart(name: string | null, error: "cancelled" | "failed" | "taken", headers: Headers) {
  const to = name ? `${stepUrl(name, 1)}&error=${error}` : `/?login=${error}`;
  return redirect(to, { headers });
}

/**
 * GET /app/auth/linkedin/callback: LinkedIn sends the browser here after
 * the person approves (or cancels). Checks `state`, exchanges the code for
 * a token, creates or updates the account, claims the name, signs them in.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams;
  const saved = await readOAuthState(request);

  // The state cookie is single-use: clear it whatever happens next.
  const headers = new Headers();
  headers.append("Set-Cookie", await oauthStateCookie().serialize("", { maxAge: 0 }));

  const name = saved?.name ?? null;
  if (params.get("error")) {
    // e.g. user_cancelled_login / user_cancelled_authorize
    return backToStart(name, "cancelled", headers);
  }
  const code = params.get("code");
  if (!saved || !code || params.get("state") !== saved.state) {
    return backToStart(name, "failed", headers);
  }

  try {
    const token = await exchangeCode(code);
    const profile = await fetchProfile(token.accessToken);
    const result = await signInWithLinkedIn(profile, token, name);
    // Logging in with a LinkedIn account that has no Wikific account: no session.
    if (result.userId === null) return redirect("/?login=no-account", { headers });

    headers.append("Set-Cookie", await createSession(result.userId, request));
    if (result.handle) return redirect(stepUrl(result.handle, 2), { headers });
    // Logged in, but they have no profile yet (an earlier claim lost its name):
    // pick a name on the homepage; the wizard then claims it without LinkedIn.
    if (!name) return redirect("/?login=no-profile", { headers });
    // The name went to someone else while they were at LinkedIn.
    return backToStart(name, "taken", headers);
  } catch (error) {
    console.error("LinkedIn sign-in failed:", error instanceof Error ? error.message : error);
    return backToStart(name, "failed", headers);
  }
}
