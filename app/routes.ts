import { type RouteConfig, index, prefix, route } from "@react-router/dev/routes";

// The homepage is the only route at the top level. Every other route lives
// under /app, so wikific.com/<profile name> never collides with a page.
// Profile names are letters and digits only, so they can't contain "/",
// and "app" itself must stay a reserved name (see docs/database-design.md).
export default [
  index("routes/home.tsx"),
  ...prefix("app", [
    route("home", "routes/app-home.tsx"),
    route("create-profile", "routes/create-profile.tsx"),
    route("auth/linkedin", "routes/auth-linkedin.tsx"),
    route("auth/linkedin/callback", "routes/auth-linkedin-callback.tsx"),
    route("auth/logout", "routes/auth-logout.tsx"),
    route("v1", "routes/v1.tsx"),
    route("v2", "routes/v2.tsx"),
    route("test/:slug?", "routes/test.tsx"),
  ]),
] satisfies RouteConfig;
