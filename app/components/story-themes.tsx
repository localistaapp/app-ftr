import { useEffect, useRef, useState, type ReactNode } from "react";

import { Icon } from "./account-ui";

/*
 * The story theme picker carousel, used by wizard step 3 and /app/home.
 * Themes come from ft_story_themes (see ~/lib/themes.server); a theme's
 * `key` is saved as the story's template_key.
 */

/** A story theme as the page needs it (rows come from ft_story_themes). */
export type StoryTheme = {
  key: string;
  title: string;
  tag: string | null;
  titleExample: string;
  briefExample: string;
  /** Work domains it suits; empty means any. Used to pick its icon. */
  domains: string[];
};

/** Hand-drawn icons for the original themes. */
const themeIcons: Record<string, ReactNode> = {
  "broad-change": (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5z" />
      <path d="m3 13 9 5 9-5" />
    </>
  ),
  "business-fire": (
    <path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1.2 2.6 2.2 3C11 8.5 11 5.5 12 3z" />
  ),
  "production-issue": <path d="M3 12h4l3-7 4 14 3-7h4" />,
  "build-vs-buy": (
    <>
      <path d="M12 4v16M7 20h10M5 8h14" />
      <path d="m5 8-3 6a3 3 0 0 0 6 0L5 8zM19 8l-3 6a3 3 0 0 0 6 0l-3-6z" />
    </>
  ),
  "error-recovery": (
    <>
      <path d="M4 12a8 8 0 1 0 2.3-5.6" />
      <path d="M4 4v4h4" />
    </>
  ),
  "cost-refactor": (
    <>
      <path d="M4 7h10M4 12h16M4 17h7" />
      <path d="m15 14 3 3 3-3" />
    </>
  ),
  "adopted-suggestion": (
    <>
      <path d="M5 5h14v10H9l-4 4V5z" />
      <path d="m9 10 2 2 4-4" />
    </>
  ),
  custom: (
    <>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      <path d="m6.3 6.3 2.1 2.1M15.6 15.6l2.1 2.1M6.3 17.7l2.1-2.1M15.6 8.4l2.1-2.1" />
    </>
  ),
};

/** Icons for every other theme, by its first work domain. */
const domainIcons: Record<string, ReactNode> = {
  backend: (
    <>
      <rect x="4" y="4" width="16" height="6" rx="1.5" />
      <rect x="4" y="14" width="16" height="6" rx="1.5" />
      <path d="M8 7h.01M8 17h.01" />
    </>
  ),
  frontend: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18M9 9v11" />
    </>
  ),
  mobile: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2" />
      <path d="M11 17h2" />
    </>
  ),
  platform: <path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-1 9H7z" />,
  data: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
    </>
  ),
  security: <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" />,
  fullstack: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5z" />
      <path d="m3 13 9 5 9-5" />
    </>
  ),
};

/** Themes that suit any domain: a lightbulb. */
const anyDomainIcon = (
  <>
    <path d="M9 18h6M10 21h4" />
    <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />
  </>
);

export function themeIcon(theme: Pick<StoryTheme, "key" | "domains">): ReactNode {
  return themeIcons[theme.key] ?? domainIcons[theme.domains[0] ?? ""] ?? anyDomainIcon;
}

export function ThemeCarousel({
  themes: offered,
  heading,
  defaultValue,
  compact = false,
  required = false,
  id = "story-theme",
  onSelect,
}: {
  /** Themes to show, best first (from the loader). */
  themes: StoryTheme[];
  heading: ReactNode;
  /** Pre-selected theme; it's also moved to the front of the list. */
  defaultValue?: string | null;
  /** Shorter cards (icon beside the title), for pages with more below. */
  compact?: boolean;
  /** Blocks the form from submitting until a theme is chosen. */
  required?: boolean;
  id?: string;
  /** Called with the theme's key whenever the selection changes. */
  onSelect?: (key: string) => void;
}) {
  const themes = defaultValue
    ? [...offered].sort((a, b) => Number(b.key === defaultValue) - Number(a.key === defaultValue))
    : offered;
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
    if (checked) onSelect?.(checked.value);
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
          const tag = theme.tag && (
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
                    <Icon size={20}>{themeIcon(theme)}</Icon>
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
                      <Icon size={22}>{themeIcon(theme)}</Icon>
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

