import { LandingPage, editorialFontLinks, type Account, type LoginNotice } from "~/components/landing-page";
import { getCurrentUser } from "~/lib/session.server";

import type { Route } from "./+types/home";

// The homepage: dark brand hero with editorial typography (the design first
// tried at /app/v2). /app/v1 and /app/v2 remain as design experiments.
export const links: Route.LinksFunction = () => editorialFontLinks;

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Wikific — Standout stories from real builders" },
    {
      name: "description",
      content:
        "Share true stories of the calls you've made, get them depth-checked, and get noticed by the people who hire.",
    },
  ];
}

const loginNotices: LoginNotice[] = ["no-account", "no-profile", "cancelled", "failed"];

export async function loader({ request }: Route.LoaderArgs) {
  // The homepage must render even if the database is unreachable: a failed
  // session lookup just shows the signed-out header.
  let account: Account = null;
  try {
    const user = await getCurrentUser(request);
    account = user ? { handle: user.handle } : null;
  } catch (error) {
    console.error("Homepage session lookup failed:", error instanceof Error ? error.message : error);
  }
  const login = new URL(request.url).searchParams.get("login");
  return {
    account,
    loginNotice: loginNotices.includes(login as LoginNotice) ? (login as LoginNotice) : null,
  };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <LandingPage
      heroTheme="dark"
      typeface="editorial"
      account={loaderData.account}
      loginNotice={loaderData.loginNotice}
    />
  );
}
