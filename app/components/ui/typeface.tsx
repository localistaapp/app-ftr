import { createContext, useContext, type ReactNode } from "react";

/*
 * Shared typography and button styles for every page: the two typefaces,
 * their sizes, the type context, `buttonClass` and the small uppercase
 * label. Pages wrap their content in `<TypeContext.Provider
 * value={typefaces.editorial}>` and load the matching font links.
 */

/**
 * "classic": Source Serif 4 headlines, Inter everywhere else.
 * "editorial": Instrument Serif headlines (with italic accents), Instrument
 * Sans body text and Geist Mono buttons and labels. The font families are
 * swapped by the `.type-editorial` class in app.css; a route using this
 * typeface must load the fonts (see `editorialFontLinks`).
 */
export type Typeface = "classic" | "editorial";

/** Fonts for the "classic" typeface: Inter and Source Serif 4. */
export const classicFontLinks = [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" as const },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&display=swap",
  },
];

/** Fonts for the "editorial" typeface: Instrument Serif, Instrument Sans, Geist Mono. */
export const editorialFontLinks = [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" as const },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Instrument+Sans:wght@400..700&family=Geist+Mono:wght@400..600&display=swap",
  },
];

// Per-typeface sizes and weights. Instrument Serif comes in one weight and is
// condensed, so it is set larger and never bold.
export const typefaces = {
  classic: {
    root: "",
    display: "font-serif font-bold",
    accent: "",
    h1: "text-[36px] leading-[1.1] tracking-[-0.5px] sm:text-[60px] sm:tracking-[-1px]",
    h2: "text-[28px] leading-[1.18] sm:text-[42px]",
    closingH2: "text-[30px] leading-[1.15] sm:text-[46px]",
    cardTitle: "text-[22px] leading-[1.25] sm:text-[25px]",
    storyTitle: "text-[22px] leading-[1.3]",
    stepNumber: "text-[32px]",
    eyebrow: "text-sm font-semibold tracking-[0.08em]",
    button: {
      shape: {
        nav: "min-h-11 rounded-[10px] px-[18px] py-[11px]",
        form: "min-h-[52px] rounded-xl px-6 text-base font-semibold",
        page: "min-h-12 rounded-xl px-[22px] text-base font-semibold",
      },
      onLight: "bg-brand !text-white",
      onDark: "bg-leaf !text-brand",
    },
    field: "rounded-xl px-3.5",
    lead: "text-[17px] leading-[1.6] sm:text-xl",
    intro: "text-base sm:text-lg",
    closingLead: "text-base sm:text-[19px]",
  },
  editorial: {
    root: "type-editorial",
    display: "font-serif font-normal",
    accent: "italic",
    h1: "text-[40px] leading-[1.04] tracking-[-0.01em] sm:text-[64px] sm:leading-[1.02] sm:tracking-[-0.015em]",
    h2: "text-[34px] leading-[1.06] tracking-[-0.01em] sm:text-[56px] sm:leading-[1.04]",
    closingH2: "text-[36px] leading-[1.04] tracking-[-0.01em] sm:text-[64px] sm:leading-[1.02]",
    cardTitle: "text-[26px] leading-[1.1] sm:text-[30px]",
    storyTitle: "text-[24px] leading-[1.14] sm:text-[28px] sm:leading-[1.12]",
    stepNumber: "text-[44px] italic leading-none",
    eyebrow: "font-cta text-xs font-medium tracking-[0.16em]",
    // Glass buttons (see .glass-* in app.css) with 12px corners: pills are
    // kept for tags and badges, so actions and labels never share a shape.
    // Sentence case, semibold sans, tight tracking, roomy horizontal padding.
    button: {
      shape: {
        nav: "min-h-11 rounded-xl px-6 text-[15px] font-semibold tracking-[-0.01em]",
        form: "min-h-[52px] rounded-xl px-7 text-base font-semibold tracking-[-0.01em]",
        page: "min-h-[52px] rounded-xl px-7 text-base font-semibold tracking-[-0.01em]",
      },
      onLight: "glass-brand !text-white",
      onDark: "glass-on-dark !text-white",
    },
    field: "rounded-xl px-4",
    // Lead and intro paragraphs match the body text size (16px on phones,
    // 17px from sm up), so all paragraphs read as one voice.
    lead: "text-base leading-[1.6] sm:text-[17px]",
    intro: "text-base leading-[1.6] sm:text-[17px]",
    closingLead: "text-base leading-[1.6] sm:text-[17px]",
  },
} as const;

export type TypeStyles = (typeof typefaces)[Typeface];
export const TypeContext = createContext<TypeStyles>(typefaces.classic);
export const useType = () => useContext(TypeContext);

export const container = "mx-auto max-w-[1200px] px-6";

export type ButtonSize = keyof TypeStyles["button"]["shape"];

/** Classes for a button or button-styled link, by size and the background it sits on. */
export function buttonClass(t: TypeStyles, size: ButtonSize, surface: "light" | "dark") {
  const skin = surface === "dark" ? t.button.onDark : t.button.onLight;
  return `inline-flex cursor-pointer items-center justify-center no-underline ${t.button.shape[size]} ${skin}`;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  const t = useType();
  return <p className={`m-0 uppercase text-pine ${t.eyebrow}`}>{children}</p>;
}
