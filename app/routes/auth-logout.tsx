import { redirect } from "react-router";

import { destroySession } from "~/lib/session.server";

import type { Route } from "./+types/auth-logout";

/** POST /app/auth/logout: ends this browser's session and goes home. */
export async function action({ request }: Route.ActionArgs) {
  return redirect("/", { headers: { "Set-Cookie": await destroySession(request) } });
}

/** A plain visit to the URL doesn't sign anyone out; it just goes home. */
export function loader() {
  return redirect("/");
}
