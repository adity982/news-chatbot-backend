const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.GEMINI_API_KEY = 'test-key';
const app = require('../src/app');
const { validateChatRequest } = require('../src/controllers/chatController');

function post(server, path, body, contentType = 'application/json') {
  const { port } = server.address();
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, path, method: 'POST', headers: { 'Content-Type': contentType } },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve({ status: res.statusCode, body: data }));
      }
    );
    req.on('error', reject);
    req.end(body);
  });
}

test('validateChatRequest accepts a message with or without a session', () => {
  assert.equal(validateChatRequest({ message: 'What happened in AI today?' }), null);
  assert.equal(
    validateChatRequest({ message: 'More?', sessionId: '3f1c2b9e-8a4d-4c1e-9b7a-1d2e3f4a5b6c' }),
    null
  );
});

test('validateChatRequest rejects missing, blank, huge or non-string messages', () => {
  for (const body of [undefined, {}, { message: '' }, { message: '   ' }, { message: 42 }, { message: 'x'.repeat(2001) }]) {
    assert.match(validateChatRequest(body), /message/);
  }
});

test('validateChatRequest rejects session ids that are not UUIDs', () => {
  assert.match(validateChatRequest({ message: 'hi', sessionId: '../../admin' }), /sessionId/);
  assert.match(validateChatRequest({ message: 'hi', sessionId: { $gt: '' } }), /sessionId/);
});

test('POST /api/chat answers bad input with 400 before calling any service', async (t) => {
  const server = app.listen(0);
  t.after(() => server.close());
  const blank = await post(server, '/api/chat', JSON.stringify({ message: '  ' }));
  assert.equal(blank.status, 400);
  const malformed = await post(server, '/api/chat', '{"message": "hi"');
  assert.equal(malformed.status, 400);
});
