const axios = require('axios');

/**
 * Resolves OrionOps configuration from options + environment variables.
 * Shared by every framework adapter so behavior stays consistent across
 * Express, Fastify, and raw http.
 */
function resolveConfig(options = {}) {
  const {
    apiKey = process.env.ORIONOPS_API_KEY,
    endpoint = process.env.ORIONOPS_ENDPOINT || 'https://orionops-api-c8gdc0h3dzdxh4bt.centralindia-01.azurewebsites.net/api/hit',
    serviceName = process.env.ORIONOPS_SERVICE_NAME || 'unnamed-service',
    enableLogging = process.env.NODE_ENV !== 'production',
    timeout = 3000,
    enabled = process.env.ORIONOPS_ENABLED !== 'false',
    skipPaths = ['/health'],
  } = options;

  if (enabled && !apiKey && enableLogging) {
    console.warn(
      '[orionops] No API key configured — monitoring is disabled. ' +
        'Set ORIONOPS_API_KEY or pass { apiKey }.',
    );
  }

  return { apiKey, endpoint, serviceName, enableLogging, timeout, enabled, skipPaths };
}

/**
 * Sends a single hit to OrionOps. Never throws — failures are logged
 * (if enableLogging) and otherwise swallowed, since monitoring must never
 * disrupt the host application.
 */
async function reportHit(hit, { apiKey, endpoint, enableLogging, timeout }) {
  try {
    await axios.post(endpoint, hit, {
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      timeout,
    });
  } catch (error) {
    if (enableLogging) {
      const detail = error.response
        ? `${error.response.status} ${error.response.data?.message || error.response.statusText}`
        : error.message;
      console.warn(`[orionops] Failed to report hit for ${hit.endpoint}: ${detail}`);
    }
  }
}

module.exports = { resolveConfig, reportHit };
