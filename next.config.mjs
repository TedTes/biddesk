/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["unpdf", "exceljs"],
  experimental: { serverActions: { bodySizeLimit: "50mb" } },
  // The static landing page (public/index.html, from the getbiddesk-site bundle) is served at /.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/index.html" }] };
  },
  async redirects() {
    return [{ source: "/pack/sample", destination: "/sample", permanent: true }];
  },
};
export default nextConfig;
