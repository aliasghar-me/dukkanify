import { Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { PrismaService } from "../common/prisma/prisma.service";

interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async upsertGoogleUser(profile: GoogleProfile) {
    return this.prisma.user.upsert({
      where: { googleId: profile.googleId },
      update: {
        email: profile.email,
        name: profile.name,
        avatarUrl: profile.avatarUrl,
      },
      create: {
        googleId: profile.googleId,
        email: profile.email,
        name: profile.name,
        avatarUrl: profile.avatarUrl,
      },
    });
  }

  /**
   * The demo user the seed script creates. Idempotent, so dev login works even
   * on a database that was migrated but never seeded. Only ever reached from
   * the dev-login route, which is gated by `isDevLoginEnabled()`.
   */
  findOrCreateDemoUser() {
    return this.upsertGoogleUser({
      googleId: "demo-google-id",
      email: "abdullah@dukkanify.ae",
      name: "Abdullah",
    });
  }

  /** Signs a short-lived session token. */
  signSession(userId: string): string {
    return this.jwt.sign({ sub: userId });
  }
}
