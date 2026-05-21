require('dotenv').config();
const { Pool } = require('pg');
const Redis    = require('ioredis');

async function testPostgres() {
  console.log('\n🔍 Testing PostgreSQL (Supabase)...');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  try {
    const { rows } = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name");
    console.log('✅ PostgreSQL connected!');
    console.log(`   Tables found: ${rows.length > 0 ? rows.map(r => r.table_name).join(', ') : 'NONE — run the migration SQL first'}`);
  } catch (err) {
    console.error('❌ PostgreSQL failed:', err.message);
  } finally {
    await pool.end();
  }
}

async function testRedis() {
  console.log('\n🔍 Testing Redis (RedisLabs)...');
  // Redis Cloud uses redis:// (no TLS) on the assigned port
  const client = new Redis(process.env.REDIS_URL, {
    lazyConnect: true,
    connectTimeout: 10000,
    maxRetriesPerRequest: 1,
  });
  try {
    await client.connect();
    await client.set('collab:ping', 'pong', 'EX', 10);
    const val = await client.get('collab:ping');
    console.log(`✅ Redis connected! ping → ${val}`);
  } catch (err) {
    console.error('❌ Redis failed:', err.message);
  } finally {
    client.disconnect();
  }
}

(async () => {
  await testPostgres();
  await testRedis();
  console.log('\nDone.\n');
  process.exit(0);
})();
