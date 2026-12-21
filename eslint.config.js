import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist",
      "node_modules",
      "coverage",
      // Maintenance scripts & Supabase (Deno) edge functions are not part of the
      // bundled app and use different conventions.
      "scripts",
      "supabase/functions",
      // Ambient type shims intentionally use `any`.
      "**/*.d.ts",
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
      // The codebase deliberately uses `any` in a few integration points
      // (3Dmol/SmilesDrawer globals, Supabase payloads). Keep it as a warning.
      "@typescript-eslint/no-explicit-any": "warn",
      // Empty catch blocks are used intentionally for best-effort cleanup.
      "no-empty": ["warn", { allowEmptyCatch: true }],
    },
  },
);
