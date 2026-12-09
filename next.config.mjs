/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["unpdf", "exceljs"],
  experimental: { serverActions: { bodySizeLimit: "50mb" } },
  // Static landing page: public/landing.html at /.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/landing.html" }] };
  },
  async redirects() {
    // The sample is a real shared pack. Temporary redirects, so the target can change later.
    const SAMPLE = "/p/Msu6Uura-X6D8y3KG2iQag";
    return [
      { source: "/sample", destination: SAMPLE, permanent: false },
      { source: "/pack/sample", destination: SAMPLE, permanent: false },
    ];
  },
};
export default nextConfig;
