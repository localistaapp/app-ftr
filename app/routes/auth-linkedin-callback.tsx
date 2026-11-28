import { redirect } from "react-router";

import { stepUrl } from "~/components/profile-wizard";
import { signInWithLinkedIn } from "~/lib/accounts.server";
import { exchangeCode, fetchProfile } from "~/lib/linkedin.server";
import { oauthStateCookie, readOAuthState } from "~/lib/oauth-state.server";
import { createSession } from "~/lib/session.server";

import type { Route } from "./+types/auth-linkedin-callback";

/** Back to wizard step 1 with an error to show (or home, if no name is known). */
function backToStepOne(name: string | null, error: "cancelled" | "failed" | "taken", headers: Headers) {
  const to = name ? `${stepUrl(name, 1)}&error=${error}` : "/";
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
    return backToStepOne(name, "cancelled", headers);
  }
  const code = params.get("code");
  if (!saved || !code || params.get("state") !== saved.state) {
    return backToStepOne(name, "failed", headers);
  }

  try {
    const token = await exchangeCode(code);
    const profile = await fetchProfile(token.accessToken);
    const result = await signInWithLinkedIn(profile, token, name);
    headers.append("Set-Cookie", await createSession(result.userId, request));

    if (result.handle) return redirect(stepUrl(result.handle, 2), { headers });
    // Signed in, but the name went to someone else meanwhile (or none was given).
    return backToStepOne(name, "taken", headers);
  } catch (error) {
    console.error("LinkedIn sign-in failed:", error instanceof Error ? error.message : error);
    return backToStepOne(name, "failed", headers);
  }
}
