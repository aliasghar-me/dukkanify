import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Logger } from "@nestjs/common";
import { ZodValidationPipe } from "nestjs-zod";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });

  app.use(cookieParser());

  // Every DTO is derived from a Zod schema in @dukkanify/core, so we validate
  // the HTTP boundary with the exact same contracts the domain uses. Invalid
  // bodies become 400s before any handler runs.
  app.useGlobalPipes(new ZodValidationPipe());

  app.enableCors({
    origin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
    credentials: true,
  });

  const port = Number(process.env.API_PORT ?? 4000);
  await app.listen(port);
  new Logger("Bootstrap").log(`Dukkanify API listening on :${port}`);
}

void bootstrap();
