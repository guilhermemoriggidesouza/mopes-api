import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../user/User.entity';
import { JwtService } from '@nestjs/jwt';
import mail, { MESSAGES } from '../../infra/mail';
import { compare } from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async login(login: string, pass: string): Promise<any> {
    const user = await this.userRepository.findOne({
      where: { login },
      relations: ['org', 'teamsCreated'],
    });
    // login inexistente cai no mesmo erro de senha errada (400), não em 500
    if (user && pass && (await compare(pass, user.password))) {
      const { password, teamsCreated, ...result } = user;
      return {
        access_token: this.jwtService.sign(result),
        route: user.role,
        isMatriz: user.org?.matriz,
      };
    }
    throw new BadRequestException('Error on login');
  }

  /**
   * Usuário atual da sessão, lido do banco (sem senha). A role vem daqui e não
   * do token: os tokens não expiram, então a role gravada neles pode estar velha.
   */
  async findSessionUser(
    id: number | string,
  ): Promise<Omit<User, 'password'> | undefined> {
    if (!id) return undefined;
    const user = await this.userRepository.findOne(id, { relations: ['org'] });
    if (!user) return undefined;
    const { password, teamsCreated, ...session } = user;
    return session;
  }

  /** Valida um token cru ("bearer xxx" ou só "xxx") e devolve o usuário da sessão. */
  async userFromToken(
    rawToken?: string,
  ): Promise<Omit<User, 'password'> | undefined> {
    if (!rawToken) return undefined;
    const token = rawToken.replace(/^bearer\s+/i, '');
    try {
      const payload: any = this.jwtService.verify(token, {
        ignoreExpiration: true,
      });
      return await this.findSessionUser(payload?.id);
    } catch {
      return undefined;
    }
  }

  async recoverPass(email: string, origin: string): Promise<any> {
    const user = await this.userRepository.findOne({
      where: { email },
      relations: ['org', 'teamsCreated'],
    });
    if (!user) {
      throw new BadRequestException('EMAILDONTFIND');
    }

    const { password, teamsCreated, ...result } = user;
    const access_token = this.jwtService.sign(result);
    await mail.sendMail(
      user.email,
      MESSAGES.PASSWORD_RECOVER.subject,
      MESSAGES.PASSWORD_RECOVER.body({
        name: user.name,
        link: `${origin}/recover-password/?id=${user.id}&tempAuth=${encodeURI(
          access_token,
        )}&action=CP`,
      }),
    );
    return { ok: true };
  }
}
