import { redirect } from "react-router";

import { ProfileWizard, wizardSteps } from "~/components/profile-wizard";
import { editorialFontLinks } from "~/components/ui/typeface";
import { normalizeProfileName, profileNameError } from "~/lib/profile-name";

import type { Route } from "./+types/create-profile";

export const links: Route.LinksFunction = () => editorialFontLinks;

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Create your profile — Forte" },
    { name: "robots", content: "noindex" },
  ];
}

/**
 * /create-profile?name=<url-encoded name>&step=<1–3>. Reached from the
 * homepage's "Claim your profile" confirmation. A missing or invalid name
 * (see ~/lib/profile-name) goes back home; a missing or bad step is step 1.
 */
export function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams;
  const raw = params.get("name") ?? "";
  // A name the claim form wouldn't accept (edited into the URL by hand)
  // goes back to the homepage to choose again.
  if (profileNameError(raw)) throw redirect("/");
  const name = normalizeProfileName(raw);
  const step = Number(params.get("step"));
  return {
    name,
    step: Number.isInteger(step) && step >= 1 && step <= wizardSteps.length ? step : 1,
  };
}

export default function CreateProfile({ loaderData }: Route.ComponentProps) {
  return <ProfileWizard name={loaderData.name} step={loaderData.step} />;
}
