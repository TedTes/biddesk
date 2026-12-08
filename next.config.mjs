/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["unpdf", "exceljs"],
  experimental: { serverActions: { bodySizeLimit: "50mb" } },
};
export default nextConfig;
