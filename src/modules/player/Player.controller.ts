import { RolesGuard } from '../../infra/role.guard';
import { Roles } from '../../infra/role.decorators';
import { Role } from '../../infra/role.enum';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { assertOwnerOr } from 'src/modules/auth/access';
import { Player } from './Player.entity';
import { PlayerService } from './Player.service';
const urlBase = '/player';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class PlayerController {
  constructor(private readonly playerService: PlayerService) {}

  @Get(`${urlBase}`)
  @Roles(Role.Coach, Role.Admin)
  async findAllPlayers(): Promise<Player[]> {
    return await this.playerService.findAll();
  }

  @Get(`${urlBase}/:id`)
  @Roles(Role.Player, Role.Coach, Role.Admin)
  async findOne(@Param('id') id: string, @Request() req: any): Promise<Player> {
    assertOwnerOr(req.user, req.user.playerId, id, Role.Admin, Role.Coach);
    return await this.playerService.findOne({ id });
  }

  @Get(`${urlBase}/:id/games`)
  @Roles(Role.Player, Role.Coach, Role.Admin)
  async findPlayedGames(
    @Param('id') id: string,
    @Request() req: any,
  ): Promise<{ games: any[]; gols: number }> {
    assertOwnerOr(req.user, req.user.playerId, id, Role.Admin, Role.Coach);
    return await this.playerService.getPlayedGamesAndGoals(id);
  }

  @Put(`${urlBase}/:id`)
  @Roles(Role.Coach, Role.Admin)
  async editPlayers(
    @Param('id') id: string,
    @Body() payload: Player,
  ): Promise<any> {
    return await this.playerService.edit(id, payload as any);
  }

  @Delete(`${urlBase}/:id`)
  @Roles(Role.Coach, Role.Admin)
  async removePlayer(@Param('id') id: string): Promise<any> {
    return await this.playerService.remove({ id });
  }

  @Put(`${urlBase}/:id/insert-team/:teamId`)
  @Roles(Role.Player, Role.Admin)
  async insetPlayerTeam(
    @Param('id') id: string,
    @Param('teamId') teamId: string,
    @Request() req: any,
  ): Promise<any> {
    // jogador só coloca a si mesmo num time
    assertOwnerOr(req.user, req.user.playerId, id, Role.Admin);
    return await this.playerService.addTeam({ id, teamId });
  }
}
