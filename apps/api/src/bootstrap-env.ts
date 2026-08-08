import { config } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Loads the repo-root `.env` before anything else is imported.
 *
 * This must be the first import in `main.ts`, and it has to be a module rather
 * than a few lines inside it: TypeScript emits `require` calls in import order,
 * so a side-effect import is the only way to guarantee this runs before
 * `app.module` — and therefore before the module-level `env()` calls in
 * `AuthModule` and `AiController`, which are evaluated at import time.
 *
 * Why not `ConfigModule.forRoot({ envFilePath })`: that loads during module
 * *initialisation*, which is strictly after every module has been imported. The
 * import-time `env()` calls would already have thrown.
 *
 * The file is searched for upward from this directory because the process runs
 * with cwd=apps/api under `nest start` but cwd=repo-root under some runners, and
 * `dotenv`'s default of `cwd/.env` is wrong in the first case.
 *
 * `override` is deliberately left off: a real environment variable always wins,
 * so a container or CI runner that injects configuration is never shadowed by a
 * stray `.env` on disk. A missing file is not an error — in production there is
 * no `.env`, and configuration comes from the platform.
 */
function findEnvFile(startDir: string): string | null {
  let dir = startDir;
  for (let i = 0; i < 5; i++) {
    const candidate = join(dir, ".env");
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

const envFile = findEnvFile(__dirname);
if (envFile) config({ path: envFile });
