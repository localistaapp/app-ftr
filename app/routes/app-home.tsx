import { redirect } from "react-router";

import { stepUrl } from "~/components/profile-wizard";
import { StoryHome } from "~/components/story-home";
import { isStoryThemeKey } from "~/components/story-themes";
import { editorialFontLinks } from "~/components/ui/typeface";
import { getCurrentUser } from "~/lib/session.server";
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
  return [{ title: "Your forté — Forte" }, { name: "robots", content: "noindex" }];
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
    draft: draft && { ...draft, theme: isStoryThemeKey(draft.theme) ? draft.theme : null },
    titleMaxLength: storyTitleMaxLength,
    briefMaxLength: storyBriefMaxLength,
  };
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Saves the draft's theme, title and brief. */
export async function action({ request }: Route.ActionArgs) {
  const user = await requireSetUpUser(request);
  const form = await request.formData();
  const theme = form.get("theme");
  if (!isStoryThemeKey(theme)) throw redirect("/app/home");
  const title = String(form.get("title") ?? "").trim().slice(0, storyTitleMaxLength);
  const brief = String(form.get("brief") ?? "").trim().slice(0, storyBriefMaxLength);

  let storyId = String(form.get("storyId") ?? "");
  if (!uuid.test(storyId)) {
    // No draft yet (e.g. their earlier draft was published): start one.
    await finishSetup(user.id, theme);
    storyId = (await getLatestDraft(user.id))?.id ?? "";
  }
  await saveDraft(user.id, storyId, { theme, title, brief });
  throw redirect("/app/home?saved=1");
}

export default function AppHome({ loaderData }: Route.ComponentProps) {
  return <StoryHome {...loaderData} />;
}
