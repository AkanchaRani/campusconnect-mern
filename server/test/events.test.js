import { test, before, after } from 'node:test';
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
    name: email.split('@')[0], email, password: 'test-password-123', role,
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
    name: 'Duplicate', email: 'student@example.com', password: 'test-password-123', role: 'student',
  }).expect(409);
  await request(app).post('/api/auth/login').send({ email: 'student@example.com', password: 'wrong' }).expect(401);
  const login = await request(app).post('/api/auth/login').send({ email: 'student@example.com', password: 'test-password-123' }).expect(200);
  const cookie = login.headers['set-cookie'][0].split(';')[0];
  assert.equal(login.body.passwordHash, undefined);
  await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200);
  await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(204);
  await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401);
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
