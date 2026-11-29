import { networkInterfaces } from "node:os";

const detectedLanHosts = Object.values(networkInterfaces())
  .flat()
  .filter((iface) => iface && !iface.internal && iface.family === "IPv4")
  .map((iface) => iface.address);

const rfc1918DevOrigins = [
  "127.0.0.1",
  "localhost",
  "*.local",
  "10.*.*.*",
  "192.168.*.*",
  ...Array.from({ length: 16 }, (_, i) => `172.${16 + i}.*.*`),
];

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");

export default {
  ...(basePath ? { basePath } : {}),
  distDir: process.env.E2E_LOCAL_DB === "1" ? ".next-e2e" : ".next",
  devIndicators: false,
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  allowedDevOrigins: Array.from(
    new Set([...rfc1918DevOrigins, ...detectedLanHosts]),
  ),
};
