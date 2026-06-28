const { resolveConfig, reportHit } = require('./adapters/_shared');

/**
 * OrionOps monitoring middleware for Express.
 *
 * Tracks every request's latency, status code, and endpoint, then reports
 * it asynchronously to your OrionOps dashboard. Reporting never blocks or
 * slows down the response — if the report fails or times out, your app
 * is unaffected.
 *
 * Not on Express? See orionops/adapters/http (raw Node http/https servers)
 * or orionops/adapters/fastify.
 *
 * @param {object} options
 * @param {string} [options.apiKey] - Your OrionOps API key. Falls back to
 *   process.env.ORIONOPS_API_KEY. Required — middleware no-ops without it.
 * @param {string} [options.endpoint] - OrionOps ingestion URL. Falls back to
 *   process.env.ORIONOPS_ENDPOINT, then a default production URL.
 * @param {string} [options.serviceName] - Name shown on your dashboard for
 *   this service. Falls back to process.env.ORIONOPS_SERVICE_NAME, then
 *   "unnamed-service".
 * @param {boolean} [options.enableLogging] - Log a warning to the console
 *   when reporting fails. Defaults to true outside production.
 * @param {number} [options.timeout] - Max ms to wait for a report to send
 *   before giving up silently. Defaults to 3000.
 * @param {boolean} [options.enabled] - Master on/off switch. Falls back to
 *   process.env.ORIONOPS_ENABLED !== 'false'.
 * @param {string[]} [options.skipPaths] - Path prefixes to exclude from
 *   reporting (e.g. ['/health', '/favicon.ico']). Defaults to ['/health'].
 * @returns {import('express').RequestHandler}
 */
function orionops(options = {}) {
  const config = resolveConfig(options);

  if (!config.enabled || !config.apiKey) {
    return (req, res, next) => next();
  }

  return function orionopsMiddleware(req, res, next) {
    const path = req.originalUrl || req.url;

    if (config.skipPaths.some((p) => path.startsWith(p))) {
      return next();
    }

    const startTime = Date.now();
    const originalEnd = res.end;

    res.end = function patchedEnd(...args) {
      const latencyMs = Date.now() - startTime;

      const hit = {
        serviceName: config.serviceName,
        endpoint: path,
        method: req.method,
        statusCode: res.statusCode,
        latencyMs,
        ip: req.ip || req.connection?.remoteAddress || 'unknown',
        userAgent: req.get ? req.get('User-Agent') || 'unknown' : 'unknown',
      };

      setImmediate(() => reportHit(hit, config));

      originalEnd.apply(res, args);
    };

    next();
  };
}

module.exports = orionops;
module.exports.orionops = orionops;
