const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
// This Hostinger database is allow-listed for the portal's IPv4 route. Prefer
// IPv4 during DNS resolution so hosts with an unapproved temporary IPv6 route
// don't fail with MySQL access denied before the connection reaches the DB.
require('dns').setDefaultResultOrder('ipv4first');
const mysql = require('mysql2/promise');

let pool;
let quotaBlockedUntil = 0;
let quotaBackoffMs = 60_000;
let lastQuotaErrorAt = 0;

const isEnabled = () => String(process.env.MYSQL_ENABLED || '').trim().toLowerCase() === 'true';

const getPool = () => {
    if (!isEnabled()) {
        throw new Error('MySQL is not enabled for this backend. Set MYSQL_ENABLED=true only after local setup is ready.');
    }

    const required = ['MYSQL_HOST', 'MYSQL_DATABASE', 'MYSQL_USER', 'MYSQL_PASSWORD'];
    const missing = required.filter(name => !String(process.env[name] || '').trim());
    if (missing.length) throw new Error(`Missing MySQL settings: ${missing.join(', ')}`);

    if (!pool) {
        const sslEnabled = String(process.env.MYSQL_SSL || '').trim().toLowerCase() === 'true';
        const configuredLimit = Number(process.env.MYSQL_POOL_SIZE);
        // Hostinger limits new connections per hour, not query volume. Keep a
        // small pool warm so idle churn does not exhaust that account limit.
        const connectionLimit = Math.max(1, Math.min(4, Number.isFinite(configuredLimit) && configuredLimit > 0 ? configuredLimit : 2));
        const configuredMaxIdle = Number(process.env.MYSQL_POOL_MAX_IDLE);
        const maxIdle = Math.max(1, Math.min(connectionLimit, Number.isFinite(configuredMaxIdle) && configuredMaxIdle > 0 ? configuredMaxIdle : connectionLimit));
        const configuredIdleTimeout = Number(process.env.MYSQL_POOL_IDLE_TIMEOUT_MS);
        pool = mysql.createPool({
            host: process.env.MYSQL_HOST.trim(),
            port: Number(process.env.MYSQL_PORT || 3306),
            database: process.env.MYSQL_DATABASE.trim(),
            user: process.env.MYSQL_USER.trim(),
            password: process.env.MYSQL_PASSWORD,
            ssl: sslEnabled ? { rejectUnauthorized: true } : undefined,
            waitForConnections: true,
            // Keep a small warm pool. mysql2 defaults idleTimeout to 60s; the
            // portal refreshes its cache every 2m, so that default closes the
            // sockets between refreshes and repeatedly consumes the host's
            // hourly connection allowance. Keep idle sessions warm across
            // cache cycles while staying below the shared account limit.
            connectionLimit,
            maxIdle,
            idleTimeout: Math.max(240_000, Number.isFinite(configuredIdleTimeout) && configuredIdleTimeout > 0 ? configuredIdleTimeout : 3_600_000),
            queueLimit: 0,
            connectTimeout: 10000,
            enableKeepAlive: true,
            timezone: 'Z',
            charset: 'utf8mb4',
            supportBigNumbers: true,
            bigNumberStrings: true,
            decimalNumbers: false,
        });
    }

    return pool;
};

const RETRYABLE_CONNECTION_ERRORS = new Set([
    'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EPIPE',
    'PROTOCOL_CONNECTION_LOST', 'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR',
]);
const isReadOnlyStatement = sql => /^\s*(SELECT|SHOW|DESCRIBE|EXPLAIN)\b/i.test(String(sql || ''));

// The remote MySQL host occasionally closes an idle pooled socket. A failed
// read is safe to repeat on a fresh pool connection; writes are deliberately
// never retried because their commit status may be uncertain after a reset.
const query = async (sql, values = []) => {
    const readOnly = isReadOnlyStatement(sql);
    if (Date.now() < quotaBlockedUntil) {
        const error = new Error('The shared MySQL account has reached its hourly connection allowance. The portal is waiting before retrying.');
        error.code = 'MYSQL_CONNECTION_QUOTA_COOLDOWN';
        throw error;
    }
    for (let attempt = 0; ; attempt += 1) {
        try {
            const result = await getPool().execute(sql, values);
            if (Date.now() - lastQuotaErrorAt >= 60 * 60 * 1000) quotaBackoffMs = 60_000;
            return result;
        } catch (error) {
            if (/max_connections_per_hour|exceeded the .*resource/i.test(String(error?.message || ''))) {
                lastQuotaErrorAt = Date.now();
                quotaBlockedUntil = lastQuotaErrorAt + quotaBackoffMs;
                quotaBackoffMs = Math.min(quotaBackoffMs * 2, 15 * 60 * 1000);
                console.error(`[MYSQL] Hourly connection allowance reached; pausing archive reads for ${Math.ceil((quotaBlockedUntil - Date.now()) / 1000)} seconds.`);
                throw error;
            }
            if (!readOnly || attempt >= 2 || !RETRYABLE_CONNECTION_ERRORS.has(error?.code)) throw error;
            console.warn(`[MYSQL] Retrying a read after ${error.code} (attempt ${attempt + 1}/2).`);
            await new Promise(resolve => setTimeout(resolve, 150 * (attempt + 1)));
        }
    }
};

const ping = async () => {
    const [rows] = await query('SELECT 1 AS ok');
    return Number(rows[0]?.ok) === 1;
};

const withTransaction = async callback => {
    const connection = await getPool().getConnection();
    try {
        await connection.beginTransaction();
        const result = await callback(connection);
        await connection.commit();
        return result;
    } catch (error) {
        try {
            await connection.rollback();
        } catch (rollbackError) {
            error.rollbackError = rollbackError;
        }
        throw error;
    } finally {
        connection.release();
    }
};

const close = async () => {
    if (!pool) return;
    const currentPool = pool;
    pool = undefined;
    await currentPool.end();
};

module.exports = { close, getPool, isEnabled, ping, query, withTransaction };
