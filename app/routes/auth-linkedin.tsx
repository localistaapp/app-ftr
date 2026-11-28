import { redirect } from "react-router";

import { stepUrl } from "~/components/profile-wizard";
import { isNameAvailable } from "~/lib/accounts.server";
import { randomToken } from "~/lib/crypto.server";
import { authorizationUrl } from "~/lib/linkedin.server";
import { oauthStateCookie } from "~/lib/oauth-state.server";
import { normalizeProfileName, profileNameError } from "~/lib/profile-name";
import { getCurrentUser } from "~/lib/session.server";

import type { Route } from "./+types/auth-linkedin";

/**
 * GET /app/auth/linkedin?name=<name>: starts "Continue with LinkedIn" to
 * claim a name. GET /app/auth/linkedin (no name): "Log in" for someone who
 * already has a profile. Remembers the name (if any) in a signed cookie,
 * then sends the browser to LinkedIn, which returns to the callback.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const raw = new URL(request.url).searchParams.get("name");
  const name = raw && !profileNameError(raw) ? normalizeProfileName(raw) : null;

  // Already signed in with a profile: nothing to connect.
  const user = await getCurrentUser(request);
  if (user?.handle) throw redirect(stepUrl(user.handle, 2));

  // Don't send someone through LinkedIn for a name they can't have.
  if (name && !(await isNameAvailable(name))) throw redirect(stepUrl(name, 1));

  const state = randomToken();
  return redirect(authorizationUrl(state), {
    headers: { "Set-Cookie": await oauthStateCookie().serialize({ state, name }) },
  });
}
