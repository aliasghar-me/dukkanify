import { Logger, Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { GoogleStrategy } from "./google.strategy";
import { JwtStrategy } from "./jwt.strategy";
import { isGoogleOAuthConfigured } from "./auth.config";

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
      secret: process.env.JWT_SECRET ?? "change-me-in-production",
      signOptions: { expiresIn: "7d" },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    ...(googleConfigured ? [GoogleStrategy] : []),
  ],
  exports: [AuthService, JwtStrategy, PassportModule],
})
export class AuthModule {}
