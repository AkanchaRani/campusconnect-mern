// External services are optional in local development. Secrets stay on the server.
export function emailConfigured() {
  return Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL);
}
export async function sendAccountEmail(email, kind, token) {
  if (!emailConfigured()) return 'disabled';
  const base = (process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5173').replace(/\/$/, '');
  const link = base + '/#' + kind + '=' + encodeURIComponent(token);
  const subject = kind === 'verify' ? 'Verify your CampusConnect email' : 'Reset your CampusConnect password';
  const textContent = kind === 'verify'
    ? 'Verify your email using this link within 24 hours:\n' + link
    : 'Reset your password using this link within 1 hour. If you did not request this, ignore this email.\n' + link;
  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY },
      body: JSON.stringify({ sender: { name: 'CampusConnect', email: process.env.BREVO_SENDER_EMAIL }, to: [{ email }], subject, textContent }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok ? 'sent' : 'failed';
  } catch { return 'failed'; }
}
export async function generateDescription({ title, category, venue }) {
  if (!process.env.GEMINI_API_KEY) throw new Error('Gemini is not configured.');
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Write a concise, welcoming campus event description in plain text, under 700 characters. Do not invent dates or details. Event data: ' + JSON.stringify({ title, category, venue }) }] }],
        generationConfig: { maxOutputTokens: 1024 },
      }),
      signal: AbortSignal.timeout(15000),
    }
  );
  if (!response.ok) throw geminiError(response.status);
  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('').trim();
  if (!text) throw new Error('Gemini returned no draft. Try again.');
  return text.slice(0, 1000);
}

export async function recommendEvents(interests, events) {
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const candidates = events.map(event => ({
    id: String(event._id), title: event.title, category: event.category, date: event.date,
  }));
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: 'Rank up to five event IDs for these interests. Use only provided IDs. Data: ' + JSON.stringify({ interests, candidates }) }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: { type: 'ARRAY', items: { type: 'STRING' } } },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw geminiError(response.status);
  const result = await response.json();
  const ids = JSON.parse(result.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('') || '[]');
  if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string')) throw new Error('Invalid recommendation response.');
  return ids;
}

function geminiError(status) {
  const message = status === 404 ? 'Gemini model is unavailable for this project. Check GEMINI_MODEL.'
    : status === 401 || status === 403 ? 'Gemini access was denied. Check the API key and project permissions.'
    : status === 429 ? 'Gemini usage limit reached. Try again later.'
    : 'Gemini is temporarily unavailable. Try again later.';
  const error = new Error(message);
  error.isProviderError = true;
  return error;
}

export async function sendRegistrationEmail({ email, name, event, cancelled = false }) {
  if (!process.env.BREVO_API_KEY || !process.env.BREVO_SENDER_EMAIL) return 'disabled';
  const subject = cancelled ? 'CampusConnect registration cancelled' : 'CampusConnect registration confirmed';
  const text = cancelled
    ? `Hello ${name},\n\nYour registration for ${event.title} has been cancelled.`
    : `Hello ${name},\n\nYou are registered for ${event.title}.\nDate: ${new Date(event.date).toUTCString()}\nVenue: ${event.venue}`;
  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY },
      body: JSON.stringify({
        sender: { name: 'CampusConnect', email: process.env.BREVO_SENDER_EMAIL },
        to: [{ email }], subject, textContent: text,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
