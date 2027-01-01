import { defineConfig } from "vitest/config";
export default defineConfig({
  server: {
    host: "127.0.0.1",
    strictPort: true,
    watch: {
      ignored: [
        "**/.tmp/**",
        "**/pb_data/**",
        "**/geo_data/**",
        "**/backups/**",
        "**/.tools/**",
      ],
    },
    fs: {
      deny: [
        ".env",
        ".env.*",
        "**/.git/**",
        "**/pb_data/**",
        "**/geo_data/**",
        "**/backups/**",
        "**/.tmp/**",
        "**/.tools/**",
        "**/*.{pem,key,db,ged,zip}",
      ],
    },
    proxy: { "/api": "http://127.0.0.1:8090" },
  },
  test: { include: ["tests/**/*.test.ts"] },
});
