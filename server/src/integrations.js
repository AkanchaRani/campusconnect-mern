// External services are optional in local development. Secrets stay on the server.
export async function generateDescription({ title, category, venue }) {
  if (!process.env.GEMINI_API_KEY) throw new Error('Gemini is not configured.');
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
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
  if (!response.ok) throw new Error('Gemini could not generate a draft. Try again later.');
  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('').trim();
  if (!text) throw new Error('Gemini returned no draft. Try again.');
  return text.slice(0, 1000);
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
