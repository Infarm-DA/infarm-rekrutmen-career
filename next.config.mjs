/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Body kecil saja — semua submit test berupa JSON ringkas.
    serverActions: { bodySizeLimit: '1mb' },
  },
};

export default nextConfig;
