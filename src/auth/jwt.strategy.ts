import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserService } from '../user/user.service';

interface JwtPayload {
  sub: number;
  email: string;
  userType: string;
  iat?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly userService: UserService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'coresync-secret',
    });
  }

  /**
   * Recusa o token se a conta foi removida ou se a senha foi redefinida depois
   * que ele foi emitido (quem redefine a senha derruba os logins antigos).
   */
  async validate(payload: JwtPayload) {
    const user = await this.userService.findAuthState(payload.sub);
    if (!user) throw new UnauthorizedException();
    if (
      user.passwordChangedAt &&
      (payload.iat ?? 0) < Math.floor(user.passwordChangedAt.getTime() / 1000)
    ) {
      throw new UnauthorizedException();
    }
    return {
      id: payload.sub,
      email: payload.email,
      userType: payload.userType,
    };
  }
}
