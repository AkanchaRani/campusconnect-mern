import mongoose from 'mongoose';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['student', 'organizer'], required: true },
  emailVerified: { type: Boolean, default: false },
  verificationHash: { type: String, select: false },
  verificationExpires: { type: Date, select: false },
  resetHash: { type: String, select: false },
  resetExpires: { type: Date, select: false },
}, { timestamps: true });
const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});
export const User = mongoose.model('User', userSchema);
export const Session = mongoose.model('Session', sessionSchema);
export const digest = value => createHash('sha256').update(value).digest('hex');
const lifetime = 7 * 24 * 60 * 60 * 1000;
const cookieOptions = () => ({
  httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/',
});
export const safeUser = user => ({ id: user._id, name: user.name, email: user.email, role: user.role });
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return salt + ':' + key.toString('hex');
}
export async function verifyPassword(password, stored) {
  const [salt, hex] = (stored || '').split(':');
  if (!salt || !hex) return false;
  const expected = Buffer.from(hex, 'hex');
  const actual = await scrypt(password, salt, 64);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
function cookieToken(req) {
  return (req.headers.cookie || '').split(';').map(s => s.trim())
    .find(s => s.startsWith('cc_session='))?.slice('cc_session='.length) || '';
}
export async function startSession(res, user) {
  const token = randomBytes(32).toString('hex');
  await Session.create({ tokenHash: digest(token), userId: user._id, expiresAt: new Date(Date.now() + lifetime) });
  res.cookie('cc_session', token, { ...cookieOptions(), maxAge: lifetime });
}
export async function endSession(req, res) {
  const token = cookieToken(req);
  if (token) await Session.deleteOne({ tokenHash: digest(token) });
  res.clearCookie('cc_session', cookieOptions());
}
export async function loadUser(req, _res, next) {
  const token = cookieToken(req);
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    const session = await Session.findOne({ tokenHash: digest(token), expiresAt: { $gt: new Date() } });
    if (session) req.user = await User.findById(session.userId);
    if (req.user?.emailVerified === false) req.user = null;
  }
  next();
}
export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in first.' });
  next();
}
