const assert = require('node:assert');
const orionops = require('../index.js');

// Minimal fake Express-like req/res/next harness, since orionops only
// touches req.method, req.originalUrl/url, req.ip, req.get(), and
// res.end/res.statusCode — no need for a real Express app in these tests.
function fakeReqRes({ method = 'GET', url = '/api/test', statusCode = 200 } = {}) {
  const req = {
    method,
    originalUrl: url,
    url,
    ip: '127.0.0.1',
    get: () => 'test-agent/1.0',
  };
  const res = {
    statusCode,
    end: function (...args) {
      return args;
    },
  };
  return { req, res };
}

async function run() {
  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ok  - ${name}`);
      passed++;
    } catch (err) {
      console.error(`  FAIL - ${name}`);
      console.error(`         ${err.message}`);
      failed++;
    }
  }

  test('no-ops when disabled via enabled:false', () => {
    const middleware = orionops({ enabled: false, apiKey: 'fake-key' });
    const { req, res } = fakeReqRes();
    const originalEnd = res.end;
    let nextCalled = false;
    middleware(req, res, () => {
      nextCalled = true;
    });
    assert.strictEqual(nextCalled, true);
    // res.end should be untouched (same function reference) when disabled
    assert.strictEqual(res.end, originalEnd);
  });

  test('no-ops when no apiKey is provided', () => {
    const middleware = orionops({ enabled: true, apiKey: undefined, enableLogging: false });
    const { req, res } = fakeReqRes();
    let nextCalled = false;
    middleware(req, res, () => {
      nextCalled = true;
    });
    assert.strictEqual(nextCalled, true);
  });

  test('wraps res.end and calls next() when properly configured', () => {
    const middleware = orionops({
      enabled: true,
      apiKey: 'fake-key',
      enableLogging: false,
      endpoint: 'http://127.0.0.1:1/will-fail', // unreachable on purpose
    });
    const { req, res } = fakeReqRes();
    const originalEnd = res.end;
    let nextCalled = false;

    middleware(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(nextCalled, true);
    assert.notStrictEqual(res.end, originalEnd, 'res.end should be wrapped');
  });

  test('skips reporting for paths in skipPaths', () => {
    const middleware = orionops({
      enabled: true,
      apiKey: 'fake-key',
      enableLogging: false,
      skipPaths: ['/health'],
    });
    const { req, res } = fakeReqRes({ url: '/health' });
    const originalEnd = res.end;
    let nextCalled = false;

    middleware(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(nextCalled, true);
    // res.end should be left untouched for skipped paths
    assert.strictEqual(res.end, originalEnd, 'res.end should NOT be wrapped for skipped paths');
  });

  test('calling res.end still invokes the original end with the same args', () => {
    const middleware = orionops({
      enabled: true,
      apiKey: 'fake-key',
      enableLogging: false,
      endpoint: 'http://127.0.0.1:1/will-fail',
    });
    const { req, res } = fakeReqRes();
    let originalArgs = null;
    const originalEnd = res.end;
    res.end = function (...args) {
      originalArgs = args;
      return originalEnd.apply(this, args);
    };

    middleware(req, res, () => {});
    res.end('body-content', 'utf8');

    assert.deepStrictEqual(originalArgs, ['body-content', 'utf8']);
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run();
