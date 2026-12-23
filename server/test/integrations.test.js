import { test, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { generateDescription, sendRegistrationEmail } from '../src/integrations.js';

const original = { ...process.env };
afterEach(() => {
  mock.restoreAll();
  for (const key of ['GEMINI_API_KEY', 'GEMINI_MODEL', 'BREVO_API_KEY', 'BREVO_SENDER_EMAIL']) {
    if (original[key] === undefined) delete process.env[key];
    else process.env[key] = original[key];
  }
});
test('email is disabled without configuration', async () => {
  delete process.env.BREVO_API_KEY;
  assert.equal(await sendRegistrationEmail({}), 'disabled');
});
test('Gemini draft uses server-side credentials and extracts text', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  mock.method(globalThis, 'fetch', async (_url, options) => {
    assert.equal(options.headers['x-goog-api-key'], 'test-key');
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'A campus workshop.' }] } }] }) };
  });
  assert.equal(await generateDescription({ title: 'Workshop', category: 'Technology', venue: '' }), 'A campus workshop.');
});
test('Brevo sends a transactional message and handles provider failure', async () => {
  process.env.BREVO_API_KEY = 'test-key';
  process.env.BREVO_SENDER_EMAIL = 'sender@example.com';
  mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(options.headers['api-key'], 'test-key');
    assert.equal(JSON.parse(options.body).to[0].email, 'student@example.com');
    return { ok: false };
  });
  const status = await sendRegistrationEmail({ email: 'student@example.com', name: 'Student', event: { title: 'Workshop', date: new Date(), venue: 'Lab' } });
  assert.equal(status, 'failed');
});
