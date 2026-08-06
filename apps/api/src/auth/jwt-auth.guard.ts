import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

/** Protects routes; populates req.user from the validated JWT. */
@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {}
