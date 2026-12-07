// Deletes all Wikific user data so sign-up can be tested from the beginning.
//
//   npm run db:reset-test-data
//
// Deleted: users, LinkedIn links, sessions, profiles, claimed names, stories
// (with their checks and LinkedIn shares), AI usage records and recruiter
// leads; the founding-member counter goes back to 0.
// Kept: story themes, model prices, app settings and reserved names.
//
// Only Wikific's ft_ tables are touched (the database is shared with Slimcrust).
// It shows what will be deleted and asks you to type DELETE before doing
// anything, runs in one transaction, and refuses to run when APP_ORIGIN is
// an https:// address (that is, configured as production).

import { createInterface } from "node:readline/promises";
import pg from "pg";

const { DATABASE_URL, APP_ORIGIN = "" } = process.env;

if (!DATABASE_URL) {
  console.error("DATABASE_URL is not set. Run this with: npm run db:reset-test-data");
  process.exit(1);
}
if (APP_ORIGIN.startsWith("https://")) {
  console.error(`Refusing to run: APP_ORIGIN is ${APP_ORIGIN}, which looks like production.`);
  process.exit(1);
}

const host = new URL(DATABASE_URL).hostname;
const local = ["localhost", "127.0.0.1", "::1"].includes(host);
const client = new pg.Client({
  connectionString: DATABASE_URL,
  ssl: local ? false : { rejectUnauthorized: true },
});

const countsSql = `select
  (select count(*) from ft_users)::int as users,
  (select count(*) from ft_identities)::int as linkedin_links,
  (select count(*) from ft_sessions)::int as sessions,
  (select count(*) from ft_profiles)::int as profiles,
  (select count(*) from ft_handles where status in ('active', 'retired'))::int as claimed_names,
  (select count(*) from ft_stories)::int as stories,
  (select count(*) from ft_story_checks)::int as story_checks,
  (select count(*) from ft_linkedin_shares)::int as linkedin_shares,
  (select count(*) from ft_ai_runs)::int as ai_runs,
  (select count(*) from ft_ai_spend_months)::int as ai_spend_months,
  (select count(*) from ft_recruiter_leads)::int as recruiter_leads,
  (select coalesce(string_agg(handle, ', ' order by handle), '') from ft_handles
     where status in ('active', 'retired')) as names`;

const keptSql = `select
  (select count(*) from ft_story_themes)::int as story_themes,
  (select count(*) from ft_ai_model_prices)::int as model_prices,
  (select count(*) from ft_app_settings)::int as app_settings,
  (select count(*) from ft_handles where status = 'reserved')::int as reserved_names`;

await client.connect();
try {
  const { rows: [before] } = await client.query(countsSql);
  const { rows: [kept] } = await client.query(keptSql);

  console.log(`\nDatabase host: ${host}\n`);
  console.log("Will be permanently deleted:");
  for (const [label, key] of [
    ["Users", "users"],
    ["LinkedIn links", "linkedin_links"],
    ["Sessions", "sessions"],
    ["Profiles", "profiles"],
    ["Claimed names", "claimed_names"],
    ["Stories", "stories"],
    ["Story checks", "story_checks"],
    ["LinkedIn shares", "linkedin_shares"],
    ["AI runs", "ai_runs"],
    ["AI spend months", "ai_spend_months"],
    ["Recruiter leads", "recruiter_leads"],
  ]) {
    console.log(`  ${label.padEnd(18)} ${before[key]}`);
  }
  if (before.names) console.log(`  Names freed: ${before.names}`);
  console.log("\nKept:");
  console.log(
    `  ${kept.story_themes} story themes, ${kept.model_prices} model prices, ` +
      `${kept.app_settings} app settings, ${kept.reserved_names} reserved names\n`,
  );

  const total = Object.entries(before)
    .filter(([key]) => key !== "names")
    .reduce((sum, [, value]) => sum + value, 0);
  if (total === 0) {
    console.log("Nothing to delete: there's no user data.");
  } else {
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await prompt.question("This can't be undone. Type DELETE to continue: ");
    prompt.close();
    if (answer.trim() !== "DELETE") {
      console.log("Cancelled. Nothing was deleted.");
    } else {
      await client.query("begin");
      try {
        // Profiles first (they reference claimed names), then the claimed
        // names, then users: deleting a user also deletes their LinkedIn
        // link, sessions, stories (with checks and shares) and AI counters.
        await client.query("delete from ft_profiles");
        await client.query("delete from ft_handles where status in ('active', 'retired')");
        await client.query("delete from ft_users");
        await client.query("delete from ft_ai_runs");
        await client.query("delete from ft_ai_spend_months");
        await client.query("delete from ft_recruiter_leads");
        await client.query("update ft_counters set value = 0 where name = 'founding_member'");
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
      const { rows: [after] } = await client.query(countsSql);
      console.log(`\nDone. Users now: ${after.users}, claimed names: ${after.claimed_names}, stories: ${after.stories}.`);
      console.log("Everyone is signed out. Start again from the homepage.");
    }
  }
} catch (error) {
  console.error("Reset failed; nothing was changed:", error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
