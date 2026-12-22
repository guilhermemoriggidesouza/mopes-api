import { RolesGuard } from '../../infra/role.guard';
import { Roles } from '../../infra/role.decorators';
import { Role } from '../../infra/role.enum';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { assertOwnerOr } from 'src/modules/auth/access';
import { User } from './User.entity';
import { UserService } from './User.service';
const urlBase = '/user';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get(`${urlBase}`)
  @Roles(Role.Admin)
  async findAllUsers(): Promise<User[]> {
    return await this.userService.findAll();
  }

  @Get(`${urlBase}/:id`)
  @Roles(Role.Player, Role.Admin, Role.Coach)
  async findOne(@Param('id') id: string, @Request() req: any): Promise<User> {
    assertOwnerOr(req.user, req.user.id, id, Role.Admin);
    return await this.userService.findOne({ id });
  }

  // gera token de outro usuário: só admin
  @Get(`${urlBase}/:id/login/link`)
  @Roles(Role.Admin)
  async findOneLink(@Param('id') id: string): Promise<User> {
    return await this.userService.getLoginLink(id);
  }

  @Post(`${urlBase}`)
  @Roles(Role.Admin)
  async createUser(@Body() payload: User, @Request() req: any): Promise<User> {
    return await this.userService.create(payload, req.user);
  }

  @Put(`${urlBase}/:id`)
  @Roles(Role.Player, Role.Admin, Role.Coach)
  async editUsers(
    @Param('id') id: string,
    @Body() payload: User,
    @Request() req: any,
  ): Promise<any> {
    assertOwnerOr(req.user, req.user.id, id, Role.Admin);
    return await this.userService.edit(id, payload as any, req.user);
  }

  @Delete(`${urlBase}/:id`)
  @Roles(Role.Admin)
  async removeUser(@Param('id') id: string): Promise<any> {
    return await this.userService.remove({ id });
  }
}
