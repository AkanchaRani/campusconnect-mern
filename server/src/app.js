import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { Event, publicEvent, categories } from './event.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5173' }));
app.use(express.json({ limit: '32kb' }));

const fail = (res, status, message) => res.status(status).json({ error: message });
const validId = id => mongoose.isValidObjectId(id);
const fields = ['title', 'description', 'category', 'venue', 'date', 'capacity', 'organizer'];
const pickFields = body => Object.fromEntries(fields.filter(key => Object.hasOwn(body, key)).map(key => [key, body[key]]));
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const hash = token => createHash('sha256').update(token).digest('hex');
function isOwner(req, event) {
  const token = req.get('X-Event-Key') || '';
  const actual = Buffer.from(hash(token));
  const expected = Buffer.from(event.ownerHash || '');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/categories', (_req, res) => res.json(categories));
app.get('/api/events', async (req, res) => {
  const query = {};
  if (req.query.category && categories.includes(req.query.category)) query.category = req.query.category;
  const events = await Event.find(query).sort({ date: 1 });
  res.json(events.map(publicEvent));
});
app.post('/api/events', async (req, res) => {
  const data = pickFields(req.body || {});
  if (!data.date || !Number.isFinite(Date.parse(data.date)) || new Date(data.date) <= new Date()) {
    return fail(res, 400, 'Choose a valid future date.');
  }
  const ownerKey = randomBytes(32).toString('hex');
  const event = await Event.create({ ...data, ownerHash: hash(ownerKey) });
  res.status(201).json({ ...publicEvent(event), ownerKey });
});
app.patch('/api/events/:id', async (req, res) => {
  if (!validId(req.params.id)) return fail(res, 400, 'Invalid event ID.');
  const event = await Event.findById(req.params.id);
  if (!event) return fail(res, 404, 'Event not found.');
  if (!isOwner(req, event)) return fail(res, 403, 'An event management key is required.');
  const changes = pickFields(req.body || {});
  if ('date' in changes && (!changes.date || !Number.isFinite(Date.parse(changes.date)) || new Date(changes.date) <= new Date())) {
    return fail(res, 400, 'Choose a valid future date.');
  }
  if ('capacity' in changes && Number(changes.capacity) < event.registrations.length) {
    return fail(res, 409, 'Capacity cannot be below the registration count.');
  }
  Object.assign(event, changes);
  await event.save();
  res.json(publicEvent(event));
});
app.delete('/api/events/:id', async (req, res) => {
  if (!validId(req.params.id)) return fail(res, 400, 'Invalid event ID.');
  const event = await Event.findById(req.params.id);
  if (!event) return fail(res, 404, 'Event not found.');
  if (!isOwner(req, event)) return fail(res, 403, 'An event management key is required.');
  await event.deleteOne();
  res.status(204).end();
});
app.post('/api/events/:id/registrations', async (req, res) => {
  if (!validId(req.params.id)) return fail(res, 400, 'Invalid event ID.');
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!name || name.length > 80 || email.length > 254 || !emailPattern.test(email)) {
    return fail(res, 400, 'Enter a valid name and email.');
  }
  // A single conditional update prevents concurrent requests from overbooking.
  const event = await Event.findOneAndUpdate({
    _id: req.params.id, date: { $gt: new Date() },
    'registrations.email': { $ne: email },
    $expr: { $lt: [{ $size: '$registrations' }, '$capacity'] },
  }, { $push: { registrations: { name, email } }, $inc: { __v: 1 } }, { returnDocument: 'after', runValidators: true });
  if (!event) {
    const exists = await Event.findById(req.params.id);
    return fail(res, exists ? 409 : 404, exists ? 'Event is full, past, or already registered.' : 'Event not found.');
  }
  const registration = event.registrations.find(item => item.email === email);
  res.status(201).json({ event: publicEvent(event), registrationId: registration._id });
});
app.delete('/api/events/:id/registrations/:registrationId', async (req, res) => {
  const { id, registrationId } = req.params;
  if (!validId(id) || !validId(registrationId)) return fail(res, 400, 'Invalid ID.');
  const event = await Event.findOneAndUpdate(
    { _id: id, 'registrations._id': registrationId },
    { $pull: { registrations: { _id: registrationId } }, $inc: { __v: 1 } }, { returnDocument: 'after' }
  );
  if (!event) return fail(res, 404, 'Registration not found.');
  res.json(publicEvent(event));
});
app.use((_req, res) => fail(res, 404, 'Route not found.'));
app.use((err, _req, res, _next) => {
  if (err.name === 'VersionError') return fail(res, 409, 'Event changed. Refresh and try again.');
  if (err.name === 'ValidationError' || err.name === 'CastError' || err.type === 'entity.parse.failed') {
    return fail(res, 400, 'Invalid input. Check the required fields and values.');
  }
  if (err.status === 413) return fail(res, 413, 'Request is too large.');
  console.error(err);
  return fail(res, 500, 'Something went wrong.');
});
export default app;
