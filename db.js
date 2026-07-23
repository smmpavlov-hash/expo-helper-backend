const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // для облачных БД РФ с SSL раскомментируйте:
  // ssl: { rejectUnauthorized: false },
});

async function query(text, params) {
  return pool.query(text, params);
}

// Прогоняет schema.sql — идемпотентно (CREATE TABLE IF NOT EXISTS)
async function init() {
  const sql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  await pool.query(sql);
}

module.exports = { pool, query, init };
