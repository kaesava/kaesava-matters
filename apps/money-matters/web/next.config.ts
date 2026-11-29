import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@kaesava/ui",
    "@kaesava/i18n",
    "@kaesava/types",
    "@kaesava/db",
    "@kaesava/core",
    "@kaesava/config",
    "@money-matters/capability-budgeting",
    "@kaesava/capability-tenant",
    "@kaesava/capability-notifications",
    "@kaesava/capability-assistant",
    "@kaesava/capability-auth",
    "@kaesava/capability-billing",
    "@kaesava/capability-schedules",
    "@kaesava/capability-file-notes",
  ],
  turbopack: {},
  experimental: {
    agentUpgrade: "security",
    optimizePackageImports: [
      "lucide-react",
      "@trpc/react-query",
      "better-auth",
      "@kaesava/ui",
      "@kaesava/i18n",
    ],
  },
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js", ".jsx"],
      ".mjs": [".mts", ".mjs"],
      ".cjs": [".cts", ".cjs"],
    };
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              process.env.NODE_ENV === "development"
                ? `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://us.i.posthog.com https://us-assets.i.posthog.com${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ? " https://www.googletagmanager.com" : ""}`
                : `script-src 'self' 'unsafe-inline' https://us.i.posthog.com https://us-assets.i.posthog.com${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ? " https://www.googletagmanager.com" : ""}`,
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com data:",
              "img-src 'self' data: blob: https://*.posthog.com https://us.i.posthog.com",
              process.env.NODE_ENV === "development"
                ? `connect-src 'self' https://api.moneymatters.kaesava.au https://us.i.posthog.com https://*.ingest.us.sentry.io https://*.neonauth.ap-southeast-2.aws.neon.tech${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ? " https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com" : ""} http://localhost:* ws://localhost:*`
                : `connect-src 'self' https://api.moneymatters.kaesava.au https://us.i.posthog.com https://*.ingest.us.sentry.io https://*.neonauth.ap-southeast-2.aws.neon.tech${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ? " https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com" : ""}`,
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://us.i.posthog.com/:path*",
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/dashboard/setup",
        destination: "/setup",
        permanent: false,
      },
      {
        source: "/dashboard/paychecks",
        destination: "/dashboard/plan",
        permanent: false,
      },
      {
        source: "/dashboard/transactions",
        destination: "/dashboard/history",
        permanent: false,
      },
      {
        source: "/dashboard/pools",
        destination: "/dashboard/envelopes",
        permanent: false,
      },
      {
        source: "/dashboard/goals",
        destination: "/dashboard/envelopes",
        permanent: false,
      },
      {
        source: "/dashboard/accounts",
        destination: "/dashboard/bank-accounts",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
