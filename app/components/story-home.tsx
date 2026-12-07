import { useRef, useState } from "react";
import { Form } from "react-router";

import { AccountHeader, Avatar, Icon } from "./account-ui";
import { Confetti } from "./confetti";
import { ExperienceFields } from "./experience-fields";
import { ThemeCarousel, type StoryTheme } from "./story-themes";
import { Eyebrow, TypeContext, buttonClass, container, typefaces } from "./ui/typeface";
import { describeExperience, type ExperienceLevel, type WorkDomain } from "~/lib/profile-fields";

/*
 * /app/home: the signed-in home once setup is finished. A brand band with the
 * person's photo and name (and, on the first visit, a congratulations with
 * confetti), then a full-width glass card for crafting their first story:
 * theme, title and a short brief, saved as a draft.
 */

export type StoryHomeProps = {
  firstName: string;
  displayName: string;
  avatarUrl: string | null;
  handle: string;
  /** Shows the congratulations and confetti (first arrival from setup). */
  welcome: boolean;
  /** Shows "Draft saved" after saving. */
  saved: boolean;
  draft: { id: string; theme: string | null; title: string; brief: string } | null;
  /** Themes picked for this person, best first. */
  themes: StoryTheme[];
  /** What the themes are picked by; editable from this page. */
  experienceLevel: ExperienceLevel | null;
  workDomains: WorkDomain[];
  titleMaxLength: number;
  briefMaxLength: number;
};

const fieldClass =
  "w-full rounded-xl border border-field bg-white px-4 text-base text-ink outline-none transition-colors placeholder:text-muted focus:border-pine focus:ring-2 focus:ring-pine/25";

export function StoryHome({
  firstName,
  displayName,
  avatarUrl,
  handle,
  welcome,
  saved,
  draft,
  titleMaxLength,
  briefMaxLength,
  themes,
  experienceLevel,
  workDomains,
}: StoryHomeProps) {
  const experienceDialog = useRef<HTMLDialogElement>(null);
  const experience = describeExperience(experienceLevel, workDomains);
  const t = typefaces.editorial;
  // The title and brief placeholders follow the selected theme.
  const [theme, setTheme] = useState<string | null>(draft?.theme ?? null);
  const selected = themes.find((t) => t.key === theme);
  const examples = { title: selected?.titleExample ?? "", brief: selected?.briefExample ?? "" };
  return (
    <TypeContext.Provider value={t}>
      <div className={`min-h-dvh bg-white font-sans text-base leading-[1.6] text-ink sm:text-[17px] ${t.root}`}>
        <AccountHeader profileUrl="/app/home" signedIn />
        <main>
          <section className="relative overflow-hidden bg-brand text-white">
            {welcome && <Confetti />}
            <div className={`${container} relative pt-8 pb-28 sm:pt-14 sm:pb-36`}>
              <Avatar
                name={displayName}
                url={avatarUrl}
                size="size-16 sm:size-20"
                shape="square"
                className="ring-4 ring-white/15"
              />
              <p className={`mt-5 mb-0 uppercase text-leaf ${t.eyebrow}`}>{firstName}'s forté:</p>
              <h1 className={`mt-3 mb-0 ${t.display} ${t.h1}`}>
                <span className="text-white/70">Fact-checked engineering stories from </span>
                <span className={t.accent}>{firstName}</span>
              </h1>
              {welcome && (
                <p
                  role="status"
                  className="mt-6 mb-0 inline-flex items-start gap-2.5 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-[15px] leading-[1.45] text-white sm:text-base"
                >
                  <Icon size={20} className="mt-px text-leaf">
                    <path d="M4 20 9 8l7 7-12 5z" />
                    <path d="M14 4v2M19 9h2M17.5 5.5 19 4M12 7c.5-1.5 2-2.5 3.5-2.5M17 12c1.5-.5 2.5-2 2.5-3.5" />
                  </Icon>
                  Congratulations! Your profile is ready and you have a story theme too.
                </p>
              )}
            </div>
          </section>

          {/* No background: the card overlaps the band above. */}
          <section className="pb-16 sm:pb-24">
            <div className={container}>
              {/* Full container width: lines up with the logo and the Log out link. */}
              <div className="glass-frame relative -mt-20 rounded-[28px] p-2 sm:-mt-24 sm:p-2.5">
                {/* overflow-clip, not overflow-hidden, so the sticky footer still sticks. */}
                <Form method="post" preventScrollReset className="m-0 overflow-clip rounded-[20px] bg-white">
                  {draft && <input type="hidden" name="storyId" value={draft.id} />}
                  <div className="flex flex-col gap-8 p-6 sm:p-10">
                    <div className="flex flex-col gap-3">
                      <span className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-mint text-forest">
                        <Icon size={26}>
                          <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" />
                          <path d="m13.5 6.5 4 4" />
                        </Icon>
                      </span>
                      <Eyebrow>Your first story</Eyebrow>
                      <h2 className={`m-0 text-forest ${t.display} text-[30px] leading-[1.08] sm:text-[40px]`}>
                        Craft your <span className={t.accent}>first story</span>
                      </h2>
                      <p className="m-0 max-w-[520px] text-body">
                        To publish your profile at{" "}
                        <span className="font-semibold text-ink">wikific.com/{handle}</span>.
                      </p>
                    </div>

                    {/* What the themes below are picked by, and a way to change it. */}
                    <p className="m-0 -mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-body">
                      {experience ? (
                        <>
                          <span>
                            Themes picked for <span className="font-semibold text-ink">{experience}</span>.
                          </span>
                          <button type="button" onClick={() => experienceDialog.current?.showModal()} className={textButton}>
                            Edit
                          </button>
                        </>
                      ) : (
                        <>
                          <span>Add your experience level and work domains to see themes picked for you.</span>
                          <button type="button" onClick={() => experienceDialog.current?.showModal()} className={textButton}>
                            Add details
                          </button>
                        </>
                      )}
                    </p>

                    <ThemeCarousel
                      themes={themes}
                      id="home-theme"
                      heading="Story theme"
                      compact
                      required
                      defaultValue={draft?.theme}
                      onSelect={setTheme}
                    />

                    <div className="flex flex-col gap-2">
                      <label htmlFor="story-title" className="text-[17px] font-semibold text-ink">
                        Story title
                      </label>
                      <input
                        id="story-title"
                        name="title"
                        type="text"
                        defaultValue={draft?.title ?? ""}
                        maxLength={titleMaxLength}
                        placeholder={examples.title}
                        className={`${fieldClass} min-h-[52px]`}
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label htmlFor="story-brief" className="text-[17px] font-semibold text-ink">
                        Share a brief of your story
                      </label>
                      <p id="story-brief-hint" className="m-0 -mt-1 text-[15px] text-muted">
                        3–4 sentences is enough. We will help you refine it in the next step.
                      </p>
                      <textarea
                        id="story-brief"
                        name="brief"
                        rows={6}
                        defaultValue={draft?.brief ?? ""}
                        maxLength={briefMaxLength}
                        aria-describedby="story-brief-hint"
                        placeholder={examples.brief}
                        className={`${fieldClass} min-h-[140px] resize-y py-3 leading-[1.55]`}
                      />
                    </div>
                  </div>

                  {/* Pinned to the bottom of the screen while the form is in view,
                      so the confidentiality promise is always visible. */}
                  <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-edge bg-mist/95 px-4 py-3 backdrop-blur-sm sm:flex-row sm:items-center sm:gap-5 sm:px-10 sm:py-4">
                    <p className="m-0 flex flex-1 items-start gap-2.5 rounded-xl border border-pine/25 bg-mint px-3.5 py-2.5 text-[14px] leading-[1.45] text-forest sm:text-[15px]">
                      <Icon size={18} className="mt-px text-pine">
                        <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" />
                        <path d="m8.5 12 2.5 2.5 4.5-5" />
                      </Icon>
                      <span>
                        * Wikific will hide any employer-sensitive content before creating the story and{" "}
                        <b className="font-semibold">will confirm with you</b> before publishing.
                      </span>
                    </p>
                    <div className="flex items-center gap-3 sm:shrink-0">
                      {saved && (
                        <span role="status" className="flex items-center gap-1.5 text-[14px] font-medium text-pine">
                          <Icon size={16} strokeWidth={2.5}>
                            <path d="m5 12.5 4.5 4.5L19 7.5" />
                          </Icon>
                          Draft saved
                        </span>
                      )}
                      <button type="submit" className={`flex-1 sm:flex-none ${buttonClass(t, "form", "light")}`}>
                        Save draft
                      </button>
                    </div>
                  </div>
                </Form>
              </div>
            </div>
          </section>
        </main>

        {/* Outside the draft form: forms can't be nested. */}
        <dialog
          ref={experienceDialog}
          aria-labelledby="experience-dialog-title"
          className="confirm-dialog glass-frame m-auto max-h-[calc(100dvh-32px)] w-[min(100%-32px,560px)] max-w-none overflow-y-auto rounded-[28px] p-2 text-ink backdrop:bg-forest/40 backdrop:backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) experienceDialog.current?.close();
          }}
        >
          <Form
            method="post"
            preventScrollReset
            onSubmit={() => experienceDialog.current?.close()}
            className="m-0 flex flex-col gap-6 rounded-[20px] bg-white p-6 sm:p-8"
          >
            <input type="hidden" name="intent" value="experience" />
            <div className="flex flex-col gap-2">
              <h2 id="experience-dialog-title" className={`m-0 text-forest ${t.display} ${t.cardTitle}`}>
                Your <span className={t.accent}>experience</span>
              </h2>
              <p className="m-0 text-[15px] text-body">We use these to pick the story themes that suit you best.</p>
            </div>
            <ExperienceFields idPrefix="home" defaultLevel={experienceLevel} defaultDomains={workDomains} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
              <button type="button" onClick={() => experienceDialog.current?.close()} className={cancelButton}>
                Cancel
              </button>
              <button type="submit" className={`w-full sm:w-auto ${buttonClass(t, "form", "light")}`}>
                Save
              </button>
            </div>
          </Form>
        </dialog>
      </div>
    </TypeContext.Provider>
  );
}

const textButton =
  "cursor-pointer rounded-md font-semibold text-forest underline underline-offset-2 hover:text-pine focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine";
const cancelButton =
  "inline-flex min-h-[52px] cursor-pointer items-center justify-center rounded-xl px-6 text-base font-semibold tracking-[-0.01em] text-forest transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine";
