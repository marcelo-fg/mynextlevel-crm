/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ["@react-pdf/renderer", "sharp", "heic-convert"],
  },
};

export default nextConfig;
