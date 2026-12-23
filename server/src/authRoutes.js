import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { randomBytes } from 'node:crypto';
import { User, Session, digest, hashPassword, verifyPassword, safeUser, startSession, endSession, requireUser } from './auth.js';
import { emailConfigured, sendAccountEmail } from './integrations.js';
import { validEmail, validPassword } from '../../shared/validation.js';

const router = Router();
const limit = rateLimit({ windowMs: 15 * 60000, limit: 30, message: { error: 'Too many sign-in attempts. Try later.' } });
const makeToken = () => randomBytes(32).toString('hex');
const validToken = token => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
async function sendVerification(user) {
  const token = makeToken();
  user.verificationHash = digest(token);
  user.verificationExpires = new Date(Date.now() + 86400000);
  await user.save();
  return sendAccountEmail(user.email, 'verify', token);
}
router.post('/signup', limit, async (req, res) => {
  const { name, email, password, confirmPassword, role } = req.body || {};
  if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (!validPassword(password) || password !== confirmPassword) {
    return res.status(400).json({ error: 'Meet the password requirements and confirm the same password.' });
  }
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80 ||
      !['student', 'organizer'].includes(role)) {
    return res.status(400).json({ error: 'Enter a valid name and account type.' });
  }
  try {
    if (process.env.NODE_ENV === 'production' && !emailConfigured()) {
      return res.status(503).json({ error: 'Email verification is not configured.' });
    }
    const user = await User.create({ name: name.trim(), email: email.trim().toLowerCase(), role,
      passwordHash: await hashPassword(password), emailVerified: !emailConfigured() });
    if (emailConfigured()) {
      const emailStatus = await sendVerification(user);
      return res.status(201).json({ verificationRequired: true, emailStatus });
    }
    await startSession(res, user);
    res.status(201).json({ user: safeUser(user), verificationRequired: false });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'An account with this email already exists.' });
    throw err;
  }
});
router.post('/login', limit, async (req, res) => {
  const { email, password } = req.body || {};
  if (!validEmail(email) || typeof password !== 'string' || !password || password.length > 128) {
    return res.status(400).json({ error: 'Enter your email and password.' });
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  if (user.emailVerified === false) return res.status(403).json({ error: 'Verify your email before logging in.' });
  await startSession(res, user);
  res.json(safeUser(user));
});
router.post('/verify', limit, async (req, res) => {
  const { token } = req.body || {};
  if (!validToken(token)) return res.status(400).json({ error: 'Invalid or expired verification link.' });
  const user = await User.findOneAndUpdate({
    verificationHash: digest(token), verificationExpires: { $gt: new Date() },
  }, { $set: { emailVerified: true }, $unset: { verificationHash: 1, verificationExpires: 1 } }, { returnDocument: 'after' });
  if (!user) return res.status(400).json({ error: 'Invalid or expired verification link.' });
  res.json({ verified: true });
});
router.post('/resend-verification', limit, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (validEmail(email) && emailConfigured()) {
    const user = await User.findOne({ email, emailVerified: { $ne: true } });
    if (user) await sendVerification(user);
  }
  res.json({ message: 'If an unverified account exists, a new link has been sent.' });
});
router.post('/forgot-password', limit, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (validEmail(email) && emailConfigured()) {
    const user = await User.findOne({ email, emailVerified: { $ne: false } });
    if (user) {
      const token = makeToken();
      user.resetHash = digest(token);
      user.resetExpires = new Date(Date.now() + 3600000);
      await user.save();
      await sendAccountEmail(user.email, 'reset', token);
    }
  }
  res.json({ message: 'If an account exists, a reset link has been sent.' });
});
router.post('/reset-password', limit, async (req, res) => {
  const { token, password, confirmPassword } = req.body || {};
  if (!validToken(token) || !validPassword(password) || password !== confirmPassword) {
    return res.status(400).json({ error: 'Invalid link or password. Meet the requirements and confirm your password.' });
  }
  const passwordHash = await hashPassword(password);
  const user = await User.findOneAndUpdate({
    resetHash: digest(token), resetExpires: { $gt: new Date() },
  }, { $set: { passwordHash }, $unset: { resetHash: 1, resetExpires: 1 } }, { returnDocument: 'after' });
  if (!user) return res.status(400).json({ error: 'Invalid or expired reset link.' });
  await Session.deleteMany({ userId: user._id });
  res.json({ reset: true });
});
router.get('/me', requireUser, (req, res) => res.json(safeUser(req.user)));
router.post('/logout', async (req, res) => {
  await endSession(req, res);
  res.status(204).end();
});
export default router;
