import { Controller, Get, Req, Res, UseGuards } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { JwtAuthGuard } from "./jwt-auth.guard";
import { CurrentUser } from "./current-user.decorator";
import type { AuthUser } from "./jwt.strategy";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Kicks off the Google OAuth flow. */
  @Get("google")
  @UseGuards(AuthGuard("google"))
  googleLogin(): void {
    // Redirects to Google — handled by the strategy.
  }

  /** OAuth callback: mint a session cookie and bounce back to the web app. */
  @Get("google/callback")
  @UseGuards(AuthGuard("google"))
  googleCallback(@Req() req: Request, @Res() res: Response): void {
    const user = req.user as { id: string };
    const token = this.auth.signSession(user.id);

    res.cookie("dukkanify_session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:3000";
    res.redirect(`${webOrigin}/dashboard`);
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
    res.clearCookie("dukkanify_session");
    res.json({ ok: true });
  }
}
