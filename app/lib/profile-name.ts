/**
 * Rules for a profile name, the part after wikific.com/. Shared by the claim
 * form on the homepage (to explain what's wrong) and the /app/create-profile
 * loader (to reject a hand-edited URL).
 *
 * A name is 1–28 English letters and digits: no spaces, symbols or accented
 * letters, so it is safe in a URL as typed. Case is ignored: names are
 * stored and shown in lowercase.
 */

export const profileNameMaxLength = 28;

const allowed = /^[a-z0-9]+$/i;

/** Trims surrounding whitespace and lowercases. Check it with `profileNameError` first. */
export function normalizeProfileName(raw: string) {
  return raw.trim().toLowerCase();
}

/** Why `raw` can't be a profile name, as a sentence to show the person, or null if it can. */
export function profileNameError(raw: string): string | null {
  const name = raw.trim();
  if (!name) return "Type the name you'd like for your profile.";
  if (/\s/.test(name)) return "Names can't have spaces. Use letters and numbers only.";
  if (!allowed.test(name)) {
    // Name up to three offending characters: “@”, “.” and “!”.
    const bad = [...new Set(name.replace(/[a-z0-9]/gi, ""))].map((c) => `“${c}”`);
    const shown =
      bad.length === 1
        ? bad[0]
        : bad.length <= 3
          ? `${bad.slice(0, -1).join(", ")} and ${bad.at(-1)}`
          : `${bad.slice(0, 3).join(", ")} and the other symbols`;
    return `Remove ${shown}. Use letters and numbers only.`;
  }
  if (name.length > profileNameMaxLength) {
    return `Keep it to ${profileNameMaxLength} characters or fewer.`;
  }
  return null;
}
