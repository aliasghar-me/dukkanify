import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { AuthUser } from "./jwt.strategy";

/**
 * Injects the authenticated user derived from the JWT — never from client input.
 * Controllers use `@CurrentUser()` so ownership checks are based on the verified
 * identity, closing the "trust userId from the browser" hole.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user as AuthUser;
  },
);
