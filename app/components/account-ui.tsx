import type { ReactNode } from "react";
import { Form } from "react-router";

import { container } from "./ui/typeface";

/*
 * Pieces shared by the signed-in pages (/app/create-profile, /app/home):
 * the account header, stroke icons, avatars and notices.
 */

/* ---------- Header ---------- */

export function AccountHeader({ profileUrl, signedIn }: { profileUrl: string; signedIn: boolean }) {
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
          {signedIn ? (
            <Form method="post" action="/app/auth/logout" reloadDocument className="m-0">
              <button
                type="submit"
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3.5 text-[15px] font-medium text-body transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine sm:px-4"
              >
                <LogoutIcon />
                Log out
              </button>
            </Form>
          ) : (
            // Nothing to log out of until they've connected LinkedIn.
            <button
              type="button"
              disabled
              className="inline-flex min-h-11 cursor-not-allowed items-center gap-2 rounded-xl px-3.5 text-[15px] font-medium text-muted opacity-60 sm:px-4"
            >
              <LogoutIcon />
              Log out
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}

/** An amber notice with an alert icon, matching the claim form's error style. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="m-0 flex items-start gap-2 rounded-xl border border-edge bg-white p-3.5 text-[15px] leading-[1.45] text-alert">
      <Icon size={18} className="mt-px">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5.5M12 16.5h.01" />
      </Icon>
      <span>{children}</span>
    </p>
  );
}

/**
 * Round avatar: the person's initial, with their photo layered on top. If the
 * photo fails to load (LinkedIn photo links expire), the initial shows through.
 */
export function Avatar({
  name,
  url,
  size,
  shape = "round",
  className = "",
}: {
  name: string;
  url: string | null;
  size: string;
  /** "round" for people in lists; "square" (12px corners) for a profile's own header. */
  shape?: "round" | "square";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex ${size} shrink-0 items-center justify-center overflow-hidden bg-sage font-semibold text-forest uppercase ${
        shape === "round" ? "rounded-full text-lg" : "rounded-xl text-3xl"
      } ${className}`}
    >
      {name.trim().charAt(0) || "?"}
      {url && (
        <span
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${JSON.stringify(url)})` }}
        />
      )}
    </span>
  );
}

/* ---------- Icons ---------- */

export function LogoutIcon() {
  return (
    <Icon className="hidden sm:block">
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
      <path d="M10 17l-5-5 5-5M5 12h11" />
    </Icon>
  );
}

export function Icon({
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
