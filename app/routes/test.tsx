import { Link, useLocation } from "react-router";

import type { Route } from "./+types/test";

export function meta({ params }: Route.MetaArgs) {
  return [{ title: params.slug ? `Test: ${params.slug}` : "Test route" }];
}

// Runs on the server for the first request and is fetched on each client-side
// navigation, so a changing timestamp confirms the loader ran.
export function loader({ params }: Route.LoaderArgs) {
  return {
    slug: params.slug ?? null,
    loadedAt: new Date().toISOString(),
  };
}

const links = [
  { to: "/", label: "Home" },
  { to: "/app/test", label: "/app/test" },
  { to: "/app/test/hello", label: "/app/test/hello" },
  { to: "/app/test/world", label: "/app/test/world" },
  { to: "/app/test/hello/extra", label: "/app/test/hello/extra (404)" },
];

export default function Test({ loaderData }: Route.ComponentProps) {
  const location = useLocation();

  return (
    <main className="container mx-auto max-w-xl p-8">
      <h1 className="mb-6 text-2xl font-bold">Routing test</h1>

      <dl className="mb-8 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="font-semibold">Path</dt>
        <dd className="font-mono">{location.pathname}</dd>
        <dt className="font-semibold">:slug param</dt>
        <dd className="font-mono">{loaderData.slug ?? "(none)"}</dd>
        <dt className="font-semibold">Loader ran at</dt>
        <dd className="font-mono">{loaderData.loadedAt}</dd>
      </dl>

      <nav>
        <ul className="flex flex-col gap-2">
          {links.map(({ to, label }) => (
            <li key={to}>
              <Link
                to={to}
                className="text-blue-700 hover:underline dark:text-blue-500"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
