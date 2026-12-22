import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import playwright from "eslint-plugin-playwright";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "playwright-report/**",
    "test-results/**",
    "blob-report/**",
    "playwright/.auth/**",
  ]),
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Every Playwright call returns a promise; one left without await runs out of order.
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["tests/**/*.ts"],
    ...playwright.configs["flat/recommended"],
    rules: {
      ...playwright.configs["flat/recommended"].rules,
      "playwright/expect-expect": "error",
      "playwright/no-wait-for-timeout": "error",
      "playwright/no-force-option": "error",
      // CSS and XPath belong in pages/, where a comment can say why a role would not do.
      "playwright/no-raw-locators": "error",
      "playwright/prefer-web-first-assertions": "error",
      "playwright/no-conditional-in-test": "error",
      // One describe per file, named after the feature the file covers.
      "playwright/require-top-level-describe": "error",
    },
  },
  {
    // The setup project signs the accounts in; signIn() checks the session itself.
    files: ["tests/**/*.setup.ts"],
    rules: {
      "playwright/require-top-level-describe": "off",
      "playwright/expect-expect": "off",
    },
  },
  {
    files: ["eslint.config.mjs"],
    extends: [tseslint.configs.disableTypeChecked],
  },
]);
