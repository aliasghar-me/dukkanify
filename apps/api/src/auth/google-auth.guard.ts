import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { isGoogleOAuthConfigured } from "./auth.config";

/**
 * Google OAuth guard that fails with an explanation instead of passport's
 * opaque "Unknown authentication strategy" when credentials aren't configured.
 * The API still boots and every other route keeps working.
 */
@Injectable()
export class GoogleAuthGuard extends AuthGuard("google") {
  override canActivate(context: ExecutionContext) {
    if (!isGoogleOAuthConfigured()) {
      throw new ServiceUnavailableException(
        "Google sign-in is not configured. Set GOOGLE_CLIENT_ID and " +
          "GOOGLE_CLIENT_SECRET in .env, or set ENABLE_DEV_LOGIN=true to sign in " +
          "as the seeded demo user for local development.",
      );
    }
    return super.canActivate(context);
  }
}
