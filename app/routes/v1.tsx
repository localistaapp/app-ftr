import { LandingPage, classicFontLinks } from "~/components/landing-page";

import type { Route } from "./+types/v1";

// Design experiment: the homepage with a dark hero on the brand colour.
export const links: Route.LinksFunction = () => classicFontLinks;

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Wikific — Standout stories from real builders (v1)" },
    { name: "robots", content: "noindex" },
  ];
}

export default function HomeV1() {
  return <LandingPage heroTheme="dark" />;
}
