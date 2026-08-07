import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Strategy } from "passport-jwt";
import type { Request } from "express";
import { PrismaService } from "../common/prisma/prisma.service";
import { SESSION_COOKIE } from "../common/config/session";
import { env } from "../common/config/env";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

/** Reads the JWT from an httpOnly cookie (falls back to Bearer header). */
function extractJwt(req: Request): string | null {
  const cookieToken = (req.cookies as Record<string, string> | undefined)?.[
    SESSION_COOKIE
  ];
  if (cookieToken) return cookieToken;
  const auth = req.headers.authorization;
  if (auth?.startsWith("Bearer ")) return auth.slice(7);
  return null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: extractJwt,
      ignoreExpiration: false,
      secretOrKey: env().JWT_SECRET,
    });
  }

  // The returned value becomes req.user. We re-load from the DB so a deleted
  // user can't keep acting on a still-valid token.
  async validate(payload: { sub: string }): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user) throw new UnauthorizedException();
    return { id: user.id, email: user.email, name: user.name };
  }
}
