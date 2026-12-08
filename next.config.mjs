/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["unpdf", "exceljs"],
  experimental: { serverActions: { bodySizeLimit: "50mb" } },
  // Static marketing pages: public/landing.html at / and public/sample.html at /sample.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/landing.html" },
        { source: "/sample", destination: "/sample.html" },
      ],
    };
  },
  async redirects() {
    return [{ source: "/pack/sample", destination: "/sample", permanent: true }];
  },
};
export default nextConfig;
