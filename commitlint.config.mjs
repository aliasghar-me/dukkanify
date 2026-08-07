/**
 * Conventional Commits, with the scopes this repo actually uses.
 *
 * The scope list is deliberately closed: it forces a commit to name which part
 * of the system it touches, which is what makes `git log --oneline` readable a
 * month later and keeps changes from sprawling across packages.
 */
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "type-enum": [
      2,
      "always",
      [
        "feat",
        "fix",
        "refactor",
        "perf",
        "test",
        "docs",
        "build",
        "ci",
        "chore",
        "style",
        "revert",
      ],
    ],
    "scope-enum": [
      2,
      "always",
      [
        "core", // the shared StoreDefinition contract
        "api", // NestJS backend
        "web", // Next.js frontend
        "db", // Prisma schema and migrations
        "auth",
        "ai",
        "store",
        "editor",
        "ci",
        "deps",
      ],
    ],
    // Scope is encouraged but not mandatory: repo-wide changes (tooling, docs)
    // legitimately have none.
    "scope-empty": [0],
    "subject-case": [2, "never", ["upper-case", "pascal-case", "start-case"]],
    "header-max-length": [2, "always", 100],
    "body-max-line-length": [2, "always", 100],
  },
};
