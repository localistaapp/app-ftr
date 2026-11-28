import { randomBytes } from "node:crypto";

import { sha256 } from "./crypto.server";
import { db, transaction } from "./db.server";

/*
 * Draft stories (ft_stories). The first draft is started when someone
 * finishes setup by picking a theme; /app/home then edits its title and brief.
 * The theme is stored as template_key; the brief is sections.brief.
 */

export const storyTitleMaxLength = 120;
export const storyBriefMaxLength = 1200;

export type Draft = {
  id: string;
  theme: string;
  title: string;
  brief: string;
};

/** sha256 of the story's text, recomputed on every save (see ft_stories.content_hash). */
function contentHash(title: string, sections: Record<string, string>) {
  return sha256(JSON.stringify({ title, sections }));
}

/** Drafts get a placeholder slug; the real one is chosen when the story is first published. */
function draftSlug() {
  return `draft-${randomBytes(4).toString("hex")}`;
}

/** The user's most recently edited draft that has never been published, if any. */
export async function getLatestDraft(userId: string): Promise<Draft | null> {
  const { rows } = await db().query<{ id: string; template_key: string; title: string; brief: string | null }>(
    `select id, template_key, title, sections->>'brief' as brief
     from ft_stories
     where user_id = $1 and status = 'draft' and first_published_at is null
     order by updated_at desc
     limit 1`,
    [userId],
  );
  const row = rows[0];
  return row ? { id: row.id, theme: row.template_key, title: row.title, brief: row.brief ?? "" } : null;
}

/**
 * Finishes setup: starts the first draft with the chosen theme (or changes the
 * theme of the draft they already have) and marks onboarding as finished.
 */
export async function finishSetup(userId: string, theme: string): Promise<void> {
  await transaction(async (client) => {
    const existing = await client.query<{ id: string }>(
      `select id from ft_stories
       where user_id = $1 and status = 'draft' and first_published_at is null
       order by updated_at desc limit 1
       for update`,
      [userId],
    );
    if (existing.rows[0]) {
      await client.query("update ft_stories set template_key = $2 where id = $1", [existing.rows[0].id, theme]);
    } else {
      await client.query(
        `insert into ft_stories (user_id, slug, template_key, title, sections, content_hash)
         values ($1, $2, $3, '', '{}', $4)`,
        [userId, draftSlug(), theme, contentHash("", {})],
      );
    }
    await client.query("update ft_profiles set onboarding_step = 4 where user_id = $1", [userId]);
  });
}

/** Saves the draft's theme, title and brief. Only the owner's own unpublished drafts can be changed. */
export async function saveDraft(
  userId: string,
  storyId: string,
  draft: { theme: string; title: string; brief: string },
): Promise<boolean> {
  const sections = { brief: draft.brief };
  const { rowCount } = await db().query(
    `update ft_stories
     set template_key = $3, title = $4, sections = $5, content_hash = $6
     where id = $1 and user_id = $2 and status = 'draft' and first_published_at is null`,
    [storyId, userId, draft.theme, draft.title, JSON.stringify(sections), contentHash(draft.title, sections)],
  );
  return rowCount === 1;
}
