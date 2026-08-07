import { Logger, Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { GoogleStrategy } from "./google.strategy";
import { JwtStrategy } from "./jwt.strategy";
import { isGoogleOAuthConfigured } from "./auth.config";
import { env } from "../common/config/env";

/**
 * The Google strategy is registered only when credentials are present.
 * passport-oauth2 throws at construction on a blank clientID, which would take
 * the entire API down on boot — so an unconfigured install degrades to "sign-in
 * unavailable" (see GoogleAuthGuard) rather than "nothing runs at all".
 */
const googleConfigured = isGoogleOAuthConfigured();
if (!googleConfigured) {
  new Logger("AuthModule").warn(
    "Google OAuth is not configured — /auth/google will return 503. " +
      "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or ENABLE_DEV_LOGIN=true for local dev.",
  );
}

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      // Validated at boot: `env()` refuses to start in production with the
      // placeholder secret or anything shorter than 32 characters.
      secret: env().JWT_SECRET,
      signOptions: { expiresIn: `${env().SESSION_TTL_DAYS}d` },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, ...(googleConfigured ? [GoogleStrategy] : [])],
  // JwtModule is exported so the global rate-limit guard can identify the
  // caller from the session cookie before the route's auth guard has run.
  exports: [AuthService, JwtStrategy, PassportModule, JwtModule],
})
export class AuthModule {}
