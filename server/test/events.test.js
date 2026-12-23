import { test, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { Event } from '../src/event.js';

const dbName = 'campusconnect_test_' + process.pid;
const uri = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017';
const sample = () => ({
  title: 'Test workshop', description: 'A campus workshop', category: 'Technology',
  venue: 'Lab 1', organizer: 'Society', capacity: 2,
  date: new Date(Date.now() + 86400000).toISOString(),
});
async function signup(email, role) {
  const response = await request(app).post('/api/auth/signup').send({
    name: email.split('@')[0], email, password: 'Test-password-123', confirmPassword: 'Test-password-123', role,
  }).expect(201);
  return response.headers['set-cookie'][0].split(';')[0];
}
let organizer, student, second, third;
before(async () => {
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
  organizer = await signup('organizer@example.com', 'organizer');
  student = await signup('student@example.com', 'student');
  second = await signup('second@example.com', 'student');
  third = await signup('third@example.com', 'student');
});
after(async () => {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
test('login, logout and duplicate accounts', async () => {
  await request(app).post('/api/auth/signup').send({
    name: 'Duplicate', email: 'student@example.com', password: 'Test-password-123', confirmPassword: 'Test-password-123', role: 'student',
  }).expect(409);
  await request(app).post('/api/auth/login').send({ email: 'student@example.com', password: 'wrong' }).expect(401);
  const login = await request(app).post('/api/auth/login').send({ email: 'student@example.com', password: 'Test-password-123' }).expect(200);
  const cookie = login.headers['set-cookie'][0].split(';')[0];
  assert.equal(login.body.passwordHash, undefined);
  await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200);
  await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(204);
  await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401);
});
test('signup rejects invalid emails, weak passwords and mismatched confirmation', async () => {
  const valid = { name: 'Validation Test', email: 'validation@example.com', password: 'Strong-pass-123', confirmPassword: 'Strong-pass-123', role: 'student' };
  for (const change of [
    { email: 'not-an-email' }, { email: 'a..b@example.com' }, { email: 'a@-example.com' },
    { password: 'weak', confirmPassword: 'weak' }, { password: 'lowercase123!', confirmPassword: 'lowercase123!' },
    { confirmPassword: 'Different-pass-123' },
  ]) {
    await request(app).post('/api/auth/signup').send({ ...valid, ...change }).expect(400);
  }
});
test('create, edit and delete require organizer ownership', async () => {
  await request(app).post('/api/events').send(sample()).expect(401);
  await request(app).post('/api/events').set('Cookie', student).send(sample()).expect(403);
  const created = await request(app).post('/api/events').set('Cookie', organizer).send(sample()).expect(201);
  const { _id } = created.body;
  assert.equal(created.body.ownerHash, undefined);
  await request(app).patch('/api/events/' + _id).set('Cookie', student).send({ title: 'Changed' }).expect(403);
  await request(app).patch('/api/events/' + _id).set('Cookie', organizer).send({ title: 'Changed' }).expect(200);
  assert.equal((await Event.findById(_id)).title, 'Changed');
  await request(app).delete('/api/events/' + _id).set('Cookie', organizer).expect(204);
  assert.equal(await Event.findById(_id), null);
});
test('registration respects capacity, ownership and workspace', async () => {
  const { body: event } = await request(app).post('/api/events').set('Cookie', organizer).send(sample()).expect(201);
  const path = '/api/events/' + event._id + '/registrations';
  await request(app).post(path).set('Cookie', organizer).send({}).expect(403);
  const first = await request(app).post(path).set('Cookie', student).send({}).expect(201);
  await request(app).post(path).set('Cookie', student).send({}).expect(409);
  const parallel = await Promise.all([second, third].map(cookie => request(app).post(path).set('Cookie', cookie).send({})));
  assert.deepEqual(parallel.map(r => r.status).sort(), [201, 409]);
  const list = await request(app).get('/api/events').expect(200);
  const item = list.body.find(e => e._id === event._id);
  assert.equal(item.registeredCount, 2);
  assert.equal(item.registrations, undefined);
  const workspace = await request(app).get('/api/workspace').set('Cookie', student).expect(200);
  assert.equal(workspace.body.registrations[event._id], first.body.registrationId);
  await request(app).delete(path + '/' + first.body.registrationId).set('Cookie', second).expect(403);
  await request(app).delete(path + '/' + first.body.registrationId).set('Cookie', student).expect(200);
  assert.equal((await Event.findById(event._id)).registrations.length, 1);
  await request(app).patch('/api/events/' + event._id).set('Cookie', organizer).send({ capacity: 0 }).expect(409);
});
test('invalid input returns useful errors', async () => {
  await request(app).post('/api/events').set('Cookie', organizer).send({ ...sample(), date: 'invalid' }).expect(400);
  await request(app).post('/api/events').set('Cookie', organizer).send({ ...sample(), category: 'Unknown' }).expect(400);
  await request(app).post('/api/events').set('Cookie', organizer).send({ ...sample(), title: '' }).expect(400);
  await request(app).delete('/api/events/not-an-id').expect(400);
});
test('QR tickets allow only the event owner to check in once', async () => {
  const { body: event } = await request(app).post('/api/events').set('Cookie', organizer).send(sample()).expect(201);
  const registration = await request(app).post('/api/events/' + event._id + '/registrations').set('Cookie', student).send({}).expect(201);
  const code = 'CC:' + event._id + ':' + registration.body.ticketToken;
  assert.match(registration.body.ticketToken, /^[a-f0-9]{48}$/);
  const workspace = await request(app).get('/api/workspace').set('Cookie', student).expect(200);
  assert.equal(workspace.body.tickets[event._id], registration.body.ticketToken);
  await request(app).post('/api/tickets/verify').set('Cookie', student).send({ code }).expect(403);
  const otherOrganizer = await signup('other-organizer@example.com', 'organizer');
  await request(app).post('/api/tickets/verify').set('Cookie', otherOrganizer).send({ code }).expect(404);
  const verified = await request(app).post('/api/tickets/verify').set('Cookie', organizer).send({ code }).expect(200);
  assert.equal(verified.body.student.email, 'student@example.com');
  assert.equal(verified.body.event.title, event.title);
  assert.equal(verified.body.status, 'Registered');
  await request(app).post('/api/check-in').set('Cookie', student).send({ code }).expect(403);
  await request(app).post('/api/check-in').set('Cookie', organizer).send({ code }).expect(200);
  await request(app).post('/api/check-in').set('Cookie', organizer).send({ code }).expect(409);
  const checked = await request(app).post('/api/tickets/verify').set('Cookie', organizer).send({ code }).expect(200);
  assert.equal(checked.body.status, 'Checked in');
  const analytics = await request(app).get('/api/analytics').set('Cookie', organizer).expect(200);
  assert.equal(analytics.body.events.find(row => row.id === event._id).attended, 1);
  await request(app).get('/api/analytics').set('Cookie', student).expect(403);
});
test('AI recommendations return only known upcoming events', async () => {
  const { body: event } = await request(app).post('/api/events').set('Cookie', organizer).send(sample()).expect(201);
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-key';
  const fetchMock = mock.method(globalThis, 'fetch', async () => ({
    ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify([event._id, 'unknown']) }] } }] }),
  }));
  try {
    await request(app).post('/api/ai/recommendations').set('Cookie', student).send({ interests: ['Unknown'] }).expect(400);
    const result = await request(app).post('/api/ai/recommendations').set('Cookie', student).send({ interests: ['Technology'] }).expect(200);
    assert.deepEqual(result.body.events.map(e => e._id), [event._id]);
  } finally {
    fetchMock.mock.restore();
    if (previous === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previous;
  }
});
test('email verification and password reset use single-use links', async () => {
  const saved = { key: process.env.BREVO_API_KEY, sender: process.env.BREVO_SENDER_EMAIL };
  process.env.BREVO_API_KEY = 'test-key';
  process.env.BREVO_SENDER_EMAIL = 'sender@example.com';
  const messages = [];
  const fetchMock = mock.method(globalThis, 'fetch', async (_url, options) => {
    messages.push(JSON.parse(options.body));
    return { ok: true };
  });
  try {
    const email = 'verify@example.com';
    const password = 'Original-password-123';
    const signup = await request(app).post('/api/auth/signup').send({ name: 'Verify', email, password, confirmPassword: password, role: 'student' }).expect(201);
    assert.equal(signup.body.verificationRequired, true);
    await request(app).post('/api/auth/login').send({ email, password }).expect(403);
    const verify = messages[0].textContent.match(/#verify=([a-f0-9]{64})/)[1];
    await request(app).post('/api/auth/verify').send({ token: verify }).expect(200);
    await request(app).post('/api/auth/verify').send({ token: verify }).expect(400);
    const login = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
    const cookie = login.headers['set-cookie'][0].split(';')[0];
    await request(app).post('/api/auth/forgot-password').send({ email }).expect(200);
    const reset = messages[1].textContent.match(/#reset=([a-f0-9]{64})/)[1];
    await request(app).post('/api/auth/reset-password').send({ token: reset, password: 'New-password-123', confirmPassword: 'New-password-123' }).expect(200);
    await request(app).post('/api/auth/reset-password').send({ token: reset, password: 'New-password-123', confirmPassword: 'New-password-123' }).expect(400);
    await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401);
    await request(app).post('/api/auth/login').send({ email, password: 'New-password-123' }).expect(200);
  } finally {
    fetchMock.mock.restore();
    if (saved.key === undefined) delete process.env.BREVO_API_KEY; else process.env.BREVO_API_KEY = saved.key;
    if (saved.sender === undefined) delete process.env.BREVO_SENDER_EMAIL; else process.env.BREVO_SENDER_EMAIL = saved.sender;
  }
});
