import type { ReactNode } from "react";
import { Link } from "react-router";

import { Eyebrow, TypeContext, buttonClass, container, typefaces, useType } from "./ui/typeface";

/*
 * The "create your profile" wizard at /create-profile: an account header,
 * a dark brand band with the page title and a three-step progress bar, then
 * the current step in a white card inside a glass frame, with Previous and
 * Next in the card's footer. The step lives in the URL (?step=), so every
 * step is server-rendered and Previous/Next are plain links.
 */

export const wizardSteps = ["LinkedIn Connect", "Preview profile", "Create first story"] as const;

/** URL of a wizard step for a given profile name. */
export function stepUrl(name: string, step: number) {
  return `/create-profile?${new URLSearchParams({ name, step: String(step) })}`;
}

export function ProfileWizard({ name, step }: { name: string; step: number }) {
  const t = typefaces.editorial;
  return (
    <TypeContext.Provider value={t}>
      <div
        className={`min-h-dvh bg-white font-sans text-base leading-[1.6] text-ink sm:text-[17px] ${t.root}`}
      >
        <AccountHeader profileUrl={stepUrl(name, step)} />
        <main>
          <section className="bg-brand text-white">
            <div className={`${container} pt-8 pb-28 sm:pt-14 sm:pb-36`}>
              <p className={`m-0 uppercase text-leaf ${t.eyebrow}`}>Create your profile</p>
              <h1 className={`mt-3 mb-0 ${t.display} ${t.h1}`}>
                <span className="text-white/70">Setting up </span>
                {/* Wraps after the slash first; only a very long name breaks mid-word. */}
                <span className={`[overflow-wrap:anywhere] ${t.accent}`}>
                  forte.work/<wbr />
                  {name}
                </span>
              </h1>
              <Stepper current={step} />
            </div>
          </section>

          {/* No background here: the page is white, and a background would
              paint over the dark band where the card overlaps it. */}
          <section className="pb-16 sm:pb-24">
            <div className={container}>
              <div className="glass-frame relative mx-auto -mt-20 max-w-[920px] rounded-[28px] p-2 sm:-mt-24 sm:p-2.5">
                <div className="overflow-hidden rounded-[20px] bg-white">
                  <div className="p-6 sm:p-10">
                    {step === 1 && <LinkedInStep name={name} />}
                    {step === 2 && <PreviewStep name={name} />}
                    {step === 3 && <StoryStep />}
                  </div>
                  <StepNav name={name} step={step} />
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </TypeContext.Provider>
  );
}

/* ---------- Header ---------- */

function AccountHeader({ profileUrl }: { profileUrl: string }) {
  return (
    <header className="border-b border-line bg-white">
      <div className={`${container} flex items-center justify-between gap-3 py-3 md:py-[18px]`}>
        <a href="/" className="flex shrink-0 items-center no-underline">
          <img src="/forte-logo.png" alt="Forte.work" className="block h-9 w-auto md:h-11" />
        </a>
        <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
          <a
            href={profileUrl}
            aria-current="page"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-mint px-3.5 text-[15px] font-semibold text-forest no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine sm:px-4"
          >
            <Icon className="hidden sm:block">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </Icon>
            My profile
          </a>
          {/* Not wired up until accounts exist. */}
          <button
            type="button"
            disabled
            className="inline-flex min-h-11 cursor-not-allowed items-center gap-2 rounded-xl px-3.5 text-[15px] font-medium text-muted opacity-60 sm:px-4"
          >
            <Icon className="hidden sm:block">
              <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
              <path d="M10 17l-5-5 5-5M5 12h11" />
            </Icon>
            Log out
          </button>
        </nav>
      </div>
    </header>
  );
}

/* ---------- Progress ---------- */

function Stepper({ current }: { current: number }) {
  return (
    <div className="mt-8 sm:mt-12">
      <ol className="m-0 flex list-none items-center p-0">
        {wizardSteps.map((label, i) => {
          const n = i + 1;
          const state = n < current ? "done" : n === current ? "current" : "next";
          return (
            <li
              key={label}
              aria-current={state === "current" ? "step" : undefined}
              className={`flex items-center gap-3 ${n < wizardSteps.length ? "flex-1" : ""}`}
            >
              <span
                aria-hidden="true"
                className={`flex size-9 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold ${
                  state === "current"
                    ? "bg-white text-brand ring-4 ring-white/20"
                    : state === "done"
                      ? "bg-leaf text-brand"
                      : "border border-white/40 text-white/70"
                }`}
              >
                {state === "done" ? (
                  <Icon size={16} strokeWidth={2.5}>
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </Icon>
                ) : (
                  n
                )}
              </span>
              {/* Labels show from sm up; on phones the line under the bar names the step. */}
              <span
                className={`sr-only text-[15px] whitespace-nowrap sm:not-sr-only ${
                  state === "current" ? "font-semibold text-white" : "text-sage"
                }`}
              >
                <span className="sr-only">Step {n}: </span>
                {label}
                {state === "done" && <span className="sr-only"> (done)</span>}
              </span>
              {n < wizardSteps.length && (
                <span
                  aria-hidden="true"
                  className={`mx-1 h-px min-w-6 flex-1 sm:mx-2 ${state === "done" ? "bg-leaf" : "bg-white/25"}`}
                />
              )}
            </li>
          );
        })}
      </ol>
      <p aria-hidden="true" className="mt-4 mb-0 text-[15px] text-sage sm:hidden">
        Step {current} of {wizardSteps.length} ·{" "}
        <span className="font-semibold text-white">{wizardSteps[current - 1]}</span>
      </p>
    </div>
  );
}

/* ---------- Steps ---------- */

function StepIntro({
  step,
  icon,
  title,
  accent,
  children,
}: {
  step: number;
  icon: ReactNode;
  title: string;
  accent: string;
  children: ReactNode;
}) {
  const t = useType();
  return (
    <div className="flex flex-col gap-3">
      <span className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
        {icon}
      </span>
      <Eyebrow>
        Step {step} of {wizardSteps.length}
      </Eyebrow>
      <h2 className={`m-0 text-forest ${t.display} text-[30px] leading-[1.08] sm:text-[40px]`}>
        {title} <span className={t.accent}>{accent}</span>
      </h2>
      <p className="m-0 max-w-[460px] text-body">{children}</p>
    </div>
  );
}

const linkedInReasons = [
  {
    text: "Show you're real to recruiters",
    icon: (
      <>
        <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" />
        <path d="m8.5 12 2.5 2.5 4.5-5" />
      </>
    ),
  },
  {
    text: "Build credibility with your LinkedIn profile",
    icon: (
      <>
        <circle cx="12" cy="9" r="6" />
        <path d="m8.5 13.8-1.5 7.2 5-3 5 3-1.5-7.2" />
      </>
    ),
  },
  {
    text: "Post Forte stories directly to LinkedIn",
    optional: true,
    icon: (
      <>
        <path d="M21 3 10 14" />
        <path d="M21 3l-7 18-4-7-7-4 18-7z" />
      </>
    ),
  },
];

function LinkedInStep({ name }: { name: string }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_minmax(0,420px)] lg:gap-12">
      <StepIntro
        step={1}
        title="Connect your"
        accent="LinkedIn profile"
        icon={
          <Icon size={26}>
            <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
            <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
          </Icon>
        }
      >
        Link your LinkedIn account to <span className="font-semibold text-ink">forte.work/{name}</span>, so
        the people reading your stories know who wrote them.
      </StepIntro>

      <div className="rounded-2xl border border-edge bg-mist p-5 sm:p-6">
        <h3 className="m-0 text-[17px] font-semibold text-ink">Why connect with LinkedIn?</h3>
        <ul className="mt-4 mb-0 flex list-none flex-col gap-4 p-0">
          {linkedInReasons.map((r) => (
            <li key={r.text} className="flex items-start gap-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-edge bg-white text-pine">
                <Icon size={20}>{r.icon}</Icon>
              </span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-[7px] text-[15px] leading-[1.5] text-body sm:text-base">
                {r.text}
                {r.optional && (
                  <span className="rounded-full bg-mint px-2.5 py-0.5 text-xs font-medium text-forest">
                    Optional
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PreviewStep({ name }: { name: string }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_minmax(0,420px)] lg:gap-12">
      <StepIntro
        step={2}
        title="Preview your"
        accent="profile"
        icon={
          <Icon size={26}>
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </Icon>
        }
      >
        Check how your profile looks to recruiters before it goes live.
      </StepIntro>

      <div className="self-start overflow-hidden rounded-2xl border border-edge bg-white">
        <div className="flex items-center gap-3.5 p-5 sm:p-6">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-sage text-lg font-semibold text-forest uppercase">
            {name.charAt(0)}
          </span>
          <div className="min-w-0">
            <p className="m-0 truncate font-semibold text-ink">{name}</p>
            <p className="m-0 truncate text-[13px] text-muted">forte.work/{name}</p>
          </div>
          <span className="ml-auto rounded-full border border-edge px-2.5 py-0.5 text-xs font-medium text-forest">
            Draft
          </span>
        </div>
        <p className="m-0 border-t border-edge bg-mist px-5 py-3.5 text-[15px] text-muted sm:px-6">
          No stories yet. You'll add your first one next.
        </p>
      </div>
    </div>
  );
}

function StoryStep() {
  return (
    <StepIntro
      step={3}
      title="Create your"
      accent="first story"
      icon={
        <Icon size={26}>
          <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" />
          <path d="m13.5 6.5 4 4" />
        </Icon>
      }
    >
      Pick one decision you made at work: what you chose, what you rejected and why.
    </StepIntro>
  );
}

/* ---------- Previous / Next ---------- */

const secondaryButton =
  "inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-field bg-white px-6 text-base font-semibold tracking-[-0.01em] text-forest no-underline transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-pine sm:px-7";

function StepNav({ name, step }: { name: string; step: number }) {
  const t = useType();
  const first = step === 1;
  const last = step === wizardSteps.length;
  const primary = `w-full gap-2 sm:w-auto ${buttonClass(t, "form", "light")}`;
  const back = (
    <Icon size={18}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Icon>
  );
  const forward = (
    <Icon size={18}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Icon>
  );

  return (
    <nav
      aria-label="Wizard steps"
      className="grid grid-cols-2 gap-3 border-t border-edge bg-mist px-6 py-4 sm:flex sm:items-center sm:justify-between sm:px-10 sm:py-5"
    >
      {first ? (
        <button type="button" disabled className={`${secondaryButton} cursor-not-allowed opacity-50 hover:bg-white`}>
          {back}
          Previous
        </button>
      ) : (
        <Link to={stepUrl(name, step - 1)} preventScrollReset className={`${secondaryButton} cursor-pointer`}>
          {back}
          Previous
        </Link>
      )}
      {last ? (
        // TODO: create the profile once there is a backend for it.
        <button type="button" className={primary}>
          Finish
        </button>
      ) : (
        <Link to={stepUrl(name, step + 1)} preventScrollReset className={primary}>
          Next
          {forward}
        </Link>
      )}
    </nav>
  );
}

/* ---------- Icons ---------- */

function Icon({
  children,
  size = 20,
  strokeWidth = 2,
  className = "",
}: {
  children: ReactNode;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {children}
    </svg>
  );
}
