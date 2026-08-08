import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from '../../modules/auth/application/auth.service';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private reflector: Reflector,
    private readonly authService: AuthService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<{
      headers?: { authorization?: string };
      user?: unknown;
    }>();
    const header = request.headers?.authorization;
    const bearer = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;

    if (bearer?.startsWith('lm_')) {
      const payload = await this.authService.validateApiKey(bearer);
      if (!payload) {
        throw new UnauthorizedException('API key inválida ou revogada');
      }
      request.user = payload;
      return true;
    }

    return (await super.canActivate(context)) as boolean;
  }
}
