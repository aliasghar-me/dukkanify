// Must precede every other import: it loads the repo-root .env, and the module
// graph below reads configuration at import time. See bootstrap-env.ts.
import "./bootstrap-env";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Logger } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { ZodValidationPipe } from "nestjs-zod";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { env } from "./common/config/env";

/**
 * Boot sequence. Order matters: the environment is validated before anything
 * else so a misconfigured deploy fails loudly at startup, and the security
 * middleware is installed before any route handler can run.
 */
async function bootstrap(): Promise<void> {
  // Throws with a readable list of problems if the environment is invalid.
  const config = env();

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: false,
  });

  // Behind a load balancer, `req.ip` is the balancer without this — which would
  // collapse every user into a single rate-limit bucket.
  app.set("trust proxy", 1);

  app.use(
    helmet({
      // The API serves JSON, never HTML, so the restrictive defaults are free.
      // COEP is disabled because it has no meaning for a pure JSON API and
      // breaks the OAuth redirect chain in some browsers.
      crossOriginEmbedderPolicy: false,
      // The OAuth callback redirects to the web origin, which is cross-origin.
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );

  app.use(cookieParser());

  // A generated store definition is a few tens of KB; anything approaching a
  // megabyte is either a bug or an attempt to exhaust memory. Rejected with 413
  // before the body is buffered.
  //
  // Nest's own `useBodyParser` rather than `app.use(express.json(...))`: express
  // is a transitive dependency of @nestjs/platform-express, not a direct one, so
  // importing it works in development and then fails at runtime under pnpm's
  // strict node_modules. This routes through the adapter instead.
  app.useBodyParser("json", { limit: "512kb" });
  app.useBodyParser("urlencoded", { limit: "64kb", extended: false });

  // Every DTO is derived from a Zod schema in @dukkanify/core, so we validate
  // the HTTP boundary with the exact same contracts the domain uses. Invalid
  // bodies become 400s before any handler runs.
  app.useGlobalPipes(new ZodValidationPipe());

  app.enableCors({
    origin: config.WEB_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    // The browser needs to read the correlation id to report it in a bug.
    exposedHeaders: ["x-request-id"],
  });

  // Give in-flight requests a chance to finish on SIGTERM, and let Prisma close
  // its pool cleanly.
  app.enableShutdownHooks();

  await app.listen(config.API_PORT);
  new Logger("Bootstrap").log(
    `Dukkanify API listening on :${config.API_PORT} ` +
      `(env=${config.NODE_ENV}, ai=${config.AI_PROVIDER})`,
  );
}

void bootstrap().catch((error: unknown) => {
  // Configuration failures happen before the Nest logger exists, so this is the
  // one place a bare console call is the right tool. Only the message is
  // printed — a stack trace here would be noise, since the message from
  // `validateEnv` already lists exactly which variables are wrong.
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
