import config from 'src/config';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthService } from '../auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly authService: AuthService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: true,
      secretOrKey: config.secret_key,
    });
  }

  // o token só prova quem é; role/org vêm do banco (usuário apagado perde acesso)
  async validate(payload: any) {
    const user = await this.authService.findSessionUser(payload?.id);
    if (!user) throw new UnauthorizedException();
    return user;
  }
}
