/*
 * Experience level and work domain(s): optional profile fields set in wizard
 * step 2 and used to pick story themes. Shared by the page (labels) and the
 * server (validation). In the database they're ft_profiles.seniority and
 * ft_profiles.domains (and ft_story_themes.seniorities / domains).
 */

export const experienceLevels = [
  { value: "early", label: "Early career", hint: "0–2 years" },
  { value: "mid", label: "Mid-level", hint: "2–5 years" },
  { value: "senior", label: "Senior", hint: "5–8 years" },
  { value: "staff", label: "Staff / Lead", hint: "8+ years" },
] as const;

export type ExperienceLevel = (typeof experienceLevels)[number]["value"];

export const workDomains = [
  { value: "backend", label: "Backend" },
  { value: "frontend", label: "Frontend" },
  { value: "mobile", label: "Mobile" },
  { value: "platform", label: "Platform & infra" },
  { value: "data", label: "Data & ML" },
  { value: "security", label: "Security" },
  { value: "fullstack", label: "Full stack" },
] as const;

export type WorkDomain = (typeof workDomains)[number]["value"];

export const maxWorkDomains = 3;

export function isExperienceLevel(value: unknown): value is ExperienceLevel {
  return experienceLevels.some((level) => level.value === value);
}

export function isWorkDomain(value: unknown): value is WorkDomain {
  return workDomains.some((domain) => domain.value === value);
}

/** Valid, de-duplicated domains from form values, at most three. */
export function parseWorkDomains(values: unknown[]): WorkDomain[] {
  return [...new Set(values.filter(isWorkDomain))].slice(0, maxWorkDomains);
}

/** e.g. "Senior · Backend, Platform & infra", or "" when neither is set. */
export function describeExperience(level: ExperienceLevel | null, domains: readonly WorkDomain[]) {
  const levelLabel = experienceLevels.find((l) => l.value === level)?.label;
  const domainLabels = domains.map((d) => workDomains.find((w) => w.value === d)?.label).filter(Boolean);
  return [levelLabel, domainLabels.join(", ")].filter(Boolean).join(" · ");
}
