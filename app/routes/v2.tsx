import { LandingPage, editorialFontLinks } from "~/components/landing-page";

import type { Route } from "./+types/v2";

// Design experiment: the /app/v1 dark hero with editorial typography.
export const links: Route.LinksFunction = () => editorialFontLinks;

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Wikific — Standout stories from real builders (v2)" },
    { name: "robots", content: "noindex" },
  ];
}

export default function HomeV2() {
  return <LandingPage heroTheme="dark" typeface="editorial" />;
}
