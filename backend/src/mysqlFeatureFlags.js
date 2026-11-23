// MYSQL_ENABLED allows the service to connect to the database. It must not
// silently move all unfinished modules away from their current data source.
// Route changes remain independently controlled by their feature flags.
const mysqlEnabled = () => String(process.env.MYSQL_ENABLED || '').trim().toLowerCase() === 'true';

const isMysqlFeatureEnabled = flagName => String(process.env[flagName] || '').trim().toLowerCase() === 'true';

module.exports = { isMysqlFeatureEnabled, mysqlEnabled };
