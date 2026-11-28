import { useEffect, useRef, useState, type ReactNode } from "react";

import { Icon } from "./account-ui";

/*
 * Story themes and the theme picker carousel, used by wizard step 3 and
 * /app/home. A theme's `key` is saved as the story's template_key.
 */

/** Story themes offered in step 3. `key` is what gets saved with the story. */
export const storyThemes = [
  {
    key: "broad-change",
    titleExample: "e.g. Moving every service to one shared auth library",
    briefExample: "e.g. Every team wrote its own login checks, so security fixes took weeks to reach every service. I proposed one shared library and migrated services in waves, riskiest first. We skipped a big-bang switch because two teams were mid-launch. The next critical fix shipped everywhere in a day.",
    title: "A broad spectrum change you worked on",
    icon: (
      <>
        <path d="m12 3 9 5-9 5-9-5 9-5z" />
        <path d="m3 13 9 5 9-5" />
      </>
    ),
  },
  {
    key: "business-fire",
    titleExample: "e.g. Keeping checkout alive through a payment provider outage",
    briefExample: "e.g. Our payment provider went down on our busiest sale day and orders started failing. I put a backup provider behind a flag and routed new orders to it within the hour. We held off on auto-retrying failed charges to avoid billing anyone twice. Most of the day's orders went through.",
    title: "A hair-on-fire business problem you resolved",
    icon: <path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1.2 2.6 2.2 3C11 8.5 11 5.5 12 3z" />,
  },
  {
    key: "production-issue",
    titleExample: "e.g. Tracing random 502s to an exhausted connection pool",
    briefExample: "e.g. Customers saw random 502 errors that nobody could reproduce. I lined the errors up with traffic spikes and found the database connection pool was running dry. Rather than just raising the limit, we added queueing and an alert. The errors stopped, and we now see pool pressure before users do.",
    title: "A non-trivial production issue you brought clarity on",
    icon: <path d="M3 12h4l3-7 4 14 3-7h4" />,
  },
  {
    key: "build-vs-buy",
    titleExample: "e.g. Buying a feature-flag service instead of building one",
    briefExample: "e.g. We needed feature flags across web and mobile, and the team wanted to build them. I weighed a two-month build plus upkeep against a vendor's cost and limits. We bought, but kept a thin wrapper so we could switch later. Teams were shipping behind flags within a week.",
    title: "A build vs buy decision you helped clear",
    tag: "For senior engineers",
    icon: (
      <>
        <path d="M12 4v16M7 20h10M5 8h14" />
        <path d="m5 8-3 6a3 3 0 0 0 6 0L5 8zM19 8l-3 6a3 3 0 0 0 6 0l-3-6z" />
      </>
    ),
  },
  {
    key: "error-recovery",
    titleExample: "e.g. Saving drafts locally so a failed upload never loses work",
    briefExample: "e.g. When an upload failed, people lost everything they'd typed and had to start over. I added local draft saving, automatic retries and a clear 'try again' state. We chose not to block the form while retrying, so people could keep working. Complaints about lost work all but stopped.",
    title: "An error recovery pattern you introduced that prevented dead-ends to users",
    icon: (
      <>
        <path d="M4 12a8 8 0 1 0 2.3-5.6" />
        <path d="M4 4v4h4" />
      </>
    ),
  },
  {
    key: "cost-refactor",
    titleExample: "e.g. Splitting a nightly batch job to cut compute costs",
    briefExample: "e.g. A nightly job reprocessed every record, so its cost and run time kept growing. I refactored it to handle only what had changed and split it into smaller steps. We didn't move it to a new framework, to keep the change small and easy to review. Costs dropped and deploys stopped waiting on it.",
    title: "A refactor that saved costs and helped team move faster/reduced friction",
    icon: (
      <>
        <path d="M4 7h10M4 12h16M4 17h7" />
        <path d="m15 14 3 3 3-3" />
      </>
    ),
  },
  {
    key: "adopted-suggestion",
    titleExample: "e.g. Adding contract tests between our API and mobile app",
    briefExample: "e.g. Mobile releases kept breaking because API changes slipped through unnoticed. I suggested contract tests in CI and wrote the first few as a proof of concept. My lead preferred end-to-end tests, but agreed once they saw how fast these ran. They're now required for every API change.",
    title: "A suggestion from you that your seniors adopted",
    icon: (
      <>
        <path d="M5 5h14v10H9l-4 4V5z" />
        <path d="m9 10 2 2 4-4" />
      </>
    ),
  },
  {
    key: "custom",
    titleExample: "e.g. The on-call process I redesigned for a small team",
    briefExample:
      "e.g. Start with the situation and what was at stake. Say what you decided, what you chose not to do and why. End with what happened as a result. 3–4 sentences is enough; we'll help you shape it.",
    title: "A custom theme of my own",
    icon: (
      <>
        <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
        <path d="m6.3 6.3 2.1 2.1M15.6 15.6l2.1 2.1M6.3 17.7l2.1-2.1M15.6 8.4l2.1-2.1" />
      </>
    ),
  },
] as const;

export type StoryThemeKey = (typeof storyThemes)[number]["key"];

/**
 * The theme picker: radio cards in a horizontal carousel. Native radios, so
 * arrow keys move between themes and the choice submits with a form later.
 * The track scrolls with snap points, so on phones it swipes; the arrow
 * buttons page through it on any screen. A peek of the next card shows
 * there's more.
 */
/** The example title and brief shown as placeholders for a theme. */
export function themeExamples(key: StoryThemeKey | null | undefined) {
  const theme = storyThemes.find((t) => t.key === key);
  return { title: theme?.titleExample ?? "", brief: theme?.briefExample ?? "" };
}

export function isStoryThemeKey(value: unknown): value is StoryThemeKey {
  return storyThemes.some((theme) => theme.key === value);
}

export function ThemeCarousel({
  heading,
  defaultValue,
  compact = false,
  required = false,
  id = "story-theme",
  onSelect,
}: {
  heading: ReactNode;
  /** Pre-selected theme; it's also moved to the front of the list. */
  defaultValue?: StoryThemeKey | null;
  /** Shorter cards (icon beside the title), for pages with more below. */
  compact?: boolean;
  /** Blocks the form from submitting until a theme is chosen. */
  required?: boolean;
  id?: string;
  /** Called with the theme's key whenever the selection changes. */
  onSelect?: (key: StoryThemeKey) => void;
}) {
  const themes = defaultValue
    ? [...storyThemes].sort((a, b) => Number(b.key === defaultValue) - Number(a.key === defaultValue))
    : storyThemes;
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: false });

  const updateEdges = () => {
    const el = track.current;
    if (!el) return;
    setEdges({
      atStart: el.scrollLeft <= 4,
      atEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  };

  useEffect(() => {
    // Browsers can restore a different checked radio on reload without a
    // change event; report whatever is actually selected.
    const checked = track.current?.querySelector<HTMLInputElement>("input[type=radio]:checked");
    if (checked && isStoryThemeKey(checked.value)) onSelect?.(checked.value);
    // Runs once, on mount.
  }, []);

  useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, []);

  const page = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-theme-card]");
    const step = card ? card.offsetWidth + 16 : el.clientWidth * 0.8;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * step, behavior: reduce ? "auto" : "smooth" });
  };

  // Keep the chosen card in view when arrow keys move the selection.
  const reveal = (input: HTMLInputElement) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    input.closest("[data-theme-card]")?.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "nearest",
      inline: "nearest",
    });
  };

  return (
    <div role="radiogroup" aria-labelledby={`${id}-heading`} className="min-w-0">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 id={`${id}-heading`} className="m-0 text-[17px] font-semibold text-ink">
          {heading}
        </h3>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Previous themes"
            onClick={() => page(-1)}
            disabled={edges.atStart}
            className={carouselButton}
          >
            <Icon size={18}>
              <path d="M15 6l-6 6 6 6" />
            </Icon>
          </button>
          <button
            type="button"
            aria-label="More themes"
            onClick={() => page(1)}
            disabled={edges.atEnd}
            className={carouselButton}
          >
            <Icon size={18}>
              <path d="M9 6l6 6-6 6" />
            </Icon>
          </button>
        </div>
      </div>

      {/* Bleeds to the card's edges so swiped cards slide under its padding. */}
      <div
        ref={track}
        onScroll={updateEdges}
        className="theme-track -mx-6 flex snap-x snap-mandatory scroll-px-6 gap-4 overflow-x-auto px-6 pt-1 pb-3 sm:-mx-10 sm:scroll-px-10 sm:px-10"
      >
        {themes.map((theme) => {
          const indicator = (
            <span
              aria-hidden="true"
              className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-field bg-white group-has-checked:border-pine"
            >
              <span className="size-2.5 scale-0 rounded-full bg-pine transition-transform group-has-checked:scale-100" />
            </span>
          );
          const tag = "tag" in theme && (
            <span className="self-start rounded-full border border-edge px-2.5 py-0.5 text-xs font-medium text-forest">
              {theme.tag}
            </span>
          );
          return (
            <label
              key={theme.key}
              data-theme-card
              className={`group relative flex shrink-0 cursor-pointer snap-start rounded-2xl border border-edge bg-white transition-colors hover:border-field has-checked:border-pine has-checked:bg-mist has-checked:ring-1 has-checked:ring-pine has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pine ${
                compact
                  ? "w-[88%] items-start gap-3 p-4 pr-11 sm:w-[300px]"
                  : "w-[78%] flex-col gap-4 p-5 sm:w-[260px]"
              }`}
            >
              <input
                type="radio"
                name="theme"
                value={theme.key}
                defaultChecked={theme.key === defaultValue}
                required={required}
                onChange={(e) => {
                  reveal(e.currentTarget);
                  onSelect?.(theme.key);
                }}
                className="sr-only"
              />
              {compact ? (
                <>
                  {/* Hidden on phones, where the title needs the width to stay short. */}
                  <span className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-mint text-forest sm:flex">
                    <Icon size={20}>{theme.icon}</Icon>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="text-[15px] leading-[1.35] font-semibold text-ink">{theme.title}</span>
                    {tag}
                  </span>
                  {/* In the corner, so the title gets the card's full width. */}
                  <span className="absolute top-4 right-4">{indicator}</span>
                </>
              ) : (
                <>
                  <span className="flex items-start justify-between gap-3">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-mint text-forest">
                      <Icon size={22}>{theme.icon}</Icon>
                    </span>
                    {indicator}
                  </span>
                  <span className="text-[16px] leading-[1.4] font-semibold text-ink">{theme.title}</span>
                  {tag && <span className="mt-auto">{tag}</span>}
                </>
              )}
            </label>
          );
        })}
      </div>
    </div>
  );
}

const carouselButton =
  "inline-flex size-10 cursor-pointer items-center justify-center rounded-xl border border-line bg-white text-ink transition-colors hover:bg-mist disabled:cursor-default disabled:opacity-40 disabled:hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine";

