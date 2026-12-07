import { redirect } from "react-router";

import { stepUrl } from "~/components/profile-wizard";
import { StoryHome } from "~/components/story-home";
import { editorialFontLinks } from "~/components/ui/typeface";
import { saveExperience } from "~/lib/accounts.server";
import { isExperienceLevel, parseWorkDomains } from "~/lib/profile-fields";
import { getCurrentUser } from "~/lib/session.server";
import { isSelectableTheme, themesFor } from "~/lib/themes.server";
import {
  finishSetup,
  getLatestDraft,
  saveDraft,
  storyBriefMaxLength,
  storyTitleMaxLength,
} from "~/lib/stories.server";

import type { Route } from "./+types/app-home";

export const links: Route.LinksFunction = () => editorialFontLinks;

export function meta({}: Route.MetaArgs) {
  return [{ title: "Your forté — Wikific" }, { name: "robots", content: "noindex" }];
}

/** Only signed-in people who finished setup; everyone else goes where they belong. */
async function requireSetUpUser(request: Request) {
  const user = await getCurrentUser(request);
  if (!user?.handle) throw redirect("/");
  if (!user.setupDone) throw redirect(stepUrl(user.handle, 2));
  return { ...user, handle: user.handle };
}

/** "sampath kumar" → "Sampath". */
function firstNameOf(displayName: string) {
  const first = displayName.trim().split(/\s+/)[0] ?? "";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireSetUpUser(request);
  const params = new URL(request.url).searchParams;
  const draft = await getLatestDraft(user.id);
  return {
    firstName: firstNameOf(user.displayName),
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    handle: user.handle,
    welcome: params.get("welcome") === "1",
    saved: params.get("saved") === "1",
    draft,
    experienceLevel: user.experienceLevel,
    workDomains: user.workDomains,
    themes: await themesFor({
      level: user.experienceLevel,
      domains: user.workDomains,
      pinnedKey: draft?.theme ?? null,
    }),
    titleMaxLength: storyTitleMaxLength,
    briefMaxLength: storyBriefMaxLength,
  };
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Saves the draft's theme, title and brief, or (intent=experience) the experience fields. */
export async function action({ request }: Route.ActionArgs) {
  const user = await requireSetUpUser(request);
  const form = await request.formData();

  // The "Your experience" dialog: re-picks the themes shown.
  if (form.get("intent") === "experience") {
    const level = form.get("experienceLevel");
    await saveExperience(
      user.id,
      isExperienceLevel(level) ? level : null,
      parseWorkDomains(form.getAll("workDomains")),
    );
    throw redirect("/app/home");
  }

  const theme = form.get("theme");
  if (!(await isSelectableTheme(theme))) throw redirect("/app/home");
  const themeKey = String(theme);
  const title = String(form.get("title") ?? "").trim().slice(0, storyTitleMaxLength);
  const brief = String(form.get("brief") ?? "").trim().slice(0, storyBriefMaxLength);

  let storyId = String(form.get("storyId") ?? "");
  if (!uuid.test(storyId)) {
    // No draft yet (e.g. their earlier draft was published): start one.
    await finishSetup(user.id, themeKey);
    storyId = (await getLatestDraft(user.id))?.id ?? "";
  }
  await saveDraft(user.id, storyId, { theme: themeKey, title, brief });
  throw redirect("/app/home?saved=1");
}

export default function AppHome({ loaderData }: Route.ComponentProps) {
  return <StoryHome {...loaderData} />;
}
