import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { User, hashPassword, verifyPassword, safeUser, startSession, endSession, requireUser } from './auth.js';

const router = Router();
const limit = rateLimit({ windowMs: 15 * 60000, limit: 30, message: { error: 'Too many sign-in attempts. Try later.' } });
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
router.post('/signup', limit, async (req, res) => {
  const { name, email, password, role } = req.body || {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80 ||
      typeof email !== 'string' || email.length > 254 || !emailPattern.test(email.trim()) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128 ||
      !['student', 'organizer'].includes(role)) {
    return res.status(400).json({ error: 'Enter a valid name, email, role and password of 8–128 characters.' });
  }
  try {
    const user = await User.create({ name: name.trim(), email: email.trim().toLowerCase(), role, passwordHash: await hashPassword(password) });
    await startSession(res, user);
    res.status(201).json(safeUser(user));
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'An account with this email already exists.' });
    throw err;
  }
});
router.post('/login', limit, async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || email.length > 254 || typeof password !== 'string' || password.length > 128) {
    return res.status(400).json({ error: 'Enter your email and password.' });
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  await startSession(res, user);
  res.json(safeUser(user));
});
router.get('/me', requireUser, (req, res) => res.json(safeUser(req.user)));
router.post('/logout', async (req, res) => {
  await endSession(req, res);
  res.status(204).end();
});
export default router;
