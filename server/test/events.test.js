import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { Event } from '../src/event.js';

// Each run uses an isolated database, which is removed after the tests.
const dbName = 'campusconnect_test_' + process.pid;
const uri = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017';
const sample = () => ({
  title: 'Test workshop', description: 'A campus workshop', category: 'Technology',
  venue: 'Lab 1', organizer: 'Society', capacity: 2,
  date: new Date(Date.now() + 86400000).toISOString(),
});
before(async () => { await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 }); });
after(async () => {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
test('create, edit and delete require the management key', async () => {
  const created = await request(app).post('/api/events').send(sample()).expect(201);
  const { _id, ownerKey } = created.body;
  assert.ok(ownerKey);
  assert.equal(created.body.ownerHash, undefined);
  await request(app).patch('/api/events/' + _id).send({ title: 'Changed' }).expect(403);
  await request(app).patch('/api/events/' + _id).set('X-Event-Key', ownerKey).send({ title: 'Changed' }).expect(200);
  assert.equal((await Event.findById(_id)).title, 'Changed');
  await request(app).delete('/api/events/' + _id).set('X-Event-Key', ownerKey).expect(204);
  assert.equal(await Event.findById(_id), null);
});
test('registration is unique, respects capacity and can be cancelled', async () => {
  const { body: event } = await request(app).post('/api/events').send(sample()).expect(201);
  const path = '/api/events/' + event._id + '/registrations';
  const first = await request(app).post(path).send({ name: 'Student One', email: 'one@example.com' }).expect(201);
  await request(app).post(path).send({ name: 'Duplicate', email: 'ONE@example.com' }).expect(409);
  const parallel = await Promise.all(['two', 'three'].map(name => request(app).post(path).send({ name, email: name + '@example.com' })));
  assert.deepEqual(parallel.map(r => r.status).sort(), [201, 409]);
  const list = await request(app).get('/api/events').expect(200);
  const item = list.body.find(e => e._id === event._id);
  assert.equal(item.registeredCount, 2);
  assert.equal(item.registrations, undefined);
  await request(app).delete(path + '/' + first.body.registrationId).expect(200);
  assert.equal((await Event.findById(event._id)).registrations.length, 1);
  await request(app).patch('/api/events/' + event._id).set('X-Event-Key', event.ownerKey).send({ capacity: 0 }).expect(409);
});
test('invalid input and missing resources return useful errors', async () => {
  await request(app).post('/api/events').send({ ...sample(), date: 'invalid' }).expect(400);
  await request(app).post('/api/events').send({ ...sample(), category: 'Unknown' }).expect(400);
  await request(app).post('/api/events').send({ ...sample(), title: '' }).expect(400);
  await request(app).get('/api/events/not-a-route').expect(404);
  await request(app).delete('/api/events/not-an-id').expect(400);
  await request(app).post('/api/events/507f1f77bcf86cd799439011/registrations').send({ name: 'Test', email: 'bad' }).expect(400);
  await request(app).post('/api/events/507f1f77bcf86cd799439011/registrations').send({ name: 'Test', email: 'test@example.com' }).expect(404);
});
