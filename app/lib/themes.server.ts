import type { StoryTheme } from "~/components/story-themes";

import { db } from "./db.server";
import type { ExperienceLevel, WorkDomain } from "./profile-fields";

/*
 * Story themes from ft_story_themes, ranked for one person by their
 * experience level and work domain(s). See docs/database-design.md
 * ("Story themes").
 */

type ThemeRow = {
  key: string;
  title: string;
  tag: string | null;
  title_example: string;
  brief_example: string;
  seniorities: string[];
  domains: string[];
  sort_order: number;
  active: boolean;
};

const customKey = "custom";

function toTheme(row: ThemeRow): StoryTheme {
  return {
    key: row.key,
    title: row.title,
    tag: row.tag,
    titleExample: row.title_example,
    briefExample: row.brief_example,
    domains: row.domains,
  };
}

/**
 * The themes to offer someone, best first, ending with "A custom theme of my own".
 *
 * - Only themes that suit their experience level (all themes if it isn't set).
 * - With work domains: themes matching more of their domains first, then
 *   any-domain themes, then the rest. Without: any-domain themes first.
 * - Without either: the default order (sort_order), a balanced mix.
 * - `pinnedKey` (the theme they already chose) is always included, even if
 *   it no longer fits or was retired.
 */
export async function themesFor({
  level,
  domains,
  pinnedKey = null,
  limit = 12,
}: {
  level: ExperienceLevel | null;
  domains: readonly WorkDomain[];
  pinnedKey?: string | null;
  limit?: number;
}): Promise<StoryTheme[]> {
  const { rows } = await db().query<ThemeRow>(
    `select key, title, tag, title_example, brief_example, seniorities, domains, sort_order, active
     from ft_story_themes
     where active or key = $1
     order by sort_order`,
    [pinnedKey],
  );

  const custom = rows.find((row) => row.key === customKey && row.active);
  const candidates = rows.filter(
    (row) => row.active && row.key !== customKey && (!level || row.seniorities.includes(level)),
  );

  const personalised = Boolean(level) || domains.length > 0;
  const score = (row: ThemeRow) => {
    if (!personalised) return 0;
    if (row.domains.length === 0) return 1; // suits any domain
    return row.domains.filter((d) => domains.includes(d as WorkDomain)).length * 2;
  };
  const ranked = candidates
    .map((row) => ({ row, score: score(row) }))
    .sort((a, b) => b.score - a.score || a.row.sort_order - b.row.sort_order)
    .map(({ row }) => row);

  const room = limit - (custom ? 1 : 0);
  let chosen = ranked.slice(0, room);
  const pinned = pinnedKey ? rows.find((row) => row.key === pinnedKey) : undefined;
  if (pinned && pinned.key !== customKey && !chosen.some((row) => row.key === pinned.key)) {
    chosen = [pinned, ...chosen.slice(0, room - 1)];
  }
  return [...chosen, ...(custom ? [custom] : [])].map(toTheme);
}

/** True if `key` is a theme that can be picked for a new or edited story. */
export async function isSelectableTheme(key: unknown): Promise<boolean> {
  if (typeof key !== "string" || !key) return false;
  const { rowCount } = await db().query("select 1 from ft_story_themes where key = $1 and active", [key]);
  return rowCount === 1;
}
