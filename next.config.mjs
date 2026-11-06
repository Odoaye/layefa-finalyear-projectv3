import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Keep the framework's development launcher from covering mobile form actions.
  devIndicators: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
      },
    ],
  },
  outputFileTracingRoot: dirname(fileURLToPath(import.meta.url)),
  // Next.js 15: turbopack is stable and default for dev
  experimental: {
    // optimizePackageImports for shadcn/radix components
    optimizePackageImports: ['lucide-react', 'framer-motion', 'recharts'],
  },
};

export default nextConfig;
