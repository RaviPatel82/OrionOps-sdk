const fp = require('fastify-plugin');
const { resolveConfig, reportHit } = require('./_shared');

/**
 * OrionOps monitoring plugin for Fastify.
 *
 * Uses Fastify's `onResponse` lifecycle hook, which fires after the
 * response has already been sent — so timing and reporting never add
 * latency to what the client sees.
 *
 * @example
 * const fastify = require('fastify')();
 * const orionopsPlugin = require('orionops/adapters/fastify');
 *
 * fastify.register(orionopsPlugin, {
 *   apiKey: 'pk_live_xxx',
 *   serviceName: 'my-service',
 * });
 *
 * @param {import('fastify').FastifyInstance} fastify
 * @param {object} options - Same options as the Express middleware
 *   (apiKey, endpoint, serviceName, enableLogging, timeout, enabled, skipPaths).
 * @param {Function} done
 */
function orionopsFastifyPlugin(fastify, options, done) {
  const config = resolveConfig(options);

  if (!config.enabled || !config.apiKey) {
    return done();
  }

  fastify.addHook('onResponse', (request, reply, hookDone) => {
    const path = request.url || '/';

    if (config.skipPaths.some((p) => path.startsWith(p))) {
      return hookDone();
    }

    const hit = {
      serviceName: config.serviceName,
      endpoint: path,
      method: request.method,
      statusCode: reply.statusCode,
      // reply.elapsedTime is Fastify's own measurement from when the
      // request was received to now — no need to track our own startTime.
      latencyMs: Math.round(reply.elapsedTime),
      ip: request.ip || 'unknown',
      userAgent: request.headers?.['user-agent'] || 'unknown',
    };

    setImmediate(() => reportHit(hit, config));

    hookDone();
  });

  done();
}

module.exports = fp(orionopsFastifyPlugin, {
  fastify: '>=4.x',
  name: 'orionops-fastify',
});
