import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

// Security headers applied to every route. CSP is ENFORCING (wave 3b): the
// Report-Only observation wave collected ZERO violations (super_admin, across
// all exports + the main screens), so the policy matches real behaviour and now
// blocks anything off-policy. The value is byte-for-byte the previous
// Report-Only string. Keep it in sync with what the app actually loads; do not
// add report-uri/report-to here.
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value:
      "default-src 'self'; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' https:; font-src 'self' data:; frame-ancestors 'self'; frame-src 'self' https://*.payplus.co.il",
  },
];

// frame-src (26/11/2026): the PayPlus hosted fields — the card number, expiry
// and CVV are frames served by PayPlus's API host (<host>/api/hosted-field/…,
// payplus-hosted-fields 1.5.0): restapi. in production, restapidev. in the
// sandbox. The same host serves the Google Pay / Apple Pay buttons (the SDK
// draws each wallet as a PayPlus frame — it loads no Google or Apple script into
// our page, so no Google / Apple origin is needed), the reCAPTCHA frame and the
// 3-D Secure window (accepted only on an https PayPlus host — PayPlusCardFields
// installMessageGuard). So: PayPlus origins only, frames only. The SDK itself
// is bundled from npm and served by us (script-src stays 'self').
// It is on EVERY page, not only /chip-order and /chips: the admin app is one
// document across in-app (soft) navigation, so a /chips reached from the
// sidebar or the tenant panel of /dashboard keeps the CSP of the page loaded
// first — a /chips-only rule blocked the reception card there.
const nextConfig: NextConfig = {
  // Produce a standalone server bundle at .next/standalone/ for systemd deployment.
  output: "standalone",
  // Pin the workspace root to this directory. When a lockfile exists in a parent
  // directory Turbopack infers THAT as the root and nests the standalone output
  // (.next/standalone/<relative path>/server.js), which breaks postbuild + deploy.
  turbopack: { root: process.cwd() },
  // puppeteer-core has dynamic requires that break when webpack-bundled — keep it
  // external so it is required at runtime from node_modules (traced into standalone).
  serverExternalPackages: ["puppeteer-core"],
  // The font the card-field frames of /chip-order load (card-font/route.ts
  // reads it from disk at runtime) must travel with the standalone build.
  outputFileTracingIncludes: {
    "/api/public/chip-order/card-font": ["./src/fonts/inter/inter-latin-wght-normal.woff2"],
  },
  // Browser only: the client bundle has no process.env, so instrumentation-client.ts
  // gets the build environment's SENTRY_DSN inlined under its OWN names. Never
  // list SENTRY_DSN / SENTRY_ENVIRONMENT themselves here — `env` inlines into the
  // server bundles too, and that froze the server's DSN at build time: a build
  // without it dropped the init block (07/10/2026). The server and edge read
  // them at runtime instead (src/lib/sentry-options.ts); tests/sentry-runtime.test.ts
  // fails if they come back. Empty/unset at build → browser Sentry stays off.
  env: {
    SENTRY_CLIENT_DSN: process.env.SENTRY_DSN ?? "",
    SENTRY_CLIENT_ENVIRONMENT: process.env.SENTRY_ENVIRONMENT ?? "",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
      // The owners portal and the file proxy serve personal data: never cached
      // by a browser or an intermediary, whatever the route's own headers say.
      ...["/portal", "/portal/:path*", "/api/portal/:path*", "/api/files/:path*"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      })),
      // The order / tracking pages carry personal flow state — never cached.
      // And no Referer at all (13/11/2026): their URLs carry a secret (the test
      // link's ?test=<token>, the tracking token), which would otherwise ride
      // on every request the page makes — into nginx's access log, and to the
      // processor's frames. /t/<code> is the SHORT tracking link (29/11/2026):
      // the same page, and its code is a secret of the same kind.
      ...["/chip-order", "/chip-order/:path*", "/t/:path*"].map((source) => ({
        source,
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      })),
    ];
  },
};

// Sentry build plugin: source-map upload only runs when SENTRY_AUTH_TOKEN (+ org
// and project) are present in the build environment; otherwise it is a no-op
// that still leaves the runtime SDK wiring in place.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  telemetry: false,
});
