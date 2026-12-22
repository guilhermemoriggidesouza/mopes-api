/* eslint-disable */
/**
 * Zera o banco: apaga os dados de todas as tabelas e reinicia os ids em 1.
 * A estrutura das tabelas continua (quem cria as tabelas é o TypeORM, com synchronize).
 *
 * Uso: npm run db:reset
 * Requer DATABASE_URL no .env.
 */
require('dotenv').config();
const { Client } = require('pg');

// Tabela interna do TypeORM: não é dado do app.
const KEEP_TABLES = ['typeorm_metadata'];

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL não definida no ambiente/.env');
  }

  const client = new Client({ connectionString });
  await client.connect();
  console.log(`Conectado ao banco ${client.database} em ${client.host}.`);

  try {
    const res = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT (tablename = ANY($1))`,
      [KEEP_TABLES],
    );
    const tables = res.rows.map((r) => `"${r.tablename}"`);
    if (tables.length === 0) {
      console.log('Nenhuma tabela encontrada. Nada a fazer.');
      return;
    }

    await client.query(`TRUNCATE ${tables.join(', ')} RESTART IDENTITY CASCADE`);
    console.log(`Banco zerado: ${tables.length} tabela(s) limpas.`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Erro ao zerar o banco:', err.message);
  process.exit(1);
});
