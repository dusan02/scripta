import { withSentryConfig } from '@sentry/nextjs';
import bundleAnalyzer from '@next/bundle-analyzer';

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [
      {
        // CORS headers for API routes — restrict origins in production
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: process.env.NEXTAUTH_URL || 'https://verifa.sk' },
          { key: 'Access-Control-Allow-Methods', value: 'GET, POST, PATCH, DELETE, OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization, x-worker-secret, svix-id, svix-timestamp, svix-signature' },
          { key: 'Access-Control-Allow-Credentials', value: 'true' },
          { key: 'Access-Control-Max-Age', value: '86400' },
        ],
      },
      {
        // Security headers for all routes
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://va.vercel-scripts.com https://cdn.paddle.com https://sandbox-cdn.paddle.com https://*.paddle.com https://public.profitwell.com https://www.googletagmanager.com",
              "style-src 'self' 'unsafe-inline' https://cdn.paddle.com https://sandbox-cdn.paddle.com https://*.paddle.com",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data: https://cdn.paddle.com https://sandbox-cdn.paddle.com https://*.paddle.com",
              "connect-src 'self' https://api.stripe.com https://o4508039984754688.ingestion.us.sentry.io https://api.paddle.com https://sandbox-api.paddle.com https://cdn.paddle.com https://sandbox-cdn.paddle.com https://*.paddle.com https://public.profitwell.com https://www.google-analytics.com https://region1.google-analytics.com",
              "frame-src 'self' https://js.stripe.com https://*.paddle.com",
              "object-src 'none'",
              "base-uri 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Short memorable alias — ranking authority stays on /slovnik/orsr
      { source: '/orsr', destination: '/slovnik/orsr', permanent: true },
    ];
  },
};

export default withBundleAnalyzer(withSentryConfig(nextConfig, {
  silent: true,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  hideSourceMaps: true,
  webpack: {
    // Do NOT auto-wrap server components — wrapServerComponentWithSentry reads
    // request headers for trace propagation, which forces dynamic rendering and
    // disables ISR/CDN caching on public pages. Error capture still works via
    // global-error.tsx + instrumentation.ts.
    autoInstrumentServerFunctions: false,
    // Same reason: the app-directory wrapper wraps EVERY server component
    // (pages/layouts) with wrapServerComponentWithSentry → headers() read →
    // all routes become ƒ Dynamic and ISR (revalidate) is silently disabled.
    autoInstrumentAppDirectory: false,
    // Tree-shake Sentry debug code from the client bundle
    treeshake: {
      removeDebugLogging: true,
    },
  },
}));
