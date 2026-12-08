/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["unpdf", "exceljs"],
  experimental: { serverActions: { bodySizeLimit: "50mb" } },
  // The static landing page (public/landing.html, site/index.html from the getbiddesk-site zip) is served at /.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/landing.html" }] };
  },
  async redirects() {
    return [{ source: "/pack/sample", destination: "/sample", permanent: true }];
  },
};
export default nextConfig;
