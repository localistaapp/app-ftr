/**
 * Server configuration from environment variables (.env locally, Render's
 * Environment tab in production; see .env.example). Read lazily, so a page
 * that doesn't need a variable still renders when it's missing; the first
 * code that needs one fails with a clear message.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name} (see .env.example)`);
  return value;
}

export const env = {
  /** e.g. http://localhost:3000 or https://wikific.com, without a trailing slash. */
  get appOrigin() {
    return required("APP_ORIGIN").replace(/\/+$/, "");
  },
  get databaseUrl() {
    return required("DATABASE_URL");
  },
  get linkedInClientId() {
    return required("LINKEDIN_CLIENT_ID");
  },
  get linkedInClientSecret() {
    return required("LINKEDIN_CLIENT_SECRET");
  },
  get tokenKey() {
    return required("FORTE_TOKEN_KEY");
  },
  /** Cookies are marked Secure whenever the site is served over https. */
  get secureCookies() {
    return this.appOrigin.startsWith("https://");
  },
};
