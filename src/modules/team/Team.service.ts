import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectRepository } from '@nestjs/typeorm';
import { Connection, Repository } from 'typeorm';
import { Team } from './Team.entity';
import { Org } from '../org/Org.entity';
import { Role } from 'src/infra/role.enum';

@Injectable()
export class TeamService {
  constructor(
    @InjectRepository(Team)
    private teamRepository: Repository<Team>,
    @InjectRepository(Org)
    private orgRepository: Repository<Org>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async create(Team: any, creator: any, orgId: number): Promise<Team> {
    if (orgId) {
      const org = await this.orgRepository.findOne(orgId, {
        relations: ['teams', 'championships'],
      });
      Team.orgs = [org];
    }

    if (Team.championshipId) {
      const championshipId = parseInt(Team.championshipId);
      const [championship] = await this.connection.query(
        'SELECT "categoryId" FROM championship WHERE id = $1',
        [championshipId],
      );
      Team.championships = [{ id: championshipId }];
      if (championship?.categoryId) {
        Team.categoryId = championship.categoryId;
      }
      delete Team.championshipId;
    }

    if (creator?.role === Role.Coach) {
      Team.coachs = [{ id: creator.id }];
    }

    return this.teamRepository.save({ ...Team, creatorId: creator?.id });
  }

  async findByChampionship(
    championshipId: string,
    orgId?: number,
    creatorId?: number,
  ): Promise<Team[]> {
    const query = this.teamRepository
      .createQueryBuilder('team')
      .leftJoinAndSelect('team.orgs', 'orgs')
      .leftJoinAndSelect('team.championships', 'championships')
      .where('championships.id = :championshipId', { championshipId });

    if (orgId) {
      query.andWhere('orgs.id = :orgId', { orgId });
    }

    if (creatorId) {
      query.andWhere('team.creatorId = :creatorId', { creatorId });
    }

    return query.getMany();
  }

  async findAll(where?: any): Promise<Team[]> {
    return this.teamRepository.find({
      where,
      relations: ['championships', 'orgs'],
    });
  }

  async findByUserRole(
    userId: string,
    role: Role,
    orgId?: number,
  ): Promise<Team[]> {
    const query = this.teamRepository
      .createQueryBuilder('team')
      .leftJoinAndSelect('team.orgs', 'orgs')
      .leftJoinAndSelect('team.championships', 'championships');

    if (role === Role.Player) {
      query
        .leftJoinAndSelect('team.players', 'player')
        .where('player.id = :userId', { userId });
    } else if (role === Role.Coach) {
      query
        .leftJoinAndSelect('team.coachs', 'coach')
        .where('coach.id = :userId', { userId });
    } else {
      return [];
    }

    if (orgId) {
      query.andWhere('orgs.id = :orgId', { orgId });
    }

    return query.getMany();
  }

  async findOne({ id, where }: { id?: string; where?: any }): Promise<Team> {
    return this.teamRepository.findOne(id, {
      where,
      relations: ['players', 'coachs'],
    });
  }

  async remove(id: string): Promise<any> {
    const team: Team = await this.teamRepository.findOne({ where: { id } });
    team.players = [];
    team.orgs = [];
    team.championships = [];
    team.coachs = [];
    await this.teamRepository.save(team);
    return await this.teamRepository.delete(id);
  }

  async edit(id: string, payload: any, _orgId: number): Promise<any> {
    return await this.teamRepository.update(id, payload);
  }

  allEqual(arr) {
    return new Set(arr).size == 1;
  }

  validateResultGame(teamId, resultsGames) {
    const gamesForTeam = resultsGames.filter(
      (result) => result.teamId == teamId,
    );
    let ties = 0,
      victorys = 0,
      point = 0,
      defeats = 0;

    gamesForTeam.map((game) => {
      const teamsInGame = resultsGames.filter(
        (result) => result.sumulaId == game.sumulaId,
      );
      const morePoints = teamsInGame.sort((teamA, teamB) =>
        parseInt(teamA.sum) < parseInt(teamB.sum) ? 1 : -1,
      );

      if (this.allEqual(morePoints.map((status) => status.sum))) {
        ties++;
        point++;
        return;
      }

      if (morePoints[0].teamId == teamId) {
        victorys++;
        point = point + 3;
      } else {
        defeats++;
      }
    });

    return {
      victorys,
      ties,
      point,
      defeats,
    };
  }

  sortGames(arr) {
    return [
      ...arr.sort((teamA, teamB) => {
        if (parseInt(teamA.point) === parseInt(teamB.point)) {
          return parseInt(teamA.balancePoints) < parseInt(teamB.balancePoints)
            ? 1
            : -1;
        } else {
          return parseInt(teamA.point) < parseInt(teamB.point) ? 1 : -1;
        }
      }),
    ];
  }

  async findTableGame({
    championshipId,
    groupByKey,
  }: {
    championshipId: string;
    groupByKey: boolean;
  }): Promise<tableGame> {
    console.log(groupByKey);
    const tableGamesResults = await this.connection.query(`
      SELECT stt."teamId", s.id as "sumulaId", SUM(COALESCE(sg.point, 0))
      from sumula s
      inner join sumula_teams_team stt ON stt."sumulaId" = s.id
      left join status_game sg ON sg."sumulaId" = s.id and sg."teamId" = stt."teamId"
      inner join championship c ON c.id = s."championshipId"
      inner join category_game cg ON cg.id = c."categoryId"
      where s."championshipId" = ${championshipId} and s."actualPeriod" = cg."maxPeriod"
      group by stt."teamId", s.id
      order by s.id
    `);
    let tableGame = await this.connection.query(`
      SELECT 
        te.id,
        te."name" as "nameTeam",
        game.total as "game",
        COALESCE(sum(status_game."point"), 0) as "pointsDoIt",  
        pointsRestrict.total as "pointsDontDoIt",
        (sum(status_game."point") - pointsRestrict.total) as "balancePoints"
        ${groupByKey ? `, championship_keys.name as key` : ''}
      FROM public.team te
      LEFT JOIN LATERAL (
        SELECT count(*) as total
        FROM sumula_teams_team stt
        INNER JOIN sumula ON sumula.id = stt."sumulaId"
        INNER JOIN championship ON championship.id = sumula."championshipId"
        INNER JOIN category_game ON category_game.id = championship."categoryId"
        WHERE  te.id = stt."teamId" AND category_game."maxPeriod" = sumula."actualPeriod"
      ) as game ON 1=1
      LEFT JOIN LATERAL (
        SELECT 
          SUM(sg2.point) as total
        FROM 
          sumula_teams_team stt
          INNER JOIN status_game sg2 ON sg2."teamId" <> stt."teamId" AND sg2."sumulaId" = stt."sumulaId"
        WHERE 
          stt."teamId" = te.id
      ) as pointsRestrict ON 1=1
      LEFT JOIN sumula_teams_team ON sumula_teams_team."teamId" = te.id
      LEFT JOIN sumula ON sumula_teams_team."sumulaId" = sumula.id
      LEFT JOIN status_game ON status_game."sumulaId" = sumula.id and status_game."teamId" = te.id
      LEFT JOIN championship ON championship.id = sumula."championshipId"
      ${
        groupByKey
          ? `LEFT JOIN championship_keys ON championship_keys.id = sumula."championshipKeysId"`
          : ''
      }
      where championship.id = ${championshipId}
      GROUP by te.name, game.total, pointsRestrict.total, te.id${
        groupByKey ? ', championship_keys.name' : ''
      }
      ${groupByKey ? 'ORDER BY key ASC NULLS LAST' : ''}
    `);

    tableGame = tableGame.map((team) => ({
      ...team,
      ...this.validateResultGame(team.id, tableGamesResults),
    }));
    if (groupByKey) {
      const keys = new Set(tableGame.map((game) => game.key));
      tableGame = [...keys].flatMap((key) => {
        const gameKeys = tableGame.filter((game) => game.key == key);
        return this.sortGames(gameKeys);
      });
    } else {
      tableGame = this.sortGames(tableGame);
    }
    return tableGame;
  }
}
