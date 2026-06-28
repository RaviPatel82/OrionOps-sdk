const axios = require('axios');
const { reportHit, resolveConfig } = require('./_shared');

/**
 * OrionOps wrapper for plain Node `http`/`https` servers — no framework.
 *
 * Use this if you're not on Express or Fastify (or if your framework
 * has no dedicated OrionOps adapter yet). It wraps your existing request
 * handler so every request still gets timed and reported, with zero
 * impact on response time.
 *
 * @example
 * const http = require('http');
 * const { wrapHandler } = require('orionops/adapters/http');
 *
 * const handler = (req, res) => {
 *   res.writeHead(200, { 'Content-Type': 'application/json' });
 *   res.end(JSON.stringify({ ok: true }));
 * };
 *
 * const server = http.createServer(
 *   wrapHandler(handler, { apiKey: 'pk_live_xxx', serviceName: 'my-service' })
 * );
 * server.listen(3000);
 *
 * @param {(req, res) => void} handler - Your existing request handler.
 * @param {object} options - Same options as the Express middleware
 *   (apiKey, endpoint, serviceName, enableLogging, timeout, enabled, skipPaths).
 * @returns {(req, res) => void} A wrapped handler with the same signature.
 */
function wrapHandler(handler, options = {}) {
  const config = resolveConfig(options);

  if (!config.enabled || !config.apiKey) {
    return handler;
  }

  return function wrappedHandler(req, res) {
    const path = req.url || '/';

    if (config.skipPaths.some((p) => path.startsWith(p))) {
      return handler(req, res);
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
        ip: req.socket?.remoteAddress || 'unknown',
        userAgent: req.headers?.['user-agent'] || 'unknown',
      };

      setImmediate(() => reportHit(hit, config));

      originalEnd.apply(res, args);
    };

    handler(req, res);
  };
}

module.exports = { wrapHandler };
