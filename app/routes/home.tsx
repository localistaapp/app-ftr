import { LandingPage, editorialFontLinks } from "~/components/landing-page";

import type { Route } from "./+types/home";

// The homepage: dark brand hero with editorial typography (the design first
// tried at /app/v2). /app/v1 and /app/v2 remain as design experiments.
export const links: Route.LinksFunction = () => editorialFontLinks;

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Forte — Standout stories from real builders" },
    {
      name: "description",
      content:
        "Share true stories of the calls you've made, get them depth-checked, and get noticed by the people who hire.",
    },
  ];
}

export default function Home() {
  return <LandingPage heroTheme="dark" typeface="editorial" />;
}
