import React, { useState } from 'react';
import { ArrowRight, CalendarDays, Code2, Music2, Trophy, BookOpen, HeartHandshake, Compass, Ticket, Sparkles, GraduationCap } from 'lucide-react';
import './landing.css';

const interests = [
  [Code2, 'Technology', 'Build and learn', 'violet'],
  [Music2, 'Cultural', 'Celebrate creativity', 'peach'],
  [Trophy, 'Sports', 'Find your team', 'mint'],
  [BookOpen, 'Academic', 'Explore ideas', 'blue'],
  [HeartHandshake, 'Community', 'Connect and help', 'rose'],
];

export function CampusScene() {
  return <svg className="landing-scene" viewBox="0 0 620 440" role="img" aria-label="Illustration of a university campus building">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stopColor="#c9bcff"/><stop offset="1" stopColor="#eee7ff"/></linearGradient>
      <linearGradient id="stone" x2=".85" y2="1"><stop stopColor="#fff8e8"/><stop offset="1" stopColor="#e4cdbd"/></linearGradient>
      <linearGradient id="roof" x2="1" y2="1"><stop stopColor="#8169d2"/><stop offset="1" stopColor="#49349c"/></linearGradient>
      <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#7763bf" opacity=".22"/></pattern>
      <pattern id="windows" width="28" height="38" patternUnits="userSpaceOnUse"><rect x="6" y="5" width="16" height="26" rx="2" fill="#6856a6"/><path d="M14 6v24M7 18h14" stroke="#c3b4eb" strokeWidth="1.5"/><path d="m8 11 10-5" stroke="#b6a7e4" opacity=".7"/></pattern>
    </defs>
    <rect width="620" height="440" rx="24" fill="url(#sky)"/>
    <rect width="620" height="440" rx="24" fill="url(#dots)"/>
    <circle cx="476" cy="101" r="51" fill="#ffd596"/>
    <circle cx="476" cy="101" r="63" fill="none" stroke="#fff0d2" strokeWidth="1.5" opacity=".8"/>
    <g fill="#f8f2ff" opacity=".88"><path d="M44 112q4-15 20-15 10-24 34-11 15-3 23 15 17 0 22 11Z"/><path d="M350 59q4-12 17-12 12-17 28-3 16-3 24 15Z"/><path d="M507 162q4-12 16-12 10-15 25-5 12-2 18 17Z"/></g>
    <path d="M0 304q72-62 150-30 91-46 181-4 111-52 205-5 49-26 84-16v191H0Z" fill="#a799df"/>
    <path d="M0 341q110-40 214-18t212-15q108-34 194-4v136H0Z" fill="#796ac0"/>
    <path d="m0 393 215-77 405 38v86H0Z" fill="#a293db"/>
    <path d="m134 440 147-90 87 7-91 83Z" fill="#e2ccef"/>
    <g stroke="#57439e" strokeWidth="2" strokeLinejoin="round">
      <path d="m136 309 280 25 83-31-280-26Z" fill="#57469d" opacity=".35" stroke="none"/>
      <path d="m139 210 263 23v101l-263-24Z" fill="url(#stone)"/>
      <path d="m402 233 85-32v103l-85 30Z" fill="#c8aeb4"/>
      <g transform="matrix(1 .087 0 1 144 217)"><rect width="251" height="85" fill="url(#windows)" stroke="none"/></g>
      <g transform="matrix(1 -.38 0 1 404 239)"><rect width="80" height="76" fill="url(#windows)" stroke="none"/></g>
      <path d="m129 208 278 25 88-34-278-24Z" fill="url(#roof)"/>
      <path d="m129 208 278 25v8l-278-25Z" fill="#e8cfc3"/>
      <path d="m216 173 115 10v142l-115-11Z" fill="url(#stone)"/>
      <path d="m331 183 38-15v143l-38 14Z" fill="#c5aab1"/>
      <path d="m204 172 130 12 47-18-131-12Z" fill="url(#roof)"/>
      <path d="m209 167 61-44 67 55Z" fill="#fff1dc"/>
      <path d="m270 123 46-15 65 58-44 12Z" fill="url(#roof)"/>
      <path d="m211 168 126 12v7l-126-12Z" fill="#ead5c5"/>
      <circle cx="272" cy="152" r="9" fill="#7964bc"/>
      <path d="m272 145 0 14m-7-8 14 2" stroke="#f9e9d9"/>
      <path d="m231 300 88 8v15l-88-8Z" fill="#aa87a0"/>
      <path d="m223 314 108 10 18-7-108-10Z" fill="#f1d9c6"/>
      <path d="m218 323 117 11 18-8-116-10Z" fill="#dbc1b7"/>
      <path d="m211 333 128 12 20-8-128-12Z" fill="#f3dfcb"/>
      <path d="m257 310 0-39q13-23 27 3v39Z" fill="#63509b"/>
      {[229, 247, 297, 314].map((x, i) => <g key={x}><path d={`M${x} ${183+i*1.6}l10 1v125l-10-1Z`} fill="#fff1dc"/><path d={`M${x-2} ${184+i*1.6}l14 1v5l-14-1Z`} fill="#e8cbbb"/></g>)}
      <path d="M270 123V90l24 6-24 8" fill="#ffcd86"/>
    </g>
    <g fill="#594b9b"><path d="M76 317q-26-21-3-53 27 29 3 53Z"/><path d="M78 311q-22-29 0-61 23 33 0 61Z"/><path d="M532 318q-23-25 0-57 24 29 0 57Z"/><path d="M552 308q-19-23 0-49 19 27 0 49Z"/></g>
    <g stroke="#594b9b" strokeWidth="5"><path d="M78 301v29m454-24v26m20-33v24"/></g>
    <g fill="#f9edff" stroke="#bba7ee" strokeWidth="1"><path d="m39 179 4 7 7 4-7 4-4 7-4-7-7-4 7-4Z"/><path d="m396 86 3 6 6 3-6 3-3 6-3-6-6-3 6-3Z"/></g>
  </svg>;
}

export default function Landing({ onAuth, events = [] }) {
  const [selected, setSelected] = useState('All');
  const upcoming = events.filter(event => new Date(event.date) > new Date() && (selected === 'All' || event.category === selected)).slice(0, 3);
  function explore(category) {
    setSelected(category);
    document.getElementById('event-preview')?.scrollIntoView({ behavior: 'smooth' });
  }
  return <div className="landing">
    <header className="landing-header">
      <a className="landing-brand" href="#home"><span><GraduationCap size={24}/></span>Campus<span className="brand-accent">Connect</span></a>
      <nav className="landing-nav" aria-label="Main navigation"><a href="#interests">Explore</a><a href="#how-it-works">How it works</a></nav>
      <div className="landing-actions"><button className="landing-login" onClick={() => onAuth('login')}>Sign in</button><button className="landing-cta" onClick={() => onAuth('signup')}>Create account <ArrowRight size={16}/></button></div>
    </header>
    <main className="landing-main" id="home">
      <section className="landing-hero">
        <div className="landing-copy">
          <div className="landing-pill"><Sparkles size={15}/> Your campus community</div>
          <h1>Campus life,<br/><span>all in one place.</span></h1>
          <p>Discover events, meet your campus community and make the most of every opportunity.</p>
          <div className="hero-buttons"><button className="landing-cta" onClick={() => onAuth('signup')}>Get started <ArrowRight size={18}/></button><a className="landing-outline" href="#interests">Explore interests</a></div>
          <div className="hero-caption"><span className="caption-line"/> Built for students & organizers</div>
        </div>
        <div className="scene-wrap">
          <CampusScene/>
          <div className="scene-label"><span><CalendarDays size={19}/></span><div><strong>Campus events</strong><small>Discover your community</small></div></div>
        </div>
      </section>
      <section className="interest-section" id="interests">
        <div className="landing-section-heading"><div><div className="landing-kicker">EXPLORE CAMPUS LIFE</div><h2>Find your interests</h2></div><p>From workshops to community meetups.</p></div>
        <div className="interest-grid">{interests.map(([Icon, title, subtitle, color]) => <button className={'interest-card ' + color} key={title} onClick={() => explore(title)}>
          <span className="interest-icon"><Icon size={24}/></span><span><strong>{title}</strong><small>{subtitle}</small></span><ArrowRight className="interest-arrow" size={16}/>
        </button>)}</div>
      </section>
      <section className="preview-section" id="event-preview">
        <div className="landing-section-heading"><div><div className="landing-kicker">CAMPUS CALENDAR</div><h2>{selected === 'All' ? 'Upcoming events' : selected + ' events'}</h2></div>
          {selected !== 'All' && <button className="landing-outline" onClick={() => setSelected('All')}>View all</button>}
        </div>
        {upcoming.length ? <div className="preview-grid">{upcoming.map(event => <article className="preview-card" key={event._id}>
          <span className="preview-category">{event.category}</span><h3>{event.title}</h3>
          <p><CalendarDays size={15}/> {new Date(event.date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
          <p>{event.venue}</p><button className="landing-login" onClick={() => onAuth('signup')}>Join to register <ArrowRight size={15}/></button>
        </article>)}</div> : <p className="preview-empty">No upcoming {selected === 'All' ? '' : selected.toLowerCase() + ' '}events yet. Check back as organizers publish new activities.</p>}
      </section>
      <section className="steps-section" id="how-it-works">
        <div className="landing-kicker">GETTING STARTED</div><h2>How it works</h2>
        <div className="steps-grid">{[[GraduationCap, 'Create an account', 'Choose a student or organizer account.'], [Compass, 'Discover events', 'Browse activities and find what interests you.'], [Ticket, 'Join the community', 'Register for events and manage your plans.']].map(([Icon, title, text], i) => <div className="step-card" key={title}><span><Icon size={22}/></span><div><small>0{i + 1}</small><h3>{title}</h3><p>{text}</p></div></div>)}</div>
      </section>
    </main>
    <footer className="landing-footer">CampusConnect <span>Campus events and community</span></footer>
  </div>;
}
