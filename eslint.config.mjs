import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,
  {
    // Full page loads are deliberate: workspaces live on other subdomains,
    // /welcome is a route handler, and sign-in/out resets client state.
    rules: { "@next/next/no-location-assign-relative-destination": "off" },
  },
  {
    // These render user images the way social platforms do, not page assets.
    files: ["src/components/PostPreview.js", "src/components/BrandAvatar.js"],
    rules: { "@next/next/no-img-element": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
