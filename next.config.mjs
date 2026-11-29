export default {
  distDir: process.env.E2E_LOCAL_DB === "1" ? ".next-e2e" : ".next",
  devIndicators: false,
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
};
