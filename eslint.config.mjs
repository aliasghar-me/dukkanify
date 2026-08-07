import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";
import { FlatCompat } from "@eslint/eslintrc";

// eslint-config-next is still eslintrc-shaped, so we bridge it into flat config
// rather than hand-rolling the React/a11y/Next rule set ourselves.
const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

/**
 * One flat config for the whole workspace.
 *
 * The base rules are shared so `packages/core`, the NestJS API and the Next.js
 * app are held to the same standard; the per-app blocks below only add what is
 * genuinely framework-specific (decorator metadata in Nest, React/JSX in Next).
 * `eslint-config-prettier` is last so formatting is Prettier's job alone.
 */
export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/coverage/**",
      "apps/api/prisma/migrations/**",
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    rules: {
      // Unused code is a maintainability smell, but leading-underscore args are
      // an intentional "declared for the signature, unused on purpose" marker.
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      // The whole thesis of this codebase is that untrusted data is validated,
      // never assumed — so an unchecked `any` is a real defect here.
      "@typescript-eslint/no-explicit-any": "error",
      eqeqeq: ["error", "smart"],
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },
  },

  // NestJS: `emitDecoratorMetadata` turns constructor parameter *types* into
  // runtime values for dependency injection, and `@Body() dto: SomeDto` needs the
  // DTO class at runtime for validation. ESLint can't see either, so it would
  // "helpfully" rewrite those to `import type` and break DI at runtime. The rule
  // has to be off here — this is a correctness constraint, not a style choice.
  {
    files: ["apps/api/**/*.ts"],
    rules: {
      "@typescript-eslint/consistent-type-imports": "off",
      "@typescript-eslint/no-extraneous-class": "off",
    },
  },

  // The seed script and Nest bootstrap are CLI surfaces; logging is the point.
  {
    files: ["apps/api/prisma/seed.ts", "apps/api/src/main.ts"],
    rules: { "no-console": "off" },
  },

  // Next.js app: React, hooks, a11y and Next's own correctness rules.
  ...compat
    .extends("next/core-web-vitals")
    .map((config) => ({ ...config, files: ["apps/web/**/*.{ts,tsx}"] })),
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    settings: { next: { rootDir: "apps/web" } },
  },

  prettier,
);
