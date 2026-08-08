import {
  Controller,
  Get,
  NotFoundException,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { GoogleAuthGuard, GoogleCallbackGuard } from "./google-auth.guard";
import { CurrentUser } from "./current-user.decorator";
import type { AuthUser } from "./jwt.strategy";
import { isDevLoginEnabled, isGoogleOAuthConfigured } from "./auth.config";
import { SESSION_COOKIE } from "../common/config/session";
import { env, sessionCookieOptions } from "../common/config/env";
import { MetricsService } from "../common/observability/metrics.service";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly metrics: MetricsService,
  ) {}

  /**
   * Which sign-in methods this deployment can actually complete.
   *
   * The web app asks before rendering the sign-in screen, so it never offers a
   * button that is guaranteed to fail. Without this it showed "Continue with
   * Google" unconditionally, and an install with no OAuth credentials — the
   * documented default — dead-ended on a 503 with no other way in.
   *
   * Deliberately public and boolean-only: it reveals no configuration values,
   * and an unauthenticated caller learning that Google sign-in exists is
   * evident from the login page anyway.
   */
  @Get("providers")
  providers(): { google: boolean; devLogin: boolean } {
    return { google: isGoogleOAuthConfigured(), devLogin: isDevLoginEnabled() };
  }

  /** Kicks off the Google OAuth flow. */
  @Get("google")
  @UseGuards(GoogleAuthGuard)
  googleLogin(): void {
    // Redirects to Google — handled by the strategy.
  }

  /** OAuth callback: mint a session cookie and bounce back to the web app. */
  @Get("google/callback")
  @UseGuards(GoogleCallbackGuard)
  googleCallback(@Req() req: Request, @Res() res: Response): void {
    const user = req.user as { id: string };
    this.setSessionCookie(res, user.id);
    this.metrics.increment("authentication_success");
    res.redirect(`${env().WEB_ORIGIN}/dashboard`);
  }

  /**
   * Local-development sign-in as the seeded demo user, so the app is fully
   * demoable before anyone has Google credentials. Returns 404 unless
   * ENABLE_DEV_LOGIN=true and NODE_ENV is not production — off by default, and
   * indistinguishable from a non-existent route when off.
   */
  @Post("dev-login")
  async devLogin(@Res() res: Response): Promise<void> {
    if (!isDevLoginEnabled()) throw new NotFoundException();
    const user = await this.auth.findOrCreateDemoUser();
    this.setSessionCookie(res, user.id);
    res.json({ id: user.id, email: user.email, name: user.name });
  }

  private setSessionCookie(res: Response, userId: string): void {
    const config = env();
    res.cookie(SESSION_COOKIE, this.auth.signSession(userId), {
      ...sessionCookieOptions(config),
      maxAge: config.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
    });
  }

  /** Returns the authenticated user, or 401. Used by the web app on load. */
  @Get("me")
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }

  /**
   * Clears the session cookie.
   *
   * `clearCookie` only removes a cookie whose path, domain, sameSite and secure
   * flags match the ones it was set with — mismatch them and the browser keeps
   * the cookie and the user stays silently signed in. Both sides derive their
   * options from `sessionCookieOptions`, so they cannot drift.
   */
  @Get("logout")
  logout(@Res() res: Response): void {
    const config = env();
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions(config));
    res.redirect(config.WEB_ORIGIN);
  }
}
