import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // Only the release workflow sets this, to pack the site into a container.
  output: process.env.STANDALONE ? 'standalone' : undefined,
  turbopack: { root: import.meta.dirname },
  // 90 is for the portrait, which should look like the original.
  images: { qualities: [75, 90] },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default config;
