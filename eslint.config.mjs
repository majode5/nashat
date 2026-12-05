import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

/**
 * ESLint flat config.
 *
 * Besides the Next.js presets, this file encodes the architectural module
 * boundaries described in docs/ARCHITECTURE.md so violations fail CI:
 *
 * 1. A feature may only be consumed through its public entry points
 *    (`@/features/<name>` for client-safe code, `@/features/<name>/server`
 *    for server-only code). Deep imports into another feature are forbidden.
 * 2. Generic UI (`src/components/ui`, `src/components/layout`) must not depend
 *    on features, repositories or services — it receives data through props.
 * 3. Pure domain code (`src/features/x/domain`) must not perform I/O.
 */
const featureEntryRule = {
  group: ["@/features/*/*", "!@/features/*/server"],
  message:
    "Import features only through their public API: '@/features/<name>' or '@/features/<name>/server'. See docs/ARCHITECTURE.md#module-boundaries.",
};

const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    ignores: [".next/**", "node_modules/**", "coverage/**", "next-env.d.ts"],
  },
  {
    rules: {
      "no-restricted-imports": ["error", { patterns: [featureEntryRule] }],
      "@typescript-eslint/consistent-type-imports": ["warn", { prefer: "type-imports" }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["src/components/ui/**", "src/components/layout/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            featureEntryRule,
            {
              group: [
                "@/features/*",
                "@/repositories/*",
                "@/services/*",
                "@/lib/supabase/*",
                "@/lib/db",
                "@/lib/db/*",
              ],
              message: "Generic UI components must stay presentation-only. Pass data in through props.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/*/domain/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            featureEntryRule,
            {
              group: [
                "@/lib/supabase/*",
                "@/lib/db",
                "@/lib/db/*",
                "@/repositories/*",
                "@/services/*",
                "next/*",
                "react",
                "server-only",
              ],
              message: "Domain modules contain pure business rules only (no I/O, no framework code).",
            },
          ],
        },
      ],
    },
  },
];

export default config;
