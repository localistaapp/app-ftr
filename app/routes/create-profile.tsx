import { redirect } from "react-router";

import { ProfileWizard, stepUrl, wizardSteps, type WizardError } from "~/components/profile-wizard";
import { editorialFontLinks } from "~/components/ui/typeface";
import { claimNameForUser, isNameAvailable, saveExperience } from "~/lib/accounts.server";
import { isExperienceLevel, parseWorkDomains } from "~/lib/profile-fields";
import { normalizeProfileName, profileNameError } from "~/lib/profile-name";
import { getCurrentUser } from "~/lib/session.server";
import { finishSetup } from "~/lib/stories.server";
import { isSelectableTheme, themesFor } from "~/lib/themes.server";

import type { Route } from "./+types/create-profile";

export const links: Route.LinksFunction = () => editorialFontLinks;

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Create your profile — Wikific" },
    { name: "robots", content: "noindex" },
  ];
}

const wizardErrors: WizardError[] = ["cancelled", "failed", "taken"];

/**
 * /app/create-profile?name=<url-encoded name>&step=<1–3>. Reached from the
 * homepage's "Claim your profile" confirmation.
 *
 * - Signed in with a profile: always shows their own name, whatever the URL says.
 * - Otherwise: the name from the URL (invalid → home), and only step 1, which
 *   connects LinkedIn and claims the name. Steps 2–3 need a profile.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams;
  const user = await getCurrentUser(request);
  // Setup is a one-time flow: once it's finished, home is /app/home.
  if (user?.setupDone) throw redirect("/app/home");

  let name: string;
  if (user?.handle) {
    name = user.handle;
  } else {
    // A name the claim form wouldn't accept (edited into the URL by hand)
    // goes back to the homepage to choose again.
    const raw = params.get("name") ?? "";
    if (profileNameError(raw)) throw redirect("/");
    name = normalizeProfileName(raw);
  }

  const hasProfile = Boolean(user?.handle);
  const requestedStep = Number(params.get("step"));
  const step =
    hasProfile && Number.isInteger(requestedStep) && requestedStep >= 1 && requestedStep <= wizardSteps.length
      ? requestedStep
      : 1;
  const error = params.get("error");

  return {
    name,
    step,
    hasProfile,
    nameAvailable: hasProfile || (await isNameAvailable(name)),
    error: wizardErrors.includes(error as WizardError) ? (error as WizardError) : null,
    user: user ? { displayName: user.displayName, avatarUrl: user.avatarUrl } : null,
    experienceLevel: user?.experienceLevel ?? null,
    workDomains: user?.workDomains ?? [],
    // Only step 3 shows themes.
    themes:
      step === 3 && user
        ? await themesFor({ level: user.experienceLevel, domains: user.workDomains })
        : [],
  };
}

/**
 * intent=details (step 2): saves experience level and work domain(s), then
 * goes to step 3. intent=finish (step 3): saves the chosen theme as the first draft, finishes
 * setup and opens /app/home with the welcome. intent=claim (step 1): claims
 * the name for a signed-in user whose first choice was taken.
 */
export async function action({ request }: Route.ActionArgs) {
  const user = await getCurrentUser(request);
  if (!user) throw redirect("/");
  const form = await request.formData();

  if (form.get("intent") === "details") {
    if (!user.handle) throw redirect("/");
    const level = form.get("experienceLevel");
    await saveExperience(
      user.id,
      isExperienceLevel(level) ? level : null,
      parseWorkDomains(form.getAll("workDomains")),
    );
    throw redirect(stepUrl(user.handle, 3));
  }

  if (form.get("intent") === "finish") {
    if (!user.handle) throw redirect("/");
    const theme = form.get("theme");
    if (!(await isSelectableTheme(theme))) throw redirect(stepUrl(user.handle, 3));
    await finishSetup(user.id, String(theme));
    throw redirect("/app/home?welcome=1");
  }

  const raw = String(form.get("name") ?? "");
  if (profileNameError(raw)) throw redirect("/");
  const name = normalizeProfileName(raw);

  const result = await claimNameForUser(user.id, name);
  if (result === "taken") throw redirect(`${stepUrl(name, 1)}&error=taken`);
  throw redirect(stepUrl(result === "has-profile" ? (user.handle ?? name) : name, 2));
}

export default function CreateProfile({ loaderData }: Route.ComponentProps) {
  return <ProfileWizard {...loaderData} />;
}
