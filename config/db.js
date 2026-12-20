const path = require('path');
const fs = require('fs');
require('dotenv').config();

const DB_CLIENT = (process.env.DB_CLIENT || 'sqlite').toLowerCase();

function normalizeSqlForSqlite(sql) {
  return sql
    .replace(/\bNOW\(\)/gi, "datetime('now', 'localtime')")
    .replace(/\bFOR UPDATE\b/gi, '');
}

let sqliteDb = null;
let mysqlPool = null;

function getSqliteDb() {
  if (!sqliteDb) {
    const { DatabaseSync } = require('node:sqlite');
    const { initSqlite } = require('../database/sqlite_init');
    const rawPath = process.env.SQLITE_PATH || './database/techbox.sqlite';
    const fullPath = path.isAbsolute(rawPath) ? rawPath : path.resolve(__dirname, '..', rawPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    sqliteDb = new DatabaseSync(fullPath);
    initSqlite(sqliteDb);
  }
  return sqliteDb;
}

function getMysqlPool() {
  if (!mysqlPool) {
    const mysql = require('mysql2/promise');
    mysqlPool = mysql.createPool({
      host: process.env.MYSQL_HOST || '127.0.0.1',
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'techbox_db',
      waitForConnections: true,
      connectionLimit: 10,
      timezone: '+07:00',
    });
  }
  return mysqlPool;
}

function makeSqliteRunner(db) {
  return {
    async query(sql, params = []) {
      const s = normalizeSqlForSqlite(sql).trim();
      const stmt = db.prepare(s);
      if (/^SELECT\b/i.test(s) || /^PRAGMA\b/i.test(s)) {
        return stmt.all(...params);
      }
      const res = stmt.run(...params);
      return { insertId: Number(res.lastInsertRowid), affectedRows: Number(res.changes) };
    },
  };
}

async function query(sql, params = []) {
  if (DB_CLIENT === 'mysql') {
    const pool = getMysqlPool();
    const [rows] = await pool.execute(sql, params);
    return rows;
  }
  return makeSqliteRunner(getSqliteDb()).query(sql, params);
}

async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return Array.isArray(rows) ? (rows[0] || null) : null;
}

async function withTransaction(fn) {
  if (DB_CLIENT === 'mysql') {
    const conn = await getMysqlPool().getConnection();
    try {
      await conn.beginTransaction();
      const runner = {
        async query(sql, params = []) {
          const [rows] = await conn.execute(sql, params);
          return rows;
        },
        async queryOne(sql, params = []) {
          const [rows] = await conn.execute(sql, params);
          return Array.isArray(rows) ? (rows[0] || null) : null;
        },
      };
      const result = await fn(runner);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  const db = getSqliteDb();
  const runnerBase = makeSqliteRunner(db);
  const runner = {
    query: runnerBase.query,
    async queryOne(sql, params = []) {
      const rows = await runnerBase.query(sql, params);
      return Array.isArray(rows) ? (rows[0] || null) : null;
    },
  };
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = await fn(runner);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = { DB_CLIENT, query, queryOne, withTransaction, getSqliteDb };
