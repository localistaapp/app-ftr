import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { useNavigate } from "react-router";

import { normalizeProfileName, profileNameError, profileNameMaxLength } from "~/lib/profile-name";

import { stepUrl } from "./profile-wizard";
import {
  Eyebrow,
  TypeContext,
  buttonClass,
  container,
  typefaces,
  useType,
  type Typeface,
} from "./ui/typeface";

export { classicFontLinks, editorialFontLinks, type Typeface } from "./ui/typeface";

/**
 * "light": the original design, a pale hero.
 * "dark": hero (and the "A Wikific story" card) on the brand colour, with
 * light text, light buttons and a quieter background animation.
 */
export type HeroTheme = "light" | "dark";

function SectionHeading({ children }: { children: ReactNode }) {
  const t = useType();
  return <h2 className={`m-0 text-forest ${t.display} ${t.h2}`}>{children}</h2>;
}

// Example profile names cycled in the empty username field: mostly Indian
// first names, with a few common elsewhere too.
const exampleNames = [
  "vishal",
  "arpita",
  "rahul",
  "sandra",
  "jennifer",
  "vivek",
  "ananya",
  "karthik",
  "priya",
  "daniel",
  "sneha",
  "arjun",
] as const;

// Career paths cycled in the hero headline ("Fact-checked ___ stories").
// The first one is what shows on load and with reduced motion.
const headlineTracks = ["engineering", "design", "product"] as const;
// The `wordSlot` keyframes in app.css give each word 1/3 of the cycle.
const exactlyThreeTracks: (typeof headlineTracks)["length"] extends 3 ? true : never = true;
void exactlyThreeTracks;

function WordRotator({ words }: { words: readonly string[] }) {
  return (
    <span className="word-rotator align-baseline">
      {words.map((word, i) => (
        <span key={word} style={{ "--i": i } as CSSProperties}>
          {word}
        </span>
      ))}
    </span>
  );
}

// People for the avatar stack under the hero CTA. Each has an AI-generated
// face photo in public/avatars/ (square, at least 144×144, face centred) and
// an illustrated stand-in drawn on a 40×40 grid underneath it. The photo is
// layered on top, so the illustration shows until the photo file exists or
// if it fails to load. Skin tones lean South Asian.
type AvatarSpec = {
  photo: string;
  bg: string;
  shirt: string;
  skin: string;
  hair: string;
  style: "short" | "long" | "bun" | "beard" | "glasses";
};

const avatars: AvatarSpec[] = [
  { photo: "/avatars/face-1.jpg", bg: "#DCE8DF", shirt: "#2F5D50", skin: "#A86B45", hair: "#1E1915", style: "short" },
  { photo: "/avatars/face-2.jpg", bg: "#F2E4D3", shirt: "#C97B4A", skin: "#C68A5E", hair: "#2A1D16", style: "long" },
  { photo: "/avatars/face-3.jpg", bg: "#D9E3EC", shirt: "#5B6F8A", skin: "#8D5A3B", hair: "#16120F", style: "beard" },
  { photo: "/avatars/face-4.jpg", bg: "#EADCE6", shirt: "#7A5577", skin: "#E0B28C", hair: "#3A2A20", style: "bun" },
  { photo: "/avatars/face-5.jpg", bg: "#E6F0E8", shirt: "#3B4A41", skin: "#7A4A2E", hair: "#1B1512", style: "glasses" },
];

function Avatar({ bg, shirt, skin, hair, style }: Omit<AvatarSpec, "photo">) {
  return (
    <svg viewBox="0 0 40 40" className="block size-full">
      <rect width="40" height="40" fill={bg} />
      {/* Long hair falls behind the shoulders, so it's drawn first */}
      {style === "long" && <path d="M11.5 18c0-6.5 3.8-10.5 8.5-10.5s8.5 4 8.5 10.5v11h-17z" fill={hair} />}
      <path d="M5 40c0-8.5 6.7-13.5 15-13.5S35 31.5 35 40z" fill={shirt} />
      <rect x="17" y="21" width="6" height="7" rx="3" fill={skin} />
      <circle cx="20" cy="17" r="7.2" fill={skin} />
      {style === "bun" && <circle cx="20" cy="8.2" r="3.4" fill={hair} />}
      {style !== "long" && (
        <path d="M12.6 16.5c-.3-5.3 3-8.8 7.4-8.8s7.7 3.5 7.4 8.8c-1.3-2.3-3.8-3.7-7.4-3.7s-6.1 1.4-7.4 3.7z" fill={hair} />
      )}
      {style === "long" && <path d="M12.8 16c.6-4.6 3.4-7.4 7.2-7.4s6.6 2.8 7.2 7.4c-2-1.9-4.4-2.9-7.2-2.9S14.8 14.1 12.8 16z" fill={hair} />}
      {style === "beard" && <path d="M13.3 18.5c.7 4.6 3.3 6.9 6.7 6.9s6-2.3 6.7-6.9c-1.5 1.7-3.8 2.6-6.7 2.6s-5.2-.9-6.7-2.6z" fill={hair} />}
      {style === "glasses" && (
        <g fill="none" stroke="#1B1512" strokeWidth="1.1">
          <circle cx="17.2" cy="17.6" r="2.3" />
          <circle cx="22.8" cy="17.6" r="2.3" />
          <path d="M19.5 17.6h1" />
        </g>
      )}
    </svg>
  );
}

// Uneven horizontal overlaps (14px, 6px, 16px, 8px), one per avatar, so the
// row looks casually staggered rather than machine-even. All sit on one line.
const avatarStagger = ["", "-ml-3.5", "-ml-1.5", "-ml-4", "-ml-2"];

/** Five overlapping round avatars: a hint that lots of builders are here. */
function AvatarStack({ ring }: { ring: string }) {
  return (
    <div className="flex shrink-0" aria-hidden="true">
      {avatars.map((a, i) => (
        <span
          key={i}
          className={`relative size-9 overflow-hidden rounded-full ring-[3px] ${ring} ${avatarStagger[i] ?? "-ml-2.5"}`}
        >
          <Avatar {...a} />
          {/* A background image (not <img>) so a missing photo shows nothing
              rather than a broken-image icon, revealing the illustration. */}
          <span
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${a.photo})` }}
          />
        </span>
      ))}
    </div>
  );
}

// Typing effect timings, in ms. Typing is quick but not instant; erasing is
// faster still, like holding backspace.
const typing = { perChar: 70, jitter: 40, hold: 1200, perErase: 32, pause: 260 };

/**
 * Example names "typed" into the empty username field: each name is typed
 * out letter by letter, held, erased, then the next one is typed. Starts
 * with the first name fully shown, so the server render matches. With
 * reduced motion it just shows the first name. Hidden by CSS as soon as the
 * person types (see `.name-rotator` in app.css).
 */
function NameRotator() {
  const [text, setText] = useState<string>(exampleNames[0]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let index = 0;
    let shown: string = exampleNames[0];
    let timer: ReturnType<typeof setTimeout>;

    const erase = () => {
      shown = shown.slice(0, -1);
      setText(shown);
      if (shown.length > 0) timer = setTimeout(erase, typing.perErase);
      else {
        index = (index + 1) % exampleNames.length;
        timer = setTimeout(type, typing.pause);
      }
    };
    const type = () => {
      const target = exampleNames[index];
      shown = target.slice(0, shown.length + 1);
      setText(shown);
      if (shown.length < target.length) {
        timer = setTimeout(type, typing.perChar + Math.random() * typing.jitter);
      } else timer = setTimeout(erase, typing.hold);
    };

    timer = setTimeout(erase, typing.hold);
    return () => clearTimeout(timer);
  }, []);

  return (
    <span
      aria-hidden="true"
      className="name-rotator pointer-events-none absolute inset-0 flex items-center overflow-hidden px-0.5 text-base whitespace-pre text-muted"
    >
      {text}
      <span className="typing-caret" />
    </span>
  );
}

function NameClaimForm({
  id,
  variant,
  centered = false,
}: {
  id: string;
  /** The background the form sits on. */
  variant: "light" | "dark";
  centered?: boolean;
}) {
  const dark = variant === "dark";
  const t = useType();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const confirm = useRef<HTMLDialogElement>(null);
  const errorId = `${id}-error`;
  return (
    <>
      <form
        noValidate
        className={`flex w-full max-w-[560px] flex-wrap items-start gap-3 ${centered ? "justify-center" : ""}`}
        onSubmit={(e) => {
          e.preventDefault();
          const value = input.current?.value ?? "";
          const problem = profileNameError(value);
          if (problem) {
            setError(problem);
            input.current?.focus();
            return;
          }
          setName(normalizeProfileName(value));
          confirm.current?.showModal();
        }}
      >
        <label htmlFor={id} className="sr-only">
          Choose your profile name
        </label>
        <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-2">
          <div
            className={`flex min-h-[52px] items-center bg-white ${t.field} ${
              dark
                ? error
                  ? "ring-2 ring-alert-on-dark"
                  : ""
                : error
                  ? "border border-alert ring-1 ring-alert"
                  : "border border-field"
            }`}
          >
            <span className="text-base text-muted">wikific.com/</span>
            <div className="relative flex min-w-0 flex-1 self-stretch">
              {/* The real placeholder stays for screen readers but is invisible;
                  the animated names show in its place until something is typed. */}
              <input
                ref={input}
                id={id}
                type="text"
                placeholder="yourname"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={profileNameMaxLength}
                aria-invalid={error ? true : undefined}
                aria-describedby={errorId}
                onChange={(e) => {
                  // Once an error is showing, keep it current as they fix it.
                  if (error) setError(profileNameError(e.target.value));
                }}
                className="min-w-0 flex-1 bg-transparent px-0.5 py-3.5 text-base text-ink outline-none placeholder:text-transparent"
              />
              {!error && <NameRotator />}
            </div>
          </div>
          <p
            id={errorId}
            aria-live="polite"
            className={`m-0 flex items-start gap-1.5 text-left leading-[1.4] text-[15px] font-medium ${
              dark ? "text-alert-on-dark" : "text-alert"
            } ${error ? "" : "hidden"}`}
          >
            {error && (
              <>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  aria-hidden="true"
                  className="mt-[2px] shrink-0"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7.5v5.5M12 16.5h.01" />
                </svg>
                {error}
              </>
            )}
          </p>
        </div>
        <button
          type="submit"
          className={`w-full sm:w-auto ${buttonClass(t, "form", variant)}`}
        >
          Claim your profile
        </button>
      </form>
      <ConfirmProfileDialog ref={confirm} id={`${id}-confirm`} name={name} />
    </>
  );
}

/**
 * Asks the person to confirm their profile URL before creating it. A native
 * modal <dialog> (focus trap, Escape to cancel, inert page) inside a
 * translucent glass frame. Continue is focused by default.
 */
function ConfirmProfileDialog({
  ref,
  id,
  name,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  id: string;
  name: string;
}) {
  const t = useType();
  const navigate = useNavigate();
  const titleId = `${id}-title`;
  const descId = `${id}-desc`;
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="confirm-dialog glass-frame m-auto w-[min(100%-32px,480px)] max-w-none rounded-[28px] p-2 text-ink backdrop:bg-forest/40 backdrop:backdrop-blur-[2px]"
      // Clicking the dimmed backdrop (the dialog element itself) cancels.
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close("cancel");
      }}
      onClose={(e) => {
        if (e.currentTarget.returnValue === "continue") navigate(stepUrl(name, 1));
      }}
    >
      <form method="dialog" className="flex flex-col gap-5 rounded-[20px] bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-3">
          <Eyebrow>Almost there</Eyebrow>
          <h2 id={titleId} className={`m-0 text-forest ${t.display} ${t.cardTitle}`}>
            Create your <span className={t.accent}>Wikific profile?</span>
          </h2>
          <p id={descId} className="m-0 text-body">
            You will now be creating your Wikific profile with the URL
          </p>
          <p className="m-0 rounded-xl border border-edge bg-mist px-4 py-3 text-base break-all">
            <span className="text-muted">wikific.com/</span>
            <span className="font-semibold text-forest">{name}</span>
          </p>
          <p className="m-0 text-[15px] text-muted">Do you want to continue?</p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <button
            value="cancel"
            className="inline-flex min-h-[52px] cursor-pointer items-center justify-center rounded-xl px-6 text-base font-semibold tracking-[-0.01em] text-forest transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            Cancel
          </button>
          <button
            value="continue"
            autoFocus
            className={`w-full sm:w-auto ${buttonClass(t, "form", "light")}`}
          >
            Continue
          </button>
        </div>
      </form>
    </dialog>
  );
}

function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

const dot = (path: string, duration: string, delay?: string): CSSProperties => ({
  offsetPath: `path('${path}')`,
  animationDuration: duration,
  animationDelay: delay,
});

// Background animation colours per theme. On the dark hero everything is
// white at low opacity, and the node dots are hollow (filled with the
// background colour) so they don't read as bright spots.
const backdrop = {
  light: {
    line: "stroke-pine",
    node: "fill-mist stroke-pine",
    dot: "fill-pine",
    tag: "fill-forest",
    mobile: { line: 0.07, node: 0.1, dot: 0.12 },
    desktop: { line: 0.15, node: 0.22, dot: 0.28 },
  },
  dark: {
    line: "stroke-white",
    node: "fill-brand stroke-white",
    dot: "fill-white",
    tag: "fill-leaf fx-tag-soft",
    mobile: { line: 0.06, node: 0.08, dot: 0.1 },
    desktop: { line: 0.1, node: 0.14, dot: 0.12 },
  },
} as const;

// Captions for the light hero sit among the branches. On the dark hero they
// are brighter relative to the background, so they move into the bottom
// padding band, below the content and inside the area visible at any width.
const tags = {
  light: [
    { x: 430, y: 512, delay: "0s", text: "trade-off: safety over speed" },
    { x: 672, y: 442, delay: "3s", text: "rejected: full rewrite" },
    { x: 930, y: 592, delay: "6s", text: "merged ✓" },
    { x: 1150, y: 522, delay: "4.5s", text: "rollback plan ready" },
    { x: 96, y: 592, delay: "1.5s", text: "why, not just what" },
  ],
  dark: [
    { x: 420, y: 652, delay: "1.5s", text: "why, not just what" },
    { x: 640, y: 652, delay: "0s", text: "trade-off: safety over speed" },
    { x: 930, y: 652, delay: "6s", text: "merged ✓" },
  ],
};

function HeroBackdrop({ theme }: { theme: HeroTheme }) {
  const c = backdrop[theme];
  const m1 = "M80 0 V1100";
  const m2 = "M80 140 C80 200 40 200 40 260 V500 C40 560 80 560 80 620";
  const m3 = "M80 700 C80 760 44 760 44 820 V940 C44 1000 80 1000 80 1060";
  const d1 = "M0 610 H1440";
  const d2 = "M300 610 C360 610 360 530 420 530 H860 C920 530 920 610 980 610";
  const d3 = "M560 530 C610 530 610 460 660 460 H780";
  const d4 = "M1060 610 C1110 610 1110 540 1160 540 H1440";

  return (
    <>
      {/* Phone: a single vertical branch on the right edge */}
      <svg
        aria-hidden="true"
        viewBox="0 0 110 1100"
        preserveAspectRatio="xMidYMin slice"
        className="absolute top-0 right-0 block h-full w-[110px] min-[761px]:hidden"
      >
        <g fill="none" className={c.line} strokeOpacity={c.mobile.line} strokeWidth="2" strokeLinecap="round">
          <path className="fx-branch" d={m1} />
          <path className="fx-branch" d={m2} style={{ animationDelay: "0.5s" }} />
          <path className="fx-branch" d={m3} style={{ animationDelay: "1s" }} />
        </g>
        <g className={c.node} strokeOpacity={c.mobile.node} strokeWidth="2">
          {[[80, 80], [40, 330], [40, 450], [80, 620], [44, 880], [80, 1060]].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="5" />
          ))}
        </g>
        <g className={c.dot} fillOpacity={c.mobile.dot}>
          <circle className="fx-dot" r="3.5" style={dot(m1, "22s")} />
          <circle className="fx-dot" r="3.5" style={dot(m2, "12s", "-2s")} />
          <circle className="fx-dot" r="3.5" style={dot(m3, "11s", "-4s")} />
        </g>
      </svg>

      {/* Desktop: branching git-style lines along the bottom */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 680"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 hidden h-full w-full min-[761px]:block"
      >
        <g fill="none" className={c.line} strokeOpacity={c.desktop.line} strokeWidth="2" strokeLinecap="round">
          <path className="fx-branch" d={d1} />
          <path className="fx-branch" d={d2} style={{ animationDelay: "0.6s" }} />
          <path className="fx-branch" d={d3} style={{ animationDelay: "1.2s" }} />
          <path className="fx-branch" d={d4} style={{ animationDelay: "0.9s" }} />
          <path d="M1300 70 L1276 94 L1300 118 M1340 70 L1364 94 L1340 118 M1328 64 L1312 124" />
        </g>
        <g className={c.node} strokeOpacity={c.desktop.node} strokeWidth="2">
          {[[120, 610], [300, 610], [520, 530], [700, 530], [780, 460], [980, 610], [1160, 540], [1320, 540], [1220, 610]].map(
            ([cx, cy]) => (
              <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="6" />
            ),
          )}
        </g>
        <g className={c.dot} fillOpacity={c.desktop.dot}>
          <circle className="fx-dot" r="4.5" style={dot(d1, "16s")} />
          <circle className="fx-dot" r="4.5" style={dot(d1, "16s", "-8s")} />
          <circle className="fx-dot" r="4.5" style={dot(d2, "9s", "-3s")} />
          <circle className="fx-dot" r="4.5" style={dot(d3, "6s", "-1s")} />
          <circle className="fx-dot" r="4.5" style={dot(d4, "8s", "-5s")} />
        </g>
        <g fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="15">
          {tags[theme].map((t) => (
            <text
              key={t.text}
              className={`fx-tag ${c.tag}`}
              x={t.x}
              y={t.y}
              style={{ animationDelay: t.delay }}
            >
              {t.text}
            </text>
          ))}
        </g>
      </svg>
    </>
  );
}

const steps = [
  {
    title: "Write a short story",
    body: "A real call you made: the trade-off, what you rejected, what happened next. Themes help you start: a rewrite you talked the team out of, a build vs buy call, a production issue you untangled.",
  },
  {
    title: "Get depth-checked",
    body: "A quick questionnaire asks the follow-ups a sharp engineer would. Answers are scored on substance, not polish. AI checks your story. It never writes it.",
  },
  {
    title: "Share and get found",
    body: "Your profile lives at wikific.com/yourname. Share stories to LinkedIn in your own words, add the badge to your README, and let recruiters find you by the calls you've made.",
  },
];

// Sample stories: fictional, and like real ones they name no company and
// give no exact figures. Tags are story themes from ft_story_themes.
const stories = [
  {
    tag: "A rewrite you talked the team out of",
    title: "Fixing the billing service instead of rewriting it",
    body: "The team wanted a fresh start; the bug history pointed at two modules. What we rewrote, what we left alone, and why it shipped in weeks.",
    meta: "Backend · Trade-off · Depth-checked",
  },
  {
    tag: "A build vs buy decision",
    title: "Buying feature flags, with an exit plan",
    body: "A build plus years of upkeep against a vendor's limits, and the thin wrapper that kept us free to switch later.",
    meta: "Platform · Build vs buy · Depth-checked",
  },
  {
    tag: "A bug that changed how I write code",
    title: "The clock change that sent reminders an hour early",
    body: "A timezone assumption, a quiet Sunday incident, and why every time we store is now in UTC.",
    meta: "Mobile · Reliability · Depth-checked",
  },
];

const trust = [
  {
    title: "Confidential by default",
    body: "Company names, internal systems and exact numbers are hidden before anything is published.",
  },
  {
    title: "Human-written, always",
    body: "Wikific never writes your stories or posts for you. Nothing is shared without your tap.",
  },
  {
    title: "A badge that means something",
    body: "Depth checks are free and earned, never bought. Every badge links back to a page anyone can verify.",
  },
  {
    title: "You choose who sees it",
    body: "Keep your profile public, make it private, or share it only by link. Switch any time.",
  },
];

const recruiterResults = [
  {
    title: "Pulling billing out of the monolith, and nothing else",
    meta: "Senior engineer · Bengaluru · 3 stories",
  },
  {
    title: "Making search match what people actually meant",
    meta: "Staff engineer · Remote · 5 stories",
  },
];

const navLinks = [
  { href: "#how", label: "How it works" },
  { href: "#stories", label: "Stories" },
  { href: "#recruiters", label: "For recruiters" },
  { href: "#trust", label: "Trust" },
];

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 6h16M4 12h10M4 18h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

const iconButton =
  "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-white text-ink transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine";

/**
 * Header. From md (768px) up: inline nav links and the CTA. Below that: the
 * logo and a menu button that opens a slide-in panel from the right.
 * The panel is a native modal <dialog>, which brings focus trapping, Escape
 * to close and inert page content for free.
 */
/** Who's visiting the homepage: null when signed out. */
export type Account = { handle: string | null } | null;

/** Header link for accounts: Log in when signed out, My profile once they have one. */
function accountLink(account: Account) {
  if (!account) return { href: "/app/auth/linkedin", label: "Log in" };
  // /app/home sends anyone who hasn't finished setup back to the wizard.
  if (account.handle) return { href: "/app/home", label: "My profile" };
  return null; // signed in without a profile yet: the claim form is the next step
}

function SiteHeader({ account }: { account: Account }) {
  const accountNav = accountLink(account);
  const t = useType();
  const menu = useRef<HTMLDialogElement>(null);
  const open = () => menu.current?.showModal();
  const close = () => menu.current?.close();

  return (
    <header className="border-b border-line bg-white">
      <div className={`${container} flex items-center justify-between gap-4 py-3 md:py-[18px]`}>
        <a href="#top" className="flex items-center no-underline">
          <img src="/wikific-logo.png" alt="Wikific" className="block h-9 w-auto md:h-11" />
        </a>

        <nav aria-label="Main" className="hidden items-center gap-7 text-[15px] font-medium md:flex">
          {navLinks.map((l) => (
            <a key={l.href} href={l.href} className="no-underline !text-body">
              {l.label}
            </a>
          ))}
          {accountNav && (
            <a href={accountNav.href} className="no-underline !text-forest font-semibold">
              {accountNav.label}
            </a>
          )}
          <a href="#claim" className={buttonClass(t, "nav", "light")}>
            Claim your profile
          </a>
        </nav>

        <button
          type="button"
          className={`${iconButton} md:hidden`}
          aria-label="Open menu"
          aria-haspopup="dialog"
          onClick={open}
        >
          <MenuIcon />
        </button>
      </div>

      <dialog
        ref={menu}
        aria-label="Menu"
        className="mobile-menu fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[min(86vw,360px)] max-w-none border-0 bg-white p-0 text-ink backdrop:bg-forest/40 backdrop:backdrop-blur-[2px]"
        // Clicking the dimmed backdrop (the dialog element itself) closes it.
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="flex h-full flex-col px-6 pt-3 pb-8">
          <div className="flex items-center justify-between">
            <img src="/wikific-logo.png" alt="" className="block h-9 w-auto" />
            <button type="button" className={iconButton} aria-label="Close menu" onClick={close}>
              <CloseIcon />
            </button>
          </div>

          <nav aria-label="Main" className="mt-8 flex flex-col">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={close}
                className={`border-b border-line py-4 text-[28px] leading-tight no-underline !text-forest ${t.display}`}
              >
                {l.label}
              </a>
            ))}
          </nav>

          <a href="#claim" onClick={close} className={`mt-auto w-full ${buttonClass(t, "form", "light")}`}>
            Claim your profile
          </a>
          {accountNav && (
            <a
              href={accountNav.href}
              className="mt-4 py-2 text-center text-base font-semibold no-underline !text-forest"
            >
              {accountNav.label}
            </a>
          )}
        </div>
      </dialog>
    </header>
  );
}

// Hero text colours per theme. Dark values are checked against #173d39:
// white 11.6:1, sage 8.9:1, leaf 6.4:1 (WCAG AA needs 4.5:1).
const heroText = {
  light: {
    section: "bg-mist",
    eyebrow: "text-pine",
    heading: "text-forest",
    // Lead-in words of the headline, quieter than the emphasised end
    headingMuted: "text-forest/70",
    // Gap ring around each avatar, in the hero background colour
    avatarRing: "ring-mist",
    body: "text-body",
    small: "text-muted",
    link: "",
  },
  dark: {
    section: "bg-brand",
    eyebrow: "text-leaf",
    heading: "text-white",
    headingMuted: "text-white/70",
    avatarRing: "ring-brand",
    body: "text-sage",
    small: "text-sage",
    link: "!text-white underline underline-offset-2 hover:!text-leaf",
  },
} as const;

/** Outcome of a "Log in" that didn't land on a profile, shown at the top of the homepage. */
export type LoginNotice = "no-account" | "no-profile" | "cancelled" | "failed";

const loginNoticeText: Record<LoginNotice, string> = {
  "no-account":
    "That LinkedIn account doesn't have a Wikific profile yet. Claim your name below to create one.",
  "no-profile": "You're logged in. Choose your name below to finish setting up your profile.",
  cancelled: "Log in was cancelled.",
  failed: "We couldn't log you in with LinkedIn. Please try again.",
};

export function LandingPage({
  heroTheme = "light",
  typeface = "classic",
  account = null,
  loginNotice = null,
}: {
  heroTheme?: HeroTheme;
  typeface?: Typeface;
  account?: Account;
  loginNotice?: LoginNotice | null;
}) {
  const t = typefaces[typeface];
  return (
    <TypeContext.Provider value={t}>
      <Page heroTheme={heroTheme} account={account} loginNotice={loginNotice} />
    </TypeContext.Provider>
  );
}

function Page({
  heroTheme,
  account,
  loginNotice,
}: {
  heroTheme: HeroTheme;
  account: Account;
  loginNotice: LoginNotice | null;
}) {
  const dark = heroTheme === "dark";
  const hero = heroText[heroTheme];
  const t = useType();
  return (
    <div
      className={`bg-white font-sans text-base leading-[1.6] text-ink sm:text-[17px] [&_a]:text-forest [&_a:hover]:text-pine ${t.root}`}
    >
      <SiteHeader account={account} />
      {loginNotice && (
        <div role="status" className="border-b border-line bg-mist">
          <p className={`${container} m-0 flex items-start gap-2 py-3 text-[15px] leading-[1.45] text-forest`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="mt-px shrink-0">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5.5M12 7.5h.01" />
            </svg>
            {loginNoticeText[loginNotice]}
          </p>
        </div>
      )}

      <main>
        <section id="top" className={`relative overflow-hidden ${hero.section}`}>
          <HeroBackdrop theme={heroTheme} />
          <div className={`${container} relative flex flex-wrap items-center gap-10 pt-8 pb-14 sm:gap-14 sm:pt-[88px] sm:pb-24`}>
            <div className="flex min-w-0 flex-[1_1_520px] flex-col gap-6">
              <p className={`m-0 hidden uppercase sm:block ${t.eyebrow} ${hero.eyebrow}`}>
                The stories your resume can't tell
              </p>
              <h1 className={`m-0 ${t.display} ${t.h1} ${hero.heading}`}>
                {/* Screen readers and search engines get one complete sentence;
                    the animated version below is hidden from them. */}
                <span className="sr-only">
                  Fact-checked {headlineTracks.slice(0, -1).join(", ")} and{" "}
                  {headlineTracks[headlineTracks.length - 1]} wikis from real builders.
                </span>
                <span aria-hidden="true">
                  <span className={hero.headingMuted}>
                    Fact-checked <WordRotator words={headlineTracks} />
                    <br />
                    stories from
                  </span>{" "}
                  <span className={t.accent}>real builders.</span>
                </span>
              </h1>
              <p className={`m-0 max-w-[560px] ${t.lead} ${hero.body}`}>
                When everything's automated, judgement becomes your moat. Share true
                stories of engineering impact, get them fact-checked, and get noticed by the
                people who hire.
              </p>
              <NameClaimForm id="hero-name" variant={heroTheme} />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <AvatarStack ring={hero.avatarRing} />
                <p className={`m-0 text-[15px] ${hero.small}`}>
                  Free for builders. Hiring?{" "}
                  <a href="#recruiters" className={hero.link}>
                    See recruiter access
                  </a>
                </p>
              </div>
            </div>

            <div className="flex min-w-0 flex-[1_1_400px] justify-center">
              <article className="w-full max-w-[440px] overflow-hidden rounded-[20px] border border-edge bg-white">
                <div className="flex flex-col gap-3.5 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-10 items-center justify-center rounded-full bg-sage text-sm font-semibold text-forest">
                        MI
                      </div>
                      <div>
                        <p className="m-0 text-[15px] font-semibold">Meera Iyer</p>
                        <p className="m-0 text-[13px] text-muted">wikific.com/meera</p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-mint px-[11px] py-[5px] text-[13px] font-semibold text-forest">
                      <CheckIcon />
                      Fact-checked
                    </span>
                  </div>
                  <h2 className={`m-0 text-ink ${t.display} ${t.cardTitle}`}>
                    Retries that stopped charging customers twice
                  </h2>
                  <p className="m-0 text-[15px] text-body">
                    Flaky mobile networks were retrying payments, and some customers paid twice. I
                    pushed for idempotency keys instead of switching retries off. Here's what I ruled
                    out, the edge case we missed, and what I'd do sooner.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {["Trade-off", "Payments", "Reliability"].map((t) => (
                      <span key={t} className="rounded-full border border-edge px-2.5 py-[3px] text-[13px] text-body">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-2 border-t border-edge bg-mist px-5 py-4 sm:px-6">
                  <p className="m-0 text-xs font-semibold uppercase tracking-[0.06em] text-muted">
                    From the depth check
                  </p>
                  <p className="m-0 text-sm text-ink">
                    <b>Q:</b> What did you reject, and why?
                  </p>
                  <p className="m-0 text-sm text-body">
                    "Switching retries off would have stopped the duplicates, but failed payments on
                    bad networks would have quietly gone up."
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="how" className="bg-white">
          <div className={`${container} flex flex-col gap-12 py-16 sm:py-24`}>
            <div className="flex max-w-[680px] flex-col gap-3">
              <Eyebrow>How it works</Eyebrow>
              <SectionHeading>Résumés list. Stories prove.</SectionHeading>
              <p className={`m-0 text-body ${t.intro}`}>
                Three steps from a decision you made to proof anyone can check.
              </p>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-6">
              {steps.map((s, i) => (
                <div key={s.title} className="flex flex-col gap-3 rounded-2xl border border-line p-7">
                  <span className={`text-pine ${t.display} ${t.stepNumber}`}>{i + 1}</span>
                  <h3 className="m-0 text-xl font-semibold">{s.title}</h3>
                  <p className="m-0 text-body">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="stories" className="bg-mist">
          <div className={`${container} flex flex-col gap-12 py-16 sm:py-24`}>
            <div className="flex max-w-[680px] flex-col gap-3">
              <Eyebrow>Sample stories</Eyebrow>
              <SectionHeading>Judgement you can read in two minutes.</SectionHeading>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-6">
              {stories.map((s) => (
                <article key={s.title} className="flex flex-col gap-3 rounded-2xl border border-edge bg-white p-[26px]">
                  <span className="self-start rounded-full bg-mint px-2.5 py-1 text-xs font-semibold text-forest">
                    {s.tag}
                  </span>
                  <h3 className={`m-0 ${t.display} ${t.storyTitle}`}>{s.title}</h3>
                  <p className="m-0 text-[15px] text-body">{s.body}</p>
                  <p className="m-0 mt-auto text-[13px] text-muted">{s.meta}</p>
                </article>
              ))}
            </div>
            <p className="m-0 text-sm text-muted">
              Every story asks readers one question: would you have made the same call?
            </p>
          </div>
        </section>

        <section className="bg-white">
          <div className={`${container} flex flex-col gap-10 py-16 sm:py-24`}>
            <div className="flex max-w-[720px] flex-col gap-3">
              <Eyebrow>Why Wikific</Eyebrow>
              <SectionHeading>Code is cheap. Judgement isn't.</SectionHeading>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-6">
              <div className="flex flex-col gap-2.5 rounded-2xl bg-paper p-7">
                <h3 className="m-0 text-lg font-semibold text-muted">A résumé</h3>
                <p className="m-0 text-body">Lists titles and tools. Says nothing about how you decide.</p>
              </div>
              <div className="flex flex-col gap-2.5 rounded-2xl bg-paper p-7">
                <h3 className="m-0 text-lg font-semibold text-muted">An AI-written post</h3>
                <p className="m-0 text-body">Sounds like everyone else, and platforms are cutting its reach.</p>
              </div>
              <div className={`flex flex-col gap-2.5 rounded-2xl p-7 ${dark ? "bg-brand" : "bg-forest"}`}>
                <h3 className="m-0 text-lg font-semibold text-white">A Wikific story</h3>
                <p className="m-0 text-sage">
                  A real decision, in your words, checked in depth. Proof of how you think.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="recruiters" className="bg-mist">
          <div className={`${container} flex flex-wrap items-center gap-14 py-16 sm:py-24`}>
            <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-[18px]">
              <Eyebrow>For recruiters and hiring managers</Eyebrow>
              <SectionHeading>Search proven engineering judgement.</SectionHeading>
              <p className={`m-0 text-body ${t.intro}`}>
                Find builders by the decisions they've made, not the keywords they've stuffed. A
                depth-checked story works like a pre-screen before the first call.
              </p>
              <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-body">
                <li>Filter by tech, scale, domain and type of trade-off</li>
                <li>Read the follow-up highlights behind every badge</li>
                <li>Request an intro; builders choose whether to say yes</li>
              </ul>
              <div className="flex flex-wrap gap-3">
                <a
                  href="#claim"
                  className={buttonClass(t, "page", "light")}
                >
                  Request recruiter access
                </a>
              </div>
            </div>
            <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-3.5 rounded-[20px] border border-edge bg-white p-[22px]">
              <label htmlFor="rec-search" className="text-[13px] font-semibold text-muted">
                Search stories
              </label>
              <div className={`flex min-h-12 items-center gap-2.5 border border-field ${t.field}`}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="stroke-muted" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  id="rec-search"
                  type="text"
                  defaultValue="payments reliability, rejected a rewrite"
                  className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {["Backend", "Payments", "Depth-checked"].map((t) => (
                  <span key={t} className="rounded-full bg-mint px-2.5 py-1 text-[13px] text-forest">
                    {t}
                  </span>
                ))}
              </div>
              <div className="flex flex-col gap-3 border-t border-line pt-3.5">
                {recruiterResults.map((r) => (
                  <div key={r.title} className="flex items-start justify-between gap-3">
                    <div>
                      <p className="m-0 text-[15px] font-semibold">{r.title}</p>
                      <p className="m-0 text-[13px] text-muted">{r.meta}</p>
                    </div>
                    <a href="#claim" className="text-sm font-semibold whitespace-nowrap">
                      Request intro
                    </a>
                  </div>
                ))}
              </div>
              <p className="m-0 text-xs text-muted">Illustrative results</p>
            </div>
          </div>
        </section>

        <section id="trust" className="bg-white">
          <div className={`${container} flex flex-col gap-10 py-16 sm:py-24`}>
            <div className="flex max-w-[680px] flex-col gap-3">
              <Eyebrow>Built on trust</Eyebrow>
              <SectionHeading>Your work stays yours. Your employer's secrets stay theirs.</SectionHeading>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-7">
              {trust.map((t) => (
                <div key={t.title} className="flex flex-col gap-2">
                  <h3 className="m-0 text-lg font-semibold">{t.title}</h3>
                  <p className="m-0 text-body">{t.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="claim" className="bg-brand">
          <div className={`${container} flex flex-col items-center gap-[22px] py-16 text-center sm:py-24`}>
            <h2 className={`m-0 max-w-[760px] text-white ${t.display} ${t.closingH2}`}>
              Show what you're made of, <span className={t.accent}>and why.</span>
            </h2>
            <p className={`m-0 max-w-[620px] text-sage ${t.closingLead}`}>
              Be one of the first 500 founding builders to publish a wiki. Founding members keep a
              permanent mark on their profile.
            </p>
            <NameClaimForm id="cta-name" variant="dark" centered />
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className={`${container} flex flex-wrap items-center justify-between gap-5 py-10`}>
          <img src="/wikific-logo.png" alt="Wikific" className="block h-[34px] w-auto" />
          <nav aria-label="Footer" className="flex flex-wrap gap-6 text-sm">
            {[
              { href: "#how", label: "How it works" },
              { href: "#recruiters", label: "For recruiters" },
              { href: "#trust", label: "Privacy" },
              { href: "#top", label: "Contact" },
            ].map((l) => (
              <a key={l.label} href={l.href} className="no-underline !text-muted">
                {l.label}
              </a>
            ))}
          </nav>
          <p className="m-0 text-[13px] text-muted">Standout stories from real builders.</p>
        </div>
      </footer>
    </div>
  );
}
