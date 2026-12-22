import { plugin as shadcn } from "@shadcn/lint";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["dist/**", "dist-cli/**", "dist-embed/**"],
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      shadcn,
      "react-hooks": reactHooks,
    },
    rules: {
      // @shadcn/lint is registered only; Tailwind-specific policies are not enabled for Mantine.
      ...reactHooks.configs.flat["recommended-latest"].rules,
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              importNames: ["memo", "useCallback", "useMemo"],
              message: "React Compiler handles memoization. Prefer plain values and functions.",
              name: "react",
            },
          ],
        },
      ],
    },
  },
);
