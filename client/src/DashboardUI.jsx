import React, { useEffect, useRef, useState } from 'react';
import { GraduationCap, ChevronDown, LogOut, Menu, CalendarDays, Ticket, LayoutGrid, ArrowRight, Sparkles, Users } from 'lucide-react';
import { CampusScene } from './Landing';
import './dashboard.css';

export function DashboardHeader({ user, collapsed, onToggle, onLogout }) {
  const [menu, setMenu] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!menu) return;
    const outside = e => { if (!ref.current?.contains(e.target)) setMenu(false); };
    const escape = e => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [menu]);
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map(part => part[0].toUpperCase()).join('');
  return <header className="dash-header">
    <div className="dash-header-left"><button className="menu-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={onToggle}><Menu size={20}/></button>
      <div className="brand"><span className="brand-icon"><GraduationCap size={24}/></span>Campus<span>Connect</span></div></div>
    <div className="profile-wrap" ref={ref}>
      <button className="profile-trigger" aria-expanded={menu} aria-label="Account menu" onClick={() => setMenu(!menu)}>
        <span className="profile-avatar">{initials}</span><span className="profile-text"><strong>{user.name}</strong><small>{user.role}</small></span><ChevronDown size={16}/>
      </button>
      {menu && <div className="profile-dropdown"><div><strong>{user.name}</strong><small>{user.email}</small></div>
        <button onClick={() => { setMenu(false); onLogout(); }}><LogOut size={16}/> Log out</button></div>}
    </div>
  </header>;
}

export function DashboardWelcome({ user, events, registrations, owned, onNavigate, onCreate }) {
  const upcoming = events.filter(event => new Date(event.date) > new Date());
  const registered = upcoming.filter(event => registrations[event._id]).length;
  const managed = events.filter(event => owned[event._id]).length;
  const stats = [
    [CalendarDays, 'Upcoming events', upcoming.length, 'purple'],
    [Ticket, 'Your registrations', registered, 'blue'],
    user.role === 'organizer' ? [LayoutGrid, 'Your events', managed, 'orange'] : [Users, 'Event categories', 5, 'orange'],
  ];
  return <div className="dashboard-welcome">
    <section className="welcome-banner">
      <div className="welcome-copy"><div className="welcome-pill"><Sparkles size={14}/> CAMPUS WORKSPACE</div>
        <h1>Welcome back, {user.name.split(' ')[0]}.</h1>
        <p>Explore campus activities and keep your event plans in one place.</p>
        <div className="welcome-actions"><button onClick={() => onNavigate('Calendar')}>Open calendar <ArrowRight size={16}/></button>
          {user.role === 'organizer' && <button className="welcome-outline" onClick={onCreate}>Create event</button>}</div>
      </div>
      <div className="welcome-art" aria-hidden="true"><CampusScene/></div>
    </section>
    <div className="dash-stats">{stats.map(([Icon, label, value, tone]) => <div className="dash-stat" key={label}>
      <span className={'stat-icon ' + tone}><Icon size={20}/></span><div><small>{label}</small><strong>{value}</strong></div>
    </div>)}</div>
  </div>;
}

export function SeatMeter({ count, capacity }) {
  const percent = Math.min(100, Math.max(0, count / capacity * 100));
  return <div className="seat-meter"><div><span>Seats filled</span><strong>{count} / {capacity}</strong></div>
    <div className="seat-track"><span style={{ width: percent + '%' }}/></div></div>;
}
