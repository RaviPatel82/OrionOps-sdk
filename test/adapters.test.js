const assert = require('node:assert');
const { wrapHandler } = require('../adapters/http.js');

function fakeHttpReqRes({ url = '/test', method = 'GET', statusCode = 200 } = {}) {
  const req = {
    url,
    method,
    socket: { remoteAddress: '127.0.0.1' },
    headers: { 'user-agent': 'test-agent/1.0' },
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
    return Promise.resolve()
      .then(fn)
      .then(() => {
        console.log(`  ok  - ${name}`);
        passed++;
      })
      .catch((err) => {
        console.error(`  FAIL - ${name}`);
        console.error(`         ${err.message}`);
        failed++;
      });
  }

  // --- raw http adapter ---

  await test('http: returns original handler when no apiKey', () => {
    const handler = (req, res) => res.end('ok');
    const wrapped = wrapHandler(handler, { apiKey: undefined, enableLogging: false });
    assert.strictEqual(wrapped, handler);
  });

  await test('http: wraps res.end when configured', () => {
    const handler = (req, res) => res.end('ok');
    const wrapped = wrapHandler(handler, {
      apiKey: 'fake-key',
      enableLogging: false,
      endpoint: 'http://127.0.0.1:1/will-fail',
    });
    const { req, res } = fakeHttpReqRes();
    const originalEnd = res.end;
    wrapped(req, res);
    assert.notStrictEqual(res.end, originalEnd, 'res.end should be wrapped');
  });

  await test('http: does not wrap res.end for skipPaths', () => {
    const handler = (req, res) => res.end('ok');
    const wrapped = wrapHandler(handler, {
      apiKey: 'fake-key',
      enableLogging: false,
      skipPaths: ['/health'],
    });
    const { req, res } = fakeHttpReqRes({ url: '/health' });
    const originalEnd = res.end;
    wrapped(req, res);
    assert.strictEqual(res.end, originalEnd, 'res.end should NOT be wrapped for skipped paths');
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run();
