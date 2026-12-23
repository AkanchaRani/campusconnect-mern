import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CalendarDays, Compass, Ticket, LayoutGrid, Plus, Search, MapPin, ArrowUpRight, X, Pencil, Trash2, GraduationCap, BarChart3, Sparkles } from 'lucide-react';
import { api, json } from './api';
import { EventArt } from './Art';
import Landing from './Landing';
import { DashboardHeader, DashboardWelcome, SeatMeter } from './DashboardUI';
import { CalendarView, eventDay, TicketCode, AnalyticsView, Recommendations } from './WorkspaceTools';
import './style.css';

const categories = ['Technology', 'Cultural', 'Sports', 'Academic', 'Community'];
function App() {
  const [events, setEvents] = useState([]);
  const [page, setPage] = useState('Discover');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [registrations, setRegistrations] = useState({});
  const [owned, setOwned] = useState({});
  const [tickets, setTickets] = useState({});
  const [selectedDay, setSelectedDay] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState(null);
  const [linkToken, setLinkToken] = useState('');
  const [ticketLink, setTicketLink] = useState(() => {
    const code = new URLSearchParams(window.location.hash.slice(1)).get('ticket');
    return code || sessionStorage.getItem('cc-pending-ticket') || '';
  });
  const [modal, setModal] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [features, setFeatures] = useState({ gemini: false, email: false });
  async function refresh() {
    try { setEvents(await api('/events')); setError(''); }
    catch (err) { setError('Could not load events. Check that the API and database are running.'); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    refresh();
    api('/features').then(setFeatures).catch(() => {});
    api('/auth/me').then(setUser).catch(() => { if (ticketLink) setAuthMode('login'); });
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const verify = fragment.get('verify');
    const reset = fragment.get('reset');
    if (fragment.get('ticket')) {
      sessionStorage.setItem('cc-pending-ticket', fragment.get('ticket'));
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (verify || reset) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      if (verify) {
        api('/auth/verify', { method: 'POST', body: json({ token: verify }) })
          .then(() => setNotice('Email verified. You can log in.'))
          .catch(err => setNotice(err.message));
      } else { setLinkToken(reset); setAuthMode('reset'); }
    }
  }, []);
  useEffect(() => {
    if (!ticketLink || !user) return;
    if (user.role === 'organizer') setPage('Analytics');
    else { setNotice('Sign in with an organizer account to verify this ticket.'); setAuthMode('login'); }
  }, [user, ticketLink]);
  function consumeTicketLink() {
    sessionStorage.removeItem('cc-pending-ticket'); setTicketLink('');
  }
  useEffect(() => {
    if (!user) { setRegistrations({}); setOwned({}); setTickets({}); return; }
    api('/workspace').then(data => {
      setRegistrations(data.registrations); setOwned(data.owned); setTickets(data.tickets || {});
    }).catch(err => setNotice(err.message));
  }, [user]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!modal && !authMode) return;
    const onKey = e => { if (e.key === 'Escape') { setModal(null); setAuthMode(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, authMode]);
  function navigate(next) { setPage(next); setCategory('All'); setSearch(''); setSelectedDay(''); }
  function open(type, event = null) {
    setError('');
    if (!user) { setAuthMode('login'); setNotice('Sign in to continue.'); return; }
    if (type === 'register' && user.role !== 'student') {
      setNotice('Only student accounts can register for events.'); return;
    }
    if (['create', 'edit', 'delete'].includes(type) && user.role !== 'organizer') {
      setNotice('An organizer account is required to manage events.'); return;
    }
    setModal({ type, event });
  }
  async function signIn(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true); setError('');
    try {
      if (['forgot', 'resend', 'reset'].includes(authMode)) {
        const route = { forgot: 'forgot-password', resend: 'resend-verification', reset: 'reset-password' }[authMode];
        const result = await api('/auth/' + route, { method: 'POST', body: json({ ...data, token: linkToken }) });
        setNotice(result.message || 'Password updated. Please log in.');
        setLinkToken(''); setAuthMode(null);
      } else {
        const result = await api('/auth/' + authMode, { method: 'POST', body: json(data) });
        if (result.verificationRequired) {
          setNotice(result.emailStatus === 'sent' ? 'Check your email to verify your account.' : 'Verification email failed. Use resend verification to try again.');
          setAuthMode('login');
        } else {
          setUser(result.user || result); setAuthMode(null); setNotice('Signed in successfully.');
        }
      }
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function signOut() {
    try {
      await api('/auth/logout', { method: 'POST' });
      setUser(null); navigate('Discover'); setNotice('Signed out.');
    } catch (err) { setNotice(err.message); }
  }
  async function submit(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true); setError('');
    try {
      if (modal.type === 'create' || modal.type === 'edit') {
        const payload = { ...form, capacity: Number(form.capacity), date: new Date(form.date).toISOString() };
        const result = await api(modal.type === 'create' ? '/events' : '/events/' + modal.event._id, {
          method: modal.type === 'create' ? 'POST' : 'PATCH', body: json(payload),
          headers: {},
        });
        if (modal.type === 'create') setOwned(old => ({ ...old, [result._id]: true }));
        setNotice(modal.type === 'create' ? 'Event published.' : 'Event updated.');
      } else if (modal.type === 'register') {
        const result = await api('/events/' + modal.event._id + '/registrations', { method: 'POST', body: json(form) });
        setRegistrations(old => ({ ...old, [modal.event._id]: result.registrationId }));
        setTickets(old => ({ ...old, [modal.event._id]: result.ticketToken }));
        setNotice(result.emailStatus === 'sent' ? 'Registration confirmed. Email sent.' : result.emailStatus === 'failed' ? 'Registration confirmed. Email delivery failed.' : 'Registration confirmed.');
      } else if (modal.type === 'cancel') {
        const result = await api('/events/' + modal.event._id + '/registrations/' + registrations[modal.event._id], { method: 'DELETE' });
        setRegistrations(old => { const next = { ...old }; delete next[modal.event._id]; return next; });
        setTickets(old => { const next = { ...old }; delete next[modal.event._id]; return next; });
        setNotice(result.emailStatus === 'sent' ? 'Registration cancelled. Email sent.' : result.emailStatus === 'failed' ? 'Registration cancelled. Email delivery failed.' : 'Registration cancelled.');
      } else if (modal.type === 'delete') {
        await api('/events/' + modal.event._id, { method: 'DELETE' });
        setOwned(old => { const next = { ...old }; delete next[modal.event._id]; return next; });
        setNotice('Event deleted.');
      }
      setModal(null); await refresh();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  const visible = events.filter(event => {
    if (page === 'My registrations' && !registrations[event._id]) return false;
    if (page === 'Manage events' && !owned[event._id]) return false;
    if (page === 'Discover' && new Date(event.date) <= new Date()) return false;
    if (page === 'Calendar' && selectedDay && eventDay(event.date) !== selectedDay) return false;
    return (category === 'All' || event.category === category) &&
      [event.title, event.venue, event.organizer].some(value => value.toLowerCase().includes(search.toLowerCase().trim()));
  });
  const nav = [[Compass, 'Discover'], [CalendarDays, 'Calendar'],
    ...(user?.role === 'organizer' ? [[LayoutGrid, 'Manage events'], [BarChart3, 'Analytics']] : [[Ticket, 'My registrations'], [Sparkles, 'Recommendations']])];
  return <div className="shell">
    {!user ? <Landing events={events} onAuth={mode => { setError(''); setAuthMode(mode); }}/> : <>
    <DashboardHeader user={user} collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} onLogout={signOut}/>
    <div className={'workspace dashboard ' + (collapsed ? 'sidebar-collapsed' : '')}>
      <aside className="sidebar">
        <div className="side-label">WORKSPACE</div>
        <nav aria-label="Workspace navigation">{nav.map(([Icon, label]) => <button key={label} title={label} aria-label={label} aria-current={page === label ? 'page' : undefined} className={page === label ? 'nav active' : 'nav'} onClick={() => navigate(label)}><Icon size={19}/><span>{label}</span></button>)}</nav>
        <div className="side-note"><span className="side-note-icon"><CalendarDays size={20}/></span><strong>Campus calendar</strong><span>Plan your next campus activity.</span><button onClick={() => navigate('Calendar')}>Open calendar →</button></div>
      </aside>
      <main>
        {page === 'Analytics' ? <><div className="section-head"><div><div className="overline">ORGANIZER WORKSPACE</div><h2>Analytics</h2></div></div><AnalyticsView initialCode={ticketLink} onLinkConsumed={consumeTicketLink}/></> :
        page === 'Recommendations' ? <><div className="section-head"><div><div className="overline">FOR YOU</div><h2>Recommendations</h2></div></div>
          <Recommendations categories={categories} enabled={features.gemini} onRegister={event => open('register', event)}/></> : <>
        {page === 'Discover' && <DashboardWelcome user={user} events={events} registrations={registrations} owned={owned} onNavigate={navigate} onCreate={() => open('create')}/>}
        {page === 'Calendar' && <CalendarView events={events} selected={selectedDay} onSelect={setSelectedDay}/>}
        <div className="section-head">
          <div><div className="overline">{page === 'Discover' ? 'EVENT DIRECTORY' : 'YOUR WORKSPACE'}</div><h2>{page === 'Discover' ? 'Upcoming events' : page}</h2></div>
          {user.role === 'organizer' && page !== 'Discover' && <button className="primary" onClick={() => open('create')}><Plus size={18}/> Create event</button>}
        </div>
        <div className="toolbar"><label className="search"><Search size={18}/><input placeholder="Search events or venues" value={search} onChange={e => setSearch(e.target.value)}/></label></div>
        <div className="chips">{['All', ...categories].map(cat => <button key={cat} className={category === cat ? 'chip selected' : 'chip'} onClick={() => setCategory(cat)}>{cat}</button>)}</div>
        {!modal && error && <div role="alert" className="alert">{error} <button onClick={refresh}>Retry</button></div>}
        {loading ? <p>Loading events…</p> : !visible.length ? <div className="empty">No events found. Try another filter or create an event.</div> :
          <div className="grid">{visible.map(event => <article className="card" key={event._id}>
            <div className="card-art"><EventArt category={event.category}/><span className="category">{event.category}</span>
              <span className="cover-date"><strong>{new Date(event.date).getDate()}</strong><small>{new Date(event.date).toLocaleDateString(undefined, { month: 'short' })}</small></span></div>
            <div className="card-body">
              <div className="date"><CalendarDays size={15}/>{new Date(event.date).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</div>
              <h3>{event.title}</h3><p>{event.description}</p>
              <div className="meta"><MapPin size={16}/>{event.venue}</div>
              <SeatMeter count={event.registeredCount} capacity={event.capacity}/>
              <div className="card-actions">
                {page === 'Manage events' ? <><button className="secondary" onClick={() => open('edit', event)}><Pencil size={15}/> Edit</button><button className="secondary" onClick={() => open('delete', event)}><Trash2 size={15}/> Delete</button></> :
                  <>{user.role === 'student' && <button className="secondary" disabled={new Date(event.date) <= new Date() && !registrations[event._id]} onClick={() => open(registrations[event._id] ? 'cancel' : 'register', event)}>{registrations[event._id] ? 'Cancel registration' : 'Register'} <ArrowUpRight size={16}/></button>}
                  {registrations[event._id] && <button className="secondary" onClick={() => open('ticket', event)}><Ticket size={15}/> View ticket</button>}</>}
              </div>
            </div>
          </article>)}</div>}
      </>}</main>
    </div>
    </>}
    {notice && <div className="toast" role="status">{notice}</div>}
    {modal && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null); }}>
      <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <button className="close" aria-label="Close" onClick={() => setModal(null)}><X size={20}/></button>
        <h2 id="dialog-title">{{ create: 'Create event', edit: 'Edit event', register: 'Register for event', cancel: 'Cancel registration', delete: 'Delete event', ticket: 'Your event ticket' }[modal.type]}</h2>
        {modal.type === 'ticket' ? <><p>{modal.event.title}</p><TicketCode eventId={modal.event._id} token={tickets[modal.event._id]}/></> :
        <form onSubmit={submit}>
          {(modal.type === 'create' || modal.type === 'edit') && <EventFields event={modal.event} gemini={features.gemini}/>}
          {modal.type === 'register' && <><p>{modal.event.title}</p><p>Register as {user?.name} ({user?.email}).</p></>}
          {(modal.type === 'cancel' || modal.type === 'delete') && <p>Confirm {modal.type === 'delete' ? 'deletion of' : 'cancellation for'} {modal.event.title}.</p>}
          {error && <div className="alert" role="alert">{error}</div>}
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : modal.type === 'create' ? 'Publish event' : modal.type === 'register' ? 'Confirm registration' : 'Confirm'}</button>
        </form>}
      </section>
    </div>}
    {authMode && <div className="overlay">
      <section className="dialog auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="close" aria-label="Close" onClick={() => { setAuthMode(null); setError(''); }}><X size={20}/></button>
        <div className="auth-mark"><GraduationCap size={23}/></div>
        <h2 id="auth-title">{{ login: 'Log in', signup: 'Create account', forgot: 'Forgot password', reset: 'Reset password', resend: 'Resend verification' }[authMode]}</h2>
        <p className="auth-intro">{{ login: 'Welcome back to CampusConnect.', signup: 'Join your campus community to discover and manage events.', forgot: 'Enter your account email to request a reset link.', reset: 'Choose a new password for your account.', resend: 'Request a fresh verification link for your account.' }[authMode]}</p>
        <form onSubmit={signIn}>
          {authMode === 'signup' && <label>Full name<input name="name" required maxLength={80} autoFocus/></label>}
          {authMode !== 'reset' && <label>Email<input name="email" type="email" required maxLength={254} autoComplete="email"/></label>}
          {['login', 'signup', 'reset'].includes(authMode) && <label>Password<input name="password" type="password" required minLength={8} maxLength={128} autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}/></label>}
          {authMode === 'signup' && <label>Account type<select name="role" defaultValue="student"><option value="student">Student</option><option value="organizer">Organizer</option></select></label>}
          {error && <div className="alert" role="alert">{error}</div>}
          <button className="primary" disabled={busy}>{busy ? 'Please wait…' : { login: 'Log in', signup: 'Sign up', forgot: 'Send reset link', reset: 'Set password', resend: 'Send verification link' }[authMode]}</button>
          {authMode === 'login' && <>
            <div className="auth-links"><button type="button" onClick={() => { setError(''); setAuthMode('forgot'); }}>Forgot password?</button>
            <button type="button" onClick={() => { setError(''); setAuthMode('resend'); }}>Resend verification</button></div>
          </>}
          <button type="button" className="auth-switch" onClick={() => { setError(''); setAuthMode(authMode === 'login' ? 'signup' : 'login'); }}>{authMode === 'login' ? 'New here? Create an account' : 'Back to log in'}</button>
        </form>
      </section>
    </div>}
  </div>;
}
function EventFields({ event, gemini }) {
  const [description, setDescription] = useState(event?.description || '');
  const [aiMessage, setAiMessage] = useState('');
  const [generating, setGenerating] = useState(false);
  async function suggest(e) {
    const form = e.currentTarget.form;
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    if (!title) { setAiMessage('Enter an event title first.'); return; }
    setGenerating(true); setAiMessage('');
    try {
      const result = await api('/ai/description', {
        method: 'POST', body: json({ title, category: data.get('category'), venue: data.get('venue') || '' }),
      });
      setDescription(result.description);
      setAiMessage('Draft generated. Review and edit before publishing.');
    } catch (err) { setAiMessage(err.message); }
    finally { setGenerating(false); }
  }
  const date = event ? new Date(new Date(event.date).getTime() - new Date(event.date).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
  return <>
    <label>Title<input autoFocus name="title" required maxLength={100} defaultValue={event?.title}/></label>
    <label>Description<textarea name="description" required maxLength={1000} value={description} onChange={e => setDescription(e.target.value)}/></label>
    {gemini && <button className="secondary" type="button" disabled={generating} onClick={suggest}>{generating ? 'Generating…' : 'Draft with Gemini'}</button>}
    {aiMessage && <small role="status">{aiMessage}</small>}
    <label>Category<select name="category" defaultValue={event?.category || categories[0]}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
    <label>Date and time<input name="date" type="datetime-local" required defaultValue={date}/></label>
    <label>Venue<input name="venue" required maxLength={100} defaultValue={event?.venue}/></label>
    <label>Organizer<input name="organizer" required maxLength={80} defaultValue={event?.organizer}/></label>
    <label>Capacity<input name="capacity" type="number" min="1" max="10000" required defaultValue={event?.capacity || 30}/></label>
  </>;
}
createRoot(document.getElementById('root')).render(<App/>);
