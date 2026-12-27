import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Stills of the films in the archive. Our server fetches them, so visitors do not contact
  // YouTube before they press play.
  images: { remotePatterns: [new URL("https://i.ytimg.com/vi/**")] },
  // The Roman page had its own address before there were three telescopes.
  redirects: async () => [
    { source: "/roman", destination: "/telescopes/roman", permanent: true },
  ],
  turbopack: {
    resolveAlias: {
      // Unused parts of satellite.js. Bundling them makes the build hang.
      "#wasm-single-thread": "./src/lib/orbit/no-wasm.ts",
      "#wasm-multi-thread": "./src/lib/orbit/no-wasm.ts",
    },
  },
};

export default nextConfig;
