import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Upload, ScanLine, Sparkles } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api, json } from './api';
import './tools.css';

const dayKey = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
export function CalendarView({ events, selected, onSelect }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const first = (month.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const counts = new Map();
  events.forEach(event => {
    const key = dayKey(new Date(event.date));
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  function shift(delta) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));
    onSelect('');
  }
  return <section className="tool-panel">
    <div className="tool-heading"><h2>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
      <div className="tool-actions"><button className="secondary" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={18}/></button>
      <button className="secondary" aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={18}/></button></div>
    </div>
    <div className="calendar-grid">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <div className="weekday" key={d}>{d}</div>)}
      {Array.from({ length: first }, (_, i) => <div key={'blank' + i}/>)}
      {Array.from({ length: days }, (_, i) => {
        const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
        const key = dayKey(date);
        return <button key={key} className={'calendar-day ' + (selected === key ? 'chosen' : '')} onClick={() => onSelect(selected === key ? '' : key)}>
          {i + 1}{counts.has(key) && <small>{counts.get(key)} event{counts.get(key) > 1 ? 's' : ''}</small>}
        </button>;
      })}
    </div>
    <p className="tool-help">Select a date to filter the event list below.</p>
  </section>;
}
export const eventDay = value => dayKey(new Date(value));

export function TicketCode({ eventId, token }) {
  const code = 'CC:' + eventId + ':' + token;
  const [copied, setCopied] = useState(false);
  return <div className="ticket-code">
    {token ? <><QRCodeSVG value={code} size={190} level="M"/><p>Show this QR code to the event organizer.</p>
      <button className="secondary" onClick={async () => { try { await navigator.clipboard.writeText(code); setCopied(true); } catch { setCopied(false); } }}>{copied ? 'Copied' : 'Copy ticket code'}</button>
      <details><summary>Show code</summary><code>{code}</code></details>
    </> : <p>This older registration has no QR ticket. Cancel and register again to receive one.</p>}
  </div>;
}
export function AnalyticsView() {
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  function refresh() { api('/analytics').then(data => setRows(data.events)).catch(err => setMessage(err.message)); }
  useEffect(refresh, []);
  const totals = rows.reduce((a, row) => ({
    registered: a.registered + row.registered, attended: a.attended + row.attended, capacity: a.capacity + row.capacity,
  }), { registered: 0, attended: 0, capacity: 0 });
  async function checkIn(value) {
    setBusy(true); setMessage('');
    try {
      const result = await api('/check-in', { method: 'POST', body: json({ code: value }) });
      setMessage(result.message + ' ' + result.eventTitle); setCode(''); refresh();
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }
  async function scanFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width; canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d'); ctx.drawImage(bitmap, 0, 0); bitmap.close();
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const { default: jsQR } = await import('jsqr');
      const result = jsQR(image.data, image.width, image.height);
      if (!result) throw new Error('No QR code found in the image.');
      setCode(result.data); setMessage('QR code loaded. Confirm check-in below.');
    } catch (err) { setMessage(err.message); }
    e.target.value = '';
  }
  return <div className="tools-stack">
    <div className="stat-grid">{[['Events', rows.length], ['Registrations', totals.registered], ['Checked in', totals.attended], ['Seats remaining', totals.capacity - totals.registered]].map(([label, value]) =>
      <div className="stat-card" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <section className="tool-panel"><h2>Event attendance</h2>
      {rows.length ? rows.map(row => <div className="bar-row" key={row.id}><div><strong>{row.title}</strong><span>{row.attended} attended · {row.registered}/{row.capacity} registered</span></div>
        <div className="bar-track"><span style={{ width: (row.registered / row.capacity * 100) + '%' }}/><i style={{ width: (row.attended / row.capacity * 100) + '%' }}/></div></div>) : <p className="tool-help">Create an event to see analytics.</p>}
      <p className="tool-help">Purple shows registrations. Green shows check-ins.</p>
    </section>
    <section className="tool-panel"><h2><ScanLine size={22}/> Ticket check-in</h2>
      <p className="tool-help">Upload a QR image or paste a ticket code for one of your events.</p>
      <div className="tool-actions"><label className="secondary upload-label"><Upload size={16}/> Read QR image<input type="file" accept="image/*" onChange={scanFile}/></label></div>
      <form className="check-form" onSubmit={e => { e.preventDefault(); checkIn(code); }}>
        <input aria-label="Ticket code" placeholder="Paste ticket code" value={code} onChange={e => setCode(e.target.value)} required/>
        <button className="primary" disabled={busy}>Check in</button>
      </form>
      {message && <p role="status" className="tool-help">{message}</p>}
    </section>
  </div>;
}
export function Recommendations({ categories, enabled, onRegister }) {
  const [interests, setInterests] = useState([]);
  const [results, setResults] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  function toggle(cat) { setInterests(old => old.includes(cat) ? old.filter(c => c !== cat) : [...old, cat]); setResults(null); }
  async function generate() {
    setBusy(true); setMessage('');
    try { const data = await api('/ai/recommendations', { method: 'POST', body: json({ interests }) }); setResults(data.events); }
    catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }
  return <section className="tool-panel">
    <h2><Sparkles size={22}/> AI recommendations</h2>
    <p className="tool-help">Choose interests to rank upcoming events with Gemini.</p>
    <div className="chips">{categories.map(cat => <button className={'chip ' + (interests.includes(cat) ? 'selected' : '')} key={cat} onClick={() => toggle(cat)}>{cat}</button>)}</div>
    <button className="primary" disabled={!enabled || !interests.length || busy} onClick={generate}>{busy ? 'Finding events…' : 'Get recommendations'}</button>
    {!enabled && <p className="tool-help">Configure Gemini to enable recommendations.</p>}
    {message && <p role="alert" className="tool-help">{message}</p>}
    {results && !results.length && <p className="tool-help">No matching events are available right now.</p>}
    {results?.map(event => <div className="bar-row" key={event._id}><strong>{event.title}</strong><span>{event.category} · {event.venue}</span>
      <button className="secondary" onClick={() => onRegister(event)}>Register</button></div>)}
  </section>;
}
