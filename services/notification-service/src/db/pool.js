const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
module.exports = { query: (t, p) => pool.query(t, p), getClient: () => pool.connect() };
