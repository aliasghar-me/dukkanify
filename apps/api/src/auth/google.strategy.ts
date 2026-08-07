import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Strategy, type Profile, type VerifyCallback } from "passport-google-oauth20";
import { AuthService } from "./auth.service";
import { googleOAuthConfig } from "./auth.config";

/**
 * Google OAuth 2.0. On success we upsert the user by their Google id and hand
 * off to the controller, which mints our own JWT session cookie.
 *
 * Only registered when credentials are actually configured — see AuthModule.
 */
@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, "google") {
  constructor(private readonly auth: AuthService) {
    const config = googleOAuthConfig();
    if (!config) {
      // Unreachable via AuthModule, which registers this provider conditionally.
      throw new Error("GoogleStrategy constructed without OAuth credentials");
    }
    super({ ...config, scope: ["email", "profile"] });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<void> {
    const email = profile.emails?.[0]?.value;
    if (!email) return done(new Error("Google account has no email"), undefined);

    const user = await this.auth.upsertGoogleUser({
      googleId: profile.id,
      email,
      name: profile.displayName || email,
      avatarUrl: profile.photos?.[0]?.value,
    });
    done(null, user);
  }
}
