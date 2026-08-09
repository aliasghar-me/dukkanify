import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import type { Request, Response } from "express";
import { isGoogleOAuthConfigured } from "./auth.config";
import { env, sessionCookieOptions } from "../common/config/env";
import { OAuthExchangeFailedError, OAuthStateInvalidError } from "./auth.errors";
import {
  OAUTH_STATE_COOKIE,
  createOAuthState,
  oauthStateCookieOptions,
  verifyOAuthState,
} from "./oauth-state";

/**
 * Shared behaviour for both ends of the Google flow: fail with an explanation
 * instead of passport's opaque "Unknown authentication strategy" when
 * credentials aren't configured. The API still boots and every other route
 * keeps working.
 */
abstract class ConfiguredGoogleGuard extends AuthGuard("google") {
  protected assertConfigured(): void {
    if (isGoogleOAuthConfigured()) return;
    throw new ServiceUnavailableException(
      "Google sign-in is not configured. Set GOOGLE_CLIENT_ID and " +
        "GOOGLE_CLIENT_SECRET in .env, or set ENABLE_DEV_LOGIN=true to sign in " +
        "as the seeded demo user for local development.",
    );
  }
}

/**
 * Starts the flow. Mints a signed `state` token, sends it to Google as the
 * `state` parameter, and drops the same value into a short-lived cookie so the
 * callback can prove the response came back to the browser that started it.
 */
@Injectable()
export class GoogleAuthGuard extends ConfiguredGoogleGuard {
  override canActivate(context: ExecutionContext) {
    this.assertConfigured();
    return super.canActivate(context);
  }

  /**
   * Nest calls this to build passport's options, which is the one hook that
   * runs per-request before the redirect is issued — so it is also where the
   * matching cookie has to be set.
   */
  override getAuthenticateOptions(context: ExecutionContext): { state: string } {
    const config = env();
    const state = createOAuthState(config.JWT_SECRET);

    const res = context.switchToHttp().getResponse<Response>();
    res.cookie(
      OAUTH_STATE_COOKIE,
      state,
      oauthStateCookieOptions(sessionCookieOptions(config)),
    );

    return { state };
  }
}

/**
 * Finishes the flow. Verifies the `state` echoed back by Google against the
 * cookie before letting passport exchange the authorization code — see
 * `oauth-state.ts` for what this stops.
 */
@Injectable()
export class GoogleCallbackGuard extends ConfiguredGoogleGuard {
  override canActivate(context: ExecutionContext) {
    this.assertConfigured();

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const config = env();

    const result = verifyOAuthState({
      token: typeof req.query.state === "string" ? req.query.state : undefined,
      cookie: (req.cookies as Record<string, string> | undefined)?.[OAUTH_STATE_COOKIE],
      secret: config.JWT_SECRET,
    });

    // Single-use, and cleared on failure too: leaving a rejected token in place
    // lets an attacker keep retrying it against the same browser.
    //
    // Cleared through the *same* helper that set it. A browser only removes a
    // cookie when path, domain, secure and sameSite all match, and this cookie
    // downgrades SameSite=Strict to Lax so it survives the redirect back from
    // Google. Clearing it with the session cookie's raw options therefore left
    // it in place under COOKIE_SAMESITE=strict, and the single-use guarantee
    // died silently — the same class of mismatch documented on `logout`.
    //
    // `maxAge` is dropped: Express recomputes `expires` from it, so passing the
    // set-options wholesale replaces the deletion's epoch expiry with one ten
    // minutes in the future — re-setting an empty cookie rather than removing
    // it. The value being blank still defeats verification, so the single-use
    // property held either way, but the cookie lingered.
    const { maxAge: _lifetime, ...clearOptions } = oauthStateCookieOptions(
      sessionCookieOptions(config),
    );
    res.clearCookie(OAUTH_STATE_COOKIE, clearOptions);

    if (!result.ok) throw new OAuthStateInvalidError(result.reason);

    return super.canActivate(context);
  }

  /**
   * Passport hands every outcome of the exchange through here. Anything that is
   * not a user becomes a domain error, so the filter can answer with a status
   * that means something instead of letting a provider exception escape as 500.
   */
  override handleRequest<TUser = unknown>(
    err: unknown,
    user: TUser | false,
    _info: unknown,
  ): TUser {
    if (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new OAuthExchangeFailedError(detail);
    }
    // Passport can decline without throwing — no error and no user. Falling
    // through here would mint a session cookie for `undefined`.
    if (!user) throw new OAuthExchangeFailedError("no user returned by provider");
    return user;
  }
}
