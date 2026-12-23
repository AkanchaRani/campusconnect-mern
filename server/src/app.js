import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { generateDescription, recommendEvents, sendRegistrationEmail } from './integrations.js';
import { loadUser, requireUser } from './auth.js';
import authRoutes from './authRoutes.js';
import { Event, publicEvent, categories } from './event.js';

const app = express();
app.use(helmet());
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5173';
const allowedOrigins = [clientOrigin, ...(process.env.CLIENT_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)];
app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)), credentials: true }));
app.use(express.json({ limit: '32kb' }));
app.use((req, res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('Origin') && !allowedOrigins.includes(req.get('Origin'))) {
    return res.status(403).json({ error: 'Origin not allowed.' });
  }
  next();
});
app.use(loadUser);
app.use('/api/auth', authRoutes);

const fail = (res, status, message) => res.status(status).json({ error: message });
const validId = id => mongoose.isValidObjectId(id);
const fields = ['title', 'description', 'category', 'venue', 'date', 'capacity', 'organizer'];
const pickFields = body => Object.fromEntries(fields.filter(key => Object.hasOwn(body, key)).map(key => [key, body[key]]));
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const hash = token => createHash('sha256').update(token).digest('hex');
function isOwner(req, event) {
  if (event.ownerId) return Boolean(req.user && String(event.ownerId) === String(req.user._id));
  const token = req.get('X-Event-Key') || '';
  const actual = Buffer.from(hash(token));
  const expected = Buffer.from(event.ownerHash || '');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/categories', (_req, res) => res.json(categories));
app.get('/api/features', (_req, res) => res.json({
  gemini: Boolean(process.env.GEMINI_API_KEY),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  email: Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL),
}));
const aiLimit = rateLimit({ windowMs: 60000, limit: 10, message: { error: 'Too many requests. Try again in a minute.' } });
const registrationLimit = rateLimit({ windowMs: 600000, limit: 30, message: { error: 'Too many registration requests. Try again later.' } });
app.post('/api/ai/description', requireUser, aiLimit, async (req, res) => {
  if (req.user.role !== 'organizer') return fail(res, 403, 'Organizer account required.');
  if (!process.env.GEMINI_API_KEY) return fail(res, 503, 'Gemini is not configured.');
  const { title, category, venue = '' } = req.body || {};
  if (typeof title !== 'string' || !title.trim() || title.length > 100 ||
      !categories.includes(category) || typeof venue !== 'string' || venue.length > 100) {
    return fail(res, 400, 'Enter a title and category first.');
  }
  try {
    res.json({ description: await generateDescription({ title: title.trim(), category, venue }) });
  } catch (err) {
    fail(res, 502, err.isProviderError ? err.message : 'Gemini could not generate a draft. Try again later.');
  }
});
app.post('/api/ai/recommendations', requireUser, aiLimit, async (req, res) => {
  if (!process.env.GEMINI_API_KEY) return fail(res, 503, 'Gemini is not configured.');
  const interests = req.body?.interests;
  if (!Array.isArray(interests) || !interests.length || interests.length > categories.length ||
      !interests.every(item => categories.includes(item))) return fail(res, 400, 'Select at least one valid interest.');
  const candidates = await Event.find({
    date: { $gt: new Date() }, 'registrations.userId': { $ne: req.user._id },
    $expr: { $lt: [{ $size: '$registrations' }, '$capacity'] },
  }).sort({ date: 1 }).limit(30);
  if (!candidates.length) return res.json({ events: [] });
  try {
    const ids = await recommendEvents(interests, candidates);
    const byId = new Map(candidates.map(event => [String(event._id), event]));
    const events = [...new Set(ids)].filter(id => byId.has(id)).slice(0, 5).map(id => publicEvent(byId.get(id)));
    res.json({ events });
  } catch (err) { fail(res, 502, err.isProviderError ? err.message : 'Gemini recommendations are unavailable. Try again later.'); }
});
app.get('/api/events', async (req, res) => {
  const query = {};
  if (req.query.category && categories.includes(req.query.category)) query.category = req.query.category;
  const events = await Event.find(query).sort({ date: 1 });
  res.json(events.map(publicEvent));
});
app.get('/api/workspace', requireUser, async (req, res) => {
  const events = await Event.find({ $or: [{ ownerId: req.user._id }, { 'registrations.userId': req.user._id }] });
  const owned = {}, registrations = {}, tickets = {};
  for (const event of events) {
    if (String(event.ownerId) === String(req.user._id)) owned[event._id] = true;
    const registration = event.registrations.find(r => String(r.userId) === String(req.user._id));
    if (registration) {
      registrations[event._id] = registration._id;
      if (registration.ticketToken) tickets[event._id] = registration.ticketToken;
    }
  }
  res.json({ owned, registrations, tickets });
});
app.get('/api/analytics', requireUser, async (req, res) => {
  if (req.user.role !== 'organizer') return fail(res, 403, 'Organizer account required.');
  const events = await Event.find({ ownerId: req.user._id }).sort({ date: 1 });
  const rows = events.map(event => ({
    id: event._id, title: event.title, capacity: event.capacity,
    registered: event.registrations.length,
    attended: event.registrations.filter(r => r.checkedInAt).length,
  }));
  res.json({ events: rows });
});
app.post('/api/tickets/verify', requireUser, registrationLimit, async (req, res) => {
  if (req.user.role !== 'organizer') return fail(res, 403, 'Organizer account required.');
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const match = /^CC:([a-f0-9]{24}):([a-f0-9]{48})$/.exec(code);
  if (!match) return fail(res, 400, 'Invalid ticket code.');
  const [, id, token] = match;
  const event = await Event.findOne({ _id: id, ownerId: req.user._id, 'registrations.ticketToken': token });
  const registration = event?.registrations.find(item => item.ticketToken === token);
  if (!registration) return fail(res, 404, 'Ticket not found for your events.');
  res.json({
    event: { title: event.title, date: event.date, venue: event.venue },
    student: { name: registration.name, email: registration.email },
    registeredAt: registration.createdAt,
    checkedInAt: registration.checkedInAt || null,
    status: registration.checkedInAt ? 'Checked in' : 'Registered',
  });
});
app.post('/api/check-in', requireUser, registrationLimit, async (req, res) => {
  if (req.user.role !== 'organizer') return fail(res, 403, 'Organizer account required.');
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const match = /^CC:([a-f0-9]{24}):([a-f0-9]{48})$/.exec(code);
  if (!match) return fail(res, 400, 'Invalid ticket code.');
  const [, id, token] = match;
  const event = await Event.findOneAndUpdate({
    _id: id, ownerId: req.user._id,
    registrations: { $elemMatch: { ticketToken: token, checkedInAt: null } },
  }, { $set: { 'registrations.$.checkedInAt': new Date() }, $inc: { __v: 1 } }, { returnDocument: 'after' });
  if (!event) return fail(res, 409, 'Ticket is invalid, already checked in, or belongs to another event.');
  res.json({ message: 'Checked in successfully.', eventTitle: event.title });
});
app.post('/api/events', requireUser, async (req, res) => {
  if (req.user.role !== 'organizer') return fail(res, 403, 'Organizer account required.');
  const data = pickFields(req.body || {});
  if (!data.date || !Number.isFinite(Date.parse(data.date)) || new Date(data.date) <= new Date()) {
    return fail(res, 400, 'Choose a valid future date.');
  }
  const ownerKey = randomBytes(32).toString('hex');
  const event = await Event.create({ ...data, ownerHash: hash(ownerKey), ownerId: req.user._id });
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
app.post('/api/events/:id/registrations', requireUser, registrationLimit, async (req, res) => {
  if (req.user.role !== 'student') return fail(res, 403, 'Only student accounts can register for events.');
  if (!validId(req.params.id)) return fail(res, 400, 'Invalid event ID.');
  const { name, email } = req.user;
  if (!name || name.length > 80 || email.length > 254 || !emailPattern.test(email)) {
    return fail(res, 400, 'Enter a valid name and email.');
  }
  // A single conditional update prevents concurrent requests from overbooking.
  const event = await Event.findOneAndUpdate({
    _id: req.params.id, date: { $gt: new Date() },
    'registrations.email': { $ne: email },
    $expr: { $lt: [{ $size: '$registrations' }, '$capacity'] },
  }, { $push: { registrations: { name, email, userId: req.user._id, ticketToken: randomBytes(24).toString('hex') } }, $inc: { __v: 1 } }, { returnDocument: 'after', runValidators: true });
  if (!event) {
    const exists = await Event.findById(req.params.id);
    return fail(res, exists ? 409 : 404, exists ? 'Event is full, past, or already registered.' : 'Event not found.');
  }
  const registration = event.registrations.find(item => item.email === email);
  const emailStatus = await sendRegistrationEmail({ email, name, event });
  res.status(201).json({ event: publicEvent(event), registrationId: registration._id, ticketToken: registration.ticketToken, emailStatus });
});
app.delete('/api/events/:id/registrations/:registrationId', async (req, res) => {
  const { id, registrationId } = req.params;
  if (!validId(id) || !validId(registrationId)) return fail(res, 400, 'Invalid ID.');
  const previous = await Event.findOne({ _id: id, 'registrations._id': registrationId });
  const registration = previous?.registrations.id(registrationId);
  if (!registration) return fail(res, 404, 'Registration not found.');
  if (registration.userId && (!req.user || String(registration.userId) !== String(req.user._id))) {
    return fail(res, 403, 'This registration belongs to another account.');
  }
  const event = await Event.findOneAndUpdate(
    { _id: id, 'registrations._id': registrationId },
    { $pull: { registrations: { _id: registrationId } }, $inc: { __v: 1 } }, { returnDocument: 'after' }
  );
  if (!event) return fail(res, 404, 'Registration not found.');
  const emailStatus = await sendRegistrationEmail({ email: registration.email, name: registration.name, event, cancelled: true });
  res.json({ event: publicEvent(event), emailStatus });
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
