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
import { GoogleAuthGuard } from "./google-auth.guard";
import { CurrentUser } from "./current-user.decorator";
import type { AuthUser } from "./jwt.strategy";
import { isDevLoginEnabled } from "./auth.config";

const SESSION_COOKIE = "dukkanify_session";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Kicks off the Google OAuth flow. */
  @Get("google")
  @UseGuards(GoogleAuthGuard)
  googleLogin(): void {
    // Redirects to Google — handled by the strategy.
  }

  /** OAuth callback: mint a session cookie and bounce back to the web app. */
  @Get("google/callback")
  @UseGuards(GoogleAuthGuard)
  googleCallback(@Req() req: Request, @Res() res: Response): void {
    const user = req.user as { id: string };
    this.setSessionCookie(res, user.id);
    const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:3000";
    res.redirect(`${webOrigin}/dashboard`);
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
    res.cookie(SESSION_COOKIE, this.auth.signSession(userId), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  /** Returns the authenticated user, or 401. Used by the web app on load. */
  @Get("me")
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }

  /** Clears the session cookie. */
  @Get("logout")
  logout(@Res() res: Response): void {
    res.clearCookie(SESSION_COOKIE);
    const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:3000";
    res.redirect(webOrigin);
  }
}
