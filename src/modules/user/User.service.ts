import { BadRequestException, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './User.entity';
import { Player } from '../player/Player.entity';
import { hash, genSalt } from 'bcrypt';
import { Role } from 'src/infra/role.enum';
import { isAdmin, Requester } from '../auth/access';
import { normalizeBirthday } from './birthday';

// roles que alguém pode escolher sozinho no cadastro público
const SELF_SIGN_ROLES: string[] = [Role.Player, Role.Coach];
// campos que só admin pode alterar
const ADMIN_ONLY_FIELDS = ['role', 'orgId', 'playerId'];

@Injectable()
export class UserService {
  constructor(
    private readonly jwtService: JwtService,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Player)
    private readonly playerRepository: Repository<Player>,
  ) {}

  async create(UserRequest: User, requester?: Requester): Promise<User> {
    if (!isAdmin(requester) && !SELF_SIGN_ROLES.includes(UserRequest.role)) {
      throw new BadRequestException('INVALIDROLE');
    }
    UserRequest.birthday = normalizeBirthday(UserRequest.birthday);
    let user = await this.userRepository.findOne({
        where: [{ login: UserRequest.login }, { email: UserRequest.email }],
      }),
      player: Player;

    if (user) {
      const type = user.login == UserRequest.login ? 'login' : 'email';
      throw new BadRequestException(
        `{{${type}}} for player {{${UserRequest.name}} already exists`,
      );
    }
    UserRequest.password = await hash(UserRequest.password, await genSalt());
    const userInserted = await this.userRepository.save(UserRequest);
    if (UserRequest.role == 'player') {
      player = await this.playerRepository.save({
        name: UserRequest.name,
        userId: userInserted.id,
      });
    }
    this.userRepository.update(userInserted.id, { playerId: player?.id });
    return UserRequest;
  }

  async findAll(): Promise<User[]> {
    return this.userRepository.find();
  }

  async findOne({ id, where }: { id?: string; where?: any }): Promise<User> {
    return this.userRepository.findOne(id, {
      where,
      relations: ['org', 'teamsCreated'],
    });
  }

  async remove({ id, where }: { id?: string; where?: any }): Promise<any> {
    return await this.userRepository.delete(id || where);
  }

  async edit(id: string, payload: any, requester: Requester): Promise<any> {
    if (!isAdmin(requester)) {
      ADMIN_ONLY_FIELDS.forEach((field) => delete payload[field]);
    }
    if ('birthday' in payload) {
      payload.birthday = normalizeBirthday(payload.birthday);
    }
    if (payload.password) {
      payload.password = await hash(payload.password, await genSalt());
    }
    return await this.userRepository.update(id, payload);
  }

  async getLoginLink(id: string): Promise<any> {
    const user = await this.userRepository.findOne(id);
    const { password, teamsCreated, ...result } = user;
    return { access_token: this.jwtService.sign(result) };
  }
}
