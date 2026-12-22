/* eslint-disable */
/**
 * Seed manual: cadastra categorias, campeonatos, 1 admin, 4 coachs,
 * 4 times e 44 jogadores (11 por time).
 *
 * Pode rodar mais de uma vez: o que já existe (pelo nome ou login) não é duplicado.
 * Para começar do zero: npm run db:reset && npm run seed
 *
 * Uso: npm run seed
 * Requer DATABASE_URL no .env (ex: postgres://root:root@localhost:5432/mope)
 */
require('dotenv').config();
const { Client } = require('pg');
const bcrypt = require('bcrypt');

// ---------------------------------------------------------------------------
// Dados para cadastrar (edite manualmente aqui)
// ---------------------------------------------------------------------------
const ADMIN_PASSWORD = 'root';
const DEFAULT_PASSWORD = '123456'; // coachs e jogadores
const PLAYERS_PER_TEAM = 11;

const categories = [
  {
    name: 'Sub-13 Masculino',
    maxPoints: 50,
    maxPeriod: 2,
    maxPlayersPerGame: 5,
    maxFaultsPerPlayer: 5,
    maxFaultsPerTeam: 5,
    maxInfractionPerPlayer: 2,
  },
  {
    name: 'Sub-15 Masculino',
    maxPoints: 60,
    maxPeriod: 2,
    maxPlayersPerGame: 5,
    maxFaultsPerPlayer: 5,
    maxFaultsPerTeam: 5,
    maxInfractionPerPlayer: 2,
  },
  {
    name: 'Adulto Masculino',
    maxPoints: 80,
    maxPeriod: 2,
    maxPlayersPerGame: 5,
    maxFaultsPerPlayer: 5,
    maxFaultsPerTeam: 5,
    maxInfractionPerPlayer: 2,
  },
];

// Cada championship referencia uma category pelo `name` acima.
const championships = [
  {
    name: 'Copa Mopes 2026',
    categoryName: 'Adulto Masculino',
    gamePerKeys: 1,
    payedIntegration: false,
    started: false,
  },
  {
    name: 'Torneio de Base 2026',
    categoryName: 'Sub-15 Masculino',
    gamePerKeys: 1,
    payedIntegration: false,
    started: false,
  },
];

const adminUser = { name: 'Admin', login: 'admin', email: 'admin@mope.local', role: 'admin' };

// `slug` monta os logins: coach_<slug> e player_<slug>_<n>.
// Cada team entra no championship indicado pelo `name`.
const teams = [
  { name: 'Leões', slug: 'leoes', sex: 'M', city: 'Campinas', championshipName: 'Copa Mopes 2026' },
  { name: 'Falcões', slug: 'falcoes', sex: 'M', city: 'Valinhos', championshipName: 'Copa Mopes 2026' },
  { name: 'Tubarões', slug: 'tubaroes', sex: 'M', city: 'Sumaré', championshipName: 'Torneio de Base 2026' },
  { name: 'Panteras', slug: 'panteras', sex: 'M', city: 'Hortolândia', championshipName: 'Torneio de Base 2026' },
];

const FIRST_NAMES = [
  'Lucas', 'Gabriel', 'Matheus', 'Rafael', 'Bruno', 'Felipe', 'Thiago',
  'Gustavo', 'Vinicius', 'Rodrigo', 'Diego', 'Andre', 'Caio', 'Pedro',
  'Joao', 'Marcelo', 'Leonardo', 'Eduardo', 'Fernando', 'Igor',
];
const LAST_NAMES = [
  'Silva', 'Souza', 'Oliveira', 'Santos', 'Pereira', 'Lima', 'Costa',
  'Almeida', 'Ferreira', 'Rodrigues', 'Gomes', 'Martins', 'Araujo',
  'Barbosa', 'Ribeiro', 'Carvalho', 'Nunes', 'Moraes', 'Cardoso', 'Teixeira',
];

// Nome fixo por posição, para a seed dar sempre o mesmo resultado.
function playerName(teamIndex, n) {
  const i = teamIndex * PLAYERS_PER_TEAM + n;
  return `${FIRST_NAMES[i % FIRST_NAMES.length]} ${LAST_NAMES[(i * 7) % LAST_NAMES.length]}`;
}

// ---------------------------------------------------------------------------

async function upsertCategory(client, category) {
  const existing = await client.query(
    'SELECT id FROM category_game WHERE name = $1 LIMIT 1',
    [category.name],
  );
  if (existing.rows.length > 0) {
    console.log(`  category "${category.name}" já existe (id ${existing.rows[0].id})`);
    return existing.rows[0].id;
  }

  const inserted = await client.query(
    `INSERT INTO category_game
       ("name", "maxPoints", "maxPeriod", "maxPlayersPerGame",
        "maxFaultsPerPlayer", "maxFaultsPerTeam", "maxInfractionPerPlayer")
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [
      category.name,
      category.maxPoints,
      category.maxPeriod,
      category.maxPlayersPerGame,
      category.maxFaultsPerPlayer,
      category.maxFaultsPerTeam,
      category.maxInfractionPerPlayer,
    ],
  );
  console.log(`  category "${category.name}" criada (id ${inserted.rows[0].id})`);
  return inserted.rows[0].id;
}

async function upsertChampionship(client, championship, categoryId) {
  const existing = await client.query(
    'SELECT id FROM championship WHERE name = $1 LIMIT 1',
    [championship.name],
  );
  if (existing.rows.length > 0) {
    console.log(`  championship "${championship.name}" já existe (id ${existing.rows[0].id})`);
    return existing.rows[0].id;
  }

  const inserted = await client.query(
    `INSERT INTO championship
       ("name", "categoryId", "gamePerKeys", "payedIntegration", "started")
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [
      championship.name,
      categoryId,
      championship.gamePerKeys,
      championship.payedIntegration,
      championship.started,
    ],
  );
  console.log(`  championship "${championship.name}" criada (id ${inserted.rows[0].id})`);
  return inserted.rows[0].id;
}

// Retorna { id, created }.
async function upsertUser(client, user, passwordHash) {
  const existing = await client.query(
    'SELECT id FROM "user" WHERE login = $1 LIMIT 1',
    [user.login],
  );
  if (existing.rows.length > 0) {
    return { id: existing.rows[0].id, created: false };
  }

  const inserted = await client.query(
    `INSERT INTO "user" ("name", "login", "email", "password", "role")
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [user.name, user.login, user.email, passwordHash, user.role],
  );
  return { id: inserted.rows[0].id, created: true };
}

async function upsertTeam(client, team, creatorId, championshipId, categoryId) {
  const existing = await client.query(
    'SELECT id FROM team WHERE name = $1 LIMIT 1',
    [team.name],
  );
  let teamId;
  if (existing.rows.length > 0) {
    teamId = existing.rows[0].id;
    console.log(`  team "${team.name}" já existe (id ${teamId})`);
  } else {
    const inserted = await client.query(
      `INSERT INTO team ("name", "sex", "city", "creatorId", "categoryId")
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [team.name, team.sex, team.city, creatorId, categoryId],
    );
    teamId = inserted.rows[0].id;
    console.log(`  team "${team.name}" criado (id ${teamId})`);
  }

  await client.query(
    `INSERT INTO team_championships_championship ("teamId", "championshipId")
     VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [teamId, championshipId],
  );
  return teamId;
}

async function upsertCoach(client, team, teamId, passwordHash) {
  const login = `coach_${team.slug}`;
  const { id: userId, created } = await upsertUser(
    client,
    { name: `Técnico ${team.name}`, login, email: `${login}@mope.local`, role: 'coach' },
    passwordHash,
  );
  await client.query(
    `INSERT INTO coachs ("teamId", "userId") VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [teamId, userId],
  );
  console.log(`    coach "${login}" ${created ? 'criado' : 'já existe'}`);
}

// Cria user (role player) + player, liga os dois e coloca o player no team.
async function upsertPlayer(client, team, teamIndex, teamId, n, passwordHash) {
  const login = `player_${team.slug}_${n + 1}`;
  const name = playerName(teamIndex, n);
  const { id: userId, created } = await upsertUser(
    client,
    { name, login, email: `${login}@mope.local`, role: 'player' },
    passwordHash,
  );

  let playerId;
  const existing = await client.query('SELECT id FROM player WHERE "userId" = $1 LIMIT 1', [userId]);
  if (existing.rows.length > 0) {
    playerId = existing.rows[0].id;
  } else {
    const inserted = await client.query(
      'INSERT INTO player ("name", "userId") VALUES ($1, $2) RETURNING id',
      [name, userId],
    );
    playerId = inserted.rows[0].id;
  }

  await client.query('UPDATE "user" SET "playerId" = $1 WHERE id = $2', [playerId, userId]);
  await client.query(
    `INSERT INTO team_players_player ("teamId", "playerId") VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [teamId, playerId],
  );
  return created;
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL não definida no ambiente/.env');
  }

  const adminHash = await bcrypt.hash(ADMIN_PASSWORD, await bcrypt.genSalt());
  const defaultHash = await bcrypt.hash(DEFAULT_PASSWORD, await bcrypt.genSalt());

  const client = new Client({ connectionString });
  await client.connect();
  console.log('Conectado ao banco.');

  try {
    await client.query('BEGIN');

    console.log('Cadastrando categories...');
    const categoryIdByName = {};
    for (const category of categories) {
      categoryIdByName[category.name] = await upsertCategory(client, category);
    }

    console.log('Cadastrando championships...');
    const championshipByName = {};
    for (const championship of championships) {
      const categoryId = categoryIdByName[championship.categoryName];
      if (!categoryId) {
        throw new Error(
          `Category "${championship.categoryName}" não encontrada para o championship "${championship.name}"`,
        );
      }
      const id = await upsertChampionship(client, championship, categoryId);
      championshipByName[championship.name] = { id, categoryId };
    }

    console.log('Cadastrando admin...');
    const admin = await upsertUser(client, adminUser, adminHash);
    console.log(`  user "${adminUser.login}" ${admin.created ? 'criado' : 'já existe'} (id ${admin.id})`);

    console.log('Cadastrando teams, coachs e players...');
    let playersCreated = 0;
    for (const [teamIndex, team] of teams.entries()) {
      const championship = championshipByName[team.championshipName];
      if (!championship) {
        throw new Error(
          `Championship "${team.championshipName}" não encontrado para o team "${team.name}"`,
        );
      }
      const teamId = await upsertTeam(client, team, admin.id, championship.id, championship.categoryId);
      await upsertCoach(client, team, teamId, defaultHash);

      let created = 0;
      for (let n = 0; n < PLAYERS_PER_TEAM; n++) {
        if (await upsertPlayer(client, team, teamIndex, teamId, n, defaultHash)) created++;
      }
      playersCreated += created;
      console.log(`    ${PLAYERS_PER_TEAM} players (player_${team.slug}_1..${PLAYERS_PER_TEAM}), ${created} novos`);
    }

    await client.query('COMMIT');
    console.log(`Seed finalizada com sucesso. ${playersCreated} jogador(es) novo(s).`);
    console.log(`Senhas: admin = ${ADMIN_PASSWORD}, coachs e players = ${DEFAULT_PASSWORD}`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Erro ao rodar a seed:', err.message);
  process.exit(1);
});
