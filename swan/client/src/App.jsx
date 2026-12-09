import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { Routes, Route, NavLink, Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import { GoogleLogin } from '@react-oauth/google';
import { api, getToken } from './api.js';

const Auth = createContext(); const useAuth = () => useContext(Auth);
const COLORS = { critical: '#e2483a', poor: '#f08a1d', moderate: '#3b78e7', good: '#1fb173' };
const LABEL = { critical: 'Critical, severe pollution', poor: 'Poor, treatment required', moderate: 'Moderate, maintenance needed', good: 'Good, relatively clean' };
const badge = (p) => (p >= 2000 ? ['City Protector', '🏆'] : p >= 500 ? ['Eco Warrior', '🌊'] : p >= 10 ? ['Lake Guardian', '🥉'] : ['Newcomer', '💧']);
const SAMPLE = [{ _id: 's1', name: 'Priya Sharma', points: 2450, sample: 1 }, { _id: 's2', name: 'Arjun Kumar', points: 2180, sample: 1 }, { _id: 's3', name: 'Ananya Patel', points: 1920, sample: 1 }, { _id: 's4', name: 'Rohan Verma', points: 1410, sample: 1 }, { _id: 's5', name: 'Meera Joshi', points: 980, sample: 1 }];

function useLoad(fn, deps = []) {
  const [d, setD] = useState(null); const [e, setE] = useState('');
  useEffect(() => { fn().then(setD).catch((x) => setE(x.message)); }, deps); // eslint-disable-line
  return [d, e, setD];
}
function Reveal({ children, d = 0, className = '' }) {
  const ref = useRef(); const [on, setOn] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); o.disconnect(); } }, { threshold: .12 }); ref.current && o.observe(ref.current); return () => o.disconnect(); }, []);
  return <div ref={ref} className={`rv ${on ? 'in' : ''} ${className}`} style={{ transitionDelay: d + 'ms' }}>{children}</div>;
}
function Count({ to, suffix = '' }) {
  const ref = useRef(); const [v, setV] = useState(0);
  useEffect(() => {
    let raf; const o = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; o.disconnect(); const t0 = performance.now();
      const f = (t) => { const p = Math.min(1, (t - t0) / 1500); setV(Math.round(to * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
    }); ref.current && o.observe(ref.current); return () => { o.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={ref}>{v.toLocaleString()}{suffix}</span>;
}
const BASE = { critical: { ph: 5.9, d: 2.1, n: 48 }, poor: { ph: 6.5, d: 3.8, n: 30 }, moderate: { ph: 7.1, d: 5.4, n: 16 }, good: { ph: 7.6, d: 7.2, n: 6 } };
function Sensors({ status = 'good' }) { // demo sensor feed, simulated in the browser
  const b = BASE[status] || BASE.good;
  const seed = () => Array.from({ length: 24 }, (_, i) => b.d + Math.sin(i / 3) * .4 + (Math.random() - .5) * .4);
  const [s, setS] = useState({ h: seed(), ph: b.ph, n: b.n });
  useEffect(() => { setS({ h: seed(), ph: b.ph, n: b.n }); const id = setInterval(() => setS((p) => ({ h: [...p.h.slice(1), Math.max(.5, b.d + (Math.random() - .5) * .9)], ph: +(b.ph + (Math.random() - .5) * .2).toFixed(2), n: Math.round(b.n + (Math.random() - .5) * 6) })), 2200); return () => clearInterval(id); }, [status]); // eslint-disable-line
  const max = Math.max(...s.h), min = Math.min(...s.h);
  const pts = s.h.map((v, i) => `${(i / 23) * 300},${46 - ((v - min) / (max - min || 1)) * 40}`).join(' ');
  return (<div><div className="tiles"><div className="tile"><small>pH</small><b>{s.ph}</b></div><div className="tile"><small>Oxygen mg/L</small><b>{s.h[23].toFixed(1)}</b></div><div className="tile"><small>Turbidity NTU</small><b>{s.n}</b></div></div>
    <svg viewBox="0 0 300 50" width="100%" height="50" aria-label="Dissolved oxygen trend"><polyline points={pts} fill="none" stroke={COLORS[status]} strokeWidth="3" strokeLinejoin="round" /></svg>
    <div className="tag">Demo sensor feed, simulated for illustration</div></div>);
}

export default function App() {
  const [user, setUser] = useState(null); const [ready, setReady] = useState(false); const [open, setOpen] = useState(false); const loc = useLocation();
  useEffect(() => { (getToken() ? api('/auth/me').then((r) => setUser(r.user)).catch(() => localStorage.removeItem('swan_token')) : Promise.resolve()).finally(() => setReady(true)); }, []);
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  const login = (r) => { localStorage.setItem('swan_token', r.token); setUser(r.user); };
  const logout = () => { localStorage.removeItem('swan_token'); setUser(null); };
  if (!ready) return <p className="wrap">Loading…</p>;
  return (
    <Auth.Provider value={{ user, login, logout }}>
      <header className="nav">
        <Link to="/" className="brand"><i />S.W.A.N.</Link>
        <button className="burger" aria-label="Menu" onClick={() => setOpen(!open)}>☰</button>
        <nav className={`links ${open ? 'open' : ''}`}>
          <NavLink className="l" to="/map">Lake map</NavLink><NavLink className="l" to="/report">Report</NavLink>
          <NavLink className="l" to="/reports">Reports</NavLink><NavLink className="l" to="/leaderboard">Leaderboard</NavLink>
          {user?.role === 'admin' && <NavLink className="l" to="/admin">Admin</NavLink>}
          {user ? <><span className="muted">{user.name} · {user.points} pts</span><button className="btn ghost" onClick={logout}>Sign out</button></> : <Link className="btn amber" to="/login">Sign in</Link>}
        </nav>
      </header>
      <div className="page" key={loc.pathname}>
        <Routes>
          <Route path="/" element={<Home />} /><Route path="/map" element={<MapPage />} />
          <Route path="/report" element={user ? <ReportForm /> : <Navigate to="/login" />} />
          <Route path="/reports" element={<Reports />} /><Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/login" element={<Login />} />
          <Route path="/admin" element={user?.role === 'admin' ? <Admin /> : <Navigate to="/login" />} />
          <Route path="*" element={<div className="wrap"><h2>Page not found</h2><Link className="btn" to="/">Back home</Link></div>} />
        </Routes>
      </div>
      <footer><h3>S.W.A.N.</h3><p className="muted">Surveillance for Waterway And Nature. A citizen-powered initiative for Bhopal's lakes.</p>
        <p><Link to="/map">Map</Link><Link to="/report">Report</Link><Link to="/leaderboard">Leaderboard</Link></p></footer>
    </Auth.Provider>);
}

const Wave = ({ fill }) => <svg viewBox="0 0 1200 150" preserveAspectRatio="none"><path fill={fill} d="M0 70 Q150 20 300 70 T600 70 T900 70 T1200 70 T1500 70 T1800 70 T2100 70 T2400 70 V150 H0Z" /></svg>;

function Home() {
  const [a] = useLoad(() => api('/analytics')); const [lakes] = useLoad(() => api('/lakes')); const [recent] = useLoad(() => api('/reports?page=1'));
  const total = a?.byStatus.reduce((s, x) => s + x.n, 0) || 0; const resolved = a?.byStatus.find((x) => x._id === 'resolved')?.n || 0;
  const feed = recent?.items.length ? recent.items.slice(0, 8).map((r) => `${r.user?.name} reported ${r.type} at ${r.lake?.name}`) : ['Citizens are watching Bhopal’s lakes', 'Every report counts toward a cleaner Upper Lake', 'Spot it. Snap it. Report it.'];
  return (<>
    <section className="hero">
      {[260, 420, 600].map((s, i) => <span className="ring" key={s} style={{ width: s, height: s, right: `${8 + i * 3}%`, top: `${14 + i * 5}%`, animationDelay: `${i * 2}s` }} />)}
      <div className="swan" aria-hidden>🦢</div>
      <div className="in"><Reveal><h1>Bhopal's lakes<br />are <em>talking.</em><br />Listen in.</h1>
        <p className="lead">Photograph pollution, encroachment or neglect at any lake. Authorities see it ranked by urgency. You see when it gets fixed.</p>
        <div className="cta"><Link className="btn amber" to="/report">Report an issue</Link><Link className="btn ghost" to="/map">Explore the map</Link></div></Reveal></div>
      <div className="waves"><Wave fill="#0e8a94" /><Wave fill="#59d6c9" /><Wave fill="#eaf6f3" /></div>
    </section>
    <div className="ticker"><div>{[...feed, ...feed].map((f, i) => <span key={i}>💧 {f}</span>)}</div></div>
    <section className="sec"><Reveal><h2>The water is counting on us</h2></Reveal>
      <div className="grid">{[[total, '', 'reports filed'], [resolved, '', 'issues resolved'], [lakes?.length || 0, '', 'lakes monitored'], [1000, '+ yrs', 'since Raja Bhoj built the Upper Lake']].map(([n, s, l], i) => <Reveal key={l} d={i * 120}><div className="card hov"><div className="big"><Count to={n} suffix={s} /></div><p className="muted">{l}</p></div></Reveal>)}</div></section>
    <section className="dark"><div className="sec"><Reveal><h2>Report in three taps</h2></Reveal>
      <div className="grid steps">{[['Pick the lake', 'Choose from Bhopal’s monitored water bodies.'], ['Snap and describe', 'Pollution, encroachment or maintenance, with a photo as evidence.'], ['Watch it get fixed', 'Authorities triage, update status and leave notes you can read.']].map(([t, p], i) => <Reveal key={t} d={i * 150} className="step"><h3>{t}</h3><p className="muted">{p}</p></Reveal>)}</div>
      <div className="cta"><Link className="btn amber" to="/report">Start a report</Link></div></div></section>
    <section className="sec"><Reveal><h2>How healthy is each lake right now?</h2><p className="muted">Status comes from open citizen reports. Sensor readings are a demo feed.</p></Reveal>
      <div className="grid">{lakes?.slice(0, 9).map((l, i) => <Reveal key={l._id} d={i * 100}><div className={`card hov lakecard ${l.status}`}><h3>{l.name}</h3><span className="pill"><span className={`dot ${l.status}`} />{l.status}</span> <span className="pill">{l.openReports} open</span> <span className="pill">{l.kind || 'Lake'}</span>{l.about && <p className="muted" style={{ fontSize: '.92rem', margin: '.7rem 0 0' }}>{l.about}</p>}<Sensors status={l.status} /></div></Reveal>)}</div>
      <div className="cta"><Link className="btn" to="/map">Open the live map</Link></div></section>
    <section className="dark"><div className="sec"><Reveal><h2>Why it matters</h2></Reveal><div className="grid">
      {[['🏙️', 'A city built around water', 'Bhopal is called the City of Lakes. Upper Lake supplies drinking water to a large share of residents.'], ['🚯', 'Small leaks, big damage', 'Garbage, sewage inflow and encroachment add up quietly until the lake shows it.'], ['🤝', 'You are the sensor network', 'No department can watch every shoreline. Citizens can.']].map(([e, t, p], i) => <Reveal key={t} d={i * 140}><div className="glass"><div style={{ fontSize: '2.4rem' }}>{e}</div><h3>{t}</h3><p className="muted">{p}</p></div></Reveal>)}</div></div></section>
    <section className="sec" style={{ textAlign: 'center' }}><Reveal><h2>Your one report can help revive a lake</h2><div className="cta" style={{ justifyContent: "center" }}><Link className="btn amber" to="/report">Submit a report</Link><Link className="btn" to="/leaderboard">Play and compete</Link></div></Reveal></section>
  </>);
}

function Fly({ pos }) { const m = useMap(); useEffect(() => { if (pos) m.flyTo(pos, 14, { duration: 1.2 }); }, [pos]); return null; } // eslint-disable-line
function MapPage() {
  const [lakes, err] = useLoad(() => api('/lakes')); const [sel, setSel] = useState(null); const cur = lakes?.find((l) => l._id === sel);
  return (<><div className="pagehead"><div><h1>Lake health map</h1><p className="muted">Tap a lake to zoom in and see its live readings.</p></div></div>
    <div className="wrap">{err && <p className="err">{err}</p>}<div className="mapwrap">
      <MapContainer center={[23.24, 77.38]} zoom={11} className="map" scrollWheelZoom={false}>
        <TileLayer attribution="© OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><Fly pos={cur && [cur.lat, cur.lng]} />
        {lakes?.map((l) => <CircleMarker key={l._id} center={[l.lat, l.lng]} radius={sel === l._id ? 20 : 14} pathOptions={{ color: '#fff', weight: 3, fillColor: COLORS[l.status], fillOpacity: .95 }} eventHandlers={{ click: () => setSel(l._id) }}><Popup><b>{l.name}</b><br />{LABEL[l.status]}</Popup></CircleMarker>)}
      </MapContainer>
      <div>{cur ? <div className={`card lakecard ${cur.status}`}><h3>{cur.name}</h3><p><b>{cur.kind || 'Lake'}</b>{cur.areaKm2 ? ` · about ${cur.areaKm2} km²` : ''}<br />{LABEL[cur.status]} · {cur.openReports} open reports</p>{cur.about && <p className="muted">{cur.about}</p>}<Sensors status={cur.status} /><Link className="btn" to={`/reports?lake=${cur._id}`}>View reports</Link></div> : <div className="card">Select a lake on the map or from the list.</div>}
        {lakes?.map((l) => <div key={l._id} className="card hov" style={{ cursor: 'pointer', padding: '.8rem 1rem', marginTop: '.6rem' }} onClick={() => setSel(l._id)}><span className={`dot ${l.status}`} />{l.name}</div>)}</div></div></div></>);
}

function ReportForm() {
  const [lakes, lakesErr] = useLoad(() => api('/lakes')); const [f, setF] = useState({ lake: '', type: 'pollution', description: '' }); const [file, setFile] = useState(null);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const nav = useNavigate();
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const fd = new FormData(); Object.entries(f).forEach(([k, v]) => fd.append(k, v)); if (file) fd.append('photo', file); await api('/reports', { method: 'POST', form: fd }); setMsg(`Report submitted. You earned ${file ? 15 : 10} points.`); setTimeout(() => nav('/reports?mine=1'), 1400); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (<><div className="pagehead"><div><h1>Report an issue</h1><p className="muted">Earn 10 points, plus 5 for a photo, plus 20 when it is resolved.</p></div></div>
    <div className="wrap" style={{ maxWidth: 680 }}><form className="card" onSubmit={submit}>
      <label htmlFor="lake">Which lake?</label>
      <select id="lake" required value={f.lake} onChange={(e) => setF({ ...f, lake: e.target.value })}><option value="">Select a lake…</option>{lakes?.map((l) => <option key={l._id} value={l._id}>{l.name}</option>)}</select>
      {lakesErr && <p className="err">Could not load lakes. The server may be waking up, please refresh in 30 seconds.</p>}{lakes && !lakes.length && <p className="err">No lakes found yet. Please try again in a minute.</p>}
      <label>What kind of issue?</label>
      <div className="chips">{[['pollution', '🛢️ Pollution'], ['encroachment', '🏗️ Encroachment'], ['maintenance', '🧹 Maintenance']].map(([t, n]) => <button type="button" key={t} className={`chip ${f.type === t ? 'on' : ''}`} onClick={() => setF({ ...f, type: t })}>{n}</button>)}</div>
      <label htmlFor="d">What did you see? <small className="muted">({f.description.length}/1000)</small></label>
      <textarea id="d" rows="4" required maxLength="1000" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Where exactly, what is happening, since when…" />
      <label htmlFor="p">Photo (optional, max 5 MB)</label>
      <input id="p" type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0])} />
      {file && <img className="preview" src={URL.createObjectURL(file)} alt="Selected evidence" />}
      {err && <p className="err">{err}</p>}{msg && <p className="ok">{msg}</p>}
      <p style={{ marginTop: '1.2rem' }}><button className="btn amber" disabled={busy}>{busy ? 'Submitting…' : 'Submit report'}</button></p></form></div></>);
}

function Reports() {
  const { user } = useAuth(); const q = new URLSearchParams(window.location.search);
  const [type, setType] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ page, ...(type && { type }), ...(status && { status }), ...(q.get('lake') && { lake: q.get('lake') }), ...(q.get('mine') && user && { mine: 1 }) });
  const [d, err] = useLoad(() => api('/reports?' + qs), [type, status, page]);
  return (<><div className="pagehead"><div><h1>{q.get('mine') ? 'My reports' : 'Citizen reports'}</h1><p className="muted">{d ? `${d.total} reports` : 'Loading…'}</p></div></div>
    <div className="wrap"><div className="chips" style={{ marginBottom: '1.2rem' }}>
      <select style={{ width: 'auto' }} value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}><option value="">All types</option><option value="pollution">Pollution</option><option value="encroachment">Encroachment</option><option value="maintenance">Maintenance</option></select>
      <select style={{ width: 'auto' }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></div>
      {err && <p className="err">{err}</p>}{d && !d.items.length && <div className="card">No reports match yet. <Link to="/report">File the first one.</Link></div>}
      {d?.items.map((r, i) => <Reveal key={r._id} d={i * 40}><div className="card hov" style={{ display: 'flex', gap: '1rem', marginBottom: '.8rem' }}>
        {r.photoUrl && <a href={r.photoUrl} target="_blank" rel="noreferrer"><img className="thumb" src={r.photoUrl} alt="Report evidence" /></a>}
        <div><b>{r.lake?.name}</b> <span className="pill">{r.type}</span> <span className="pill">{r.status.replace('_', ' ')}</span><div>{r.description}</div>
          {r.adminNote && <div className="ok">Authority note: {r.adminNote}</div>}<small className="muted">by {r.user?.name} · {new Date(r.createdAt).toLocaleDateString()}</small></div></div></Reveal>)}
      {d?.pages > 1 && <p><button className="btn ghost" disabled={page < 2} onClick={() => setPage(page - 1)}>Previous</button> Page {page}/{d.pages} <button className="btn ghost" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next</button></p>}</div></>);
}

function Game() {
  const [on, setOn] = useState(false); const [t, setT] = useState(30); const [score, setScore] = useState(0); const [items, setItems] = useState([]);
  const [best, setBest] = useState(+localStorage.getItem('swan_best') || 0); const id = useRef(0);
  const start = () => { setScore(0); setT(30); setItems([]); setOn(true); };
  useEffect(() => {
    if (!on) return;
    const tick = setInterval(() => setT((x) => x - 1), 1000);
    const spawn = setInterval(() => { const n = ++id.current; const fish = Math.random() < .22; setItems((p) => [...p.slice(-7), { n, fish, e: fish ? '🐟' : ['🥤', '🛍️', '🧴', '🥫'][n % 4], x: 5 + Math.random() * 85, y: 8 + Math.random() * 75 }]); setTimeout(() => setItems((p) => p.filter((i) => i.n !== n)), 1700); }, 650);
    return () => { clearInterval(tick); clearInterval(spawn); };
  }, [on]);
  useEffect(() => { if (on && t <= 0) { setOn(false); setBest((b) => { const nb = Math.max(b, score); localStorage.setItem('swan_best', nb); return nb; }); } }, [t, on, score]);
  const hit = (i) => { setItems((p) => p.filter((x) => x.n !== i.n)); setScore((s) => Math.max(0, s + (i.fish ? -3 : 1))); };
  return (<div><div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginBottom: '.5rem' }}><span>⏱ {Math.max(t, 0)}s</span><span>Score {score}</span><span>Best {best}</span></div>
    <div className="game">{items.map((i) => <button key={i.n} className="item" aria-label={i.fish ? 'Fish, avoid' : 'Trash, tap to clean'} style={{ left: `${i.x}%`, top: `${i.y}%` }} onClick={() => hit(i)}>{i.e}</button>)}
      {!on && <div className="gover"><h3>{t <= 0 ? `Lake cleaned: ${score} pieces` : 'Lake Cleanup'}</h3><p>Tap the trash before it sinks. Don't tap the fish.</p><div><button className="btn amber" onClick={start}>{t <= 0 ? 'Play again' : 'Start 30s round'}</button></div></div>}</div></div>);
}

function Leaderboard() {
  const [d, err] = useLoad(() => api('/leaderboard')); const rows = d ? (d.length >= 5 ? d : [...d, ...SAMPLE.filter((s) => !d.some((x) => x.name === s.name))].slice(0, Math.max(5, d.length))) : [];
  rows.sort((a, b) => b.points - a.points); const top = [rows[1], rows[0], rows[2]].filter(Boolean);
  return (<><div className="pagehead"><div><h1>Leaderboard</h1><p className="muted">Points come from reports. The game below is just for fun.</p></div></div>
    <div className="wrap">{err && <p className="err">{err}</p>}
      <div className="podium">{top.map((u) => { const r = rows.indexOf(u) + 1; return <div key={u._id} className={`pod p${r}`}><div className="av">{['🥇', '🥈', '🥉'][r - 1]}</div><b>{u.name}</b><div className="big" style={{ fontSize: '1.8rem' }}>{u.points}</div></div>; })}</div>
      {rows.map((u, i) => { const [b, ic] = badge(u.points); return <Reveal key={u._id} d={i * 50}><div className="card lb"><span className="rank">{i + 1}</span><b style={{ flex: 1 }}>{u.name} {u.sample && <span className="pill">sample</span>}<br /><small className="muted">{ic} {b}</small></b><b>{u.points}</b></div></Reveal>; })}
      <div className="grid" style={{ marginTop: '2rem' }}>
        <div className="card"><h2 style={{ fontSize: '1.6rem' }}>Lake Cleanup</h2><Game /></div>
        <div className="card"><h2 style={{ fontSize: '1.6rem' }}>Badges</h2>{[['💧', 'Newcomer', 'Join S.W.A.N.'], ['🥉', 'Lake Guardian', '10+ points'], ['🌊', 'Eco Warrior', '500+ points'], ['🏆', 'City Protector', '2000+ points']].map(([e, n, p]) => <p key={n}><span style={{ fontSize: '1.6rem' }}>{e}</span> <b>{n}</b> <span className="muted">{p}</span></p>)}
          <p className="muted">Points: 10 per report, +5 with a photo, +20 when resolved.</p></div></div></div></>);
}

function Login() {
  const { login } = useAuth(); const nav = useNavigate();
  const [mode, setMode] = useState('login'); const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [show, setShow] = useState(false);
  const reg = mode === 'register';
  const done = (r) => { login(r); nav(r.user.role === 'admin' ? '/admin' : '/report'); };
  const go = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { done(await api(`/auth/${reg ? 'register' : 'login'}`, { method: 'POST', body: f })); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (<div className="auth">
    <aside className="auth-art"><div className="ring" style={{ width: 300, height: 300, right: '-60px', top: '8%' }} /><div className="ring" style={{ width: 460, height: 460, right: '-140px', top: '-4%', animationDelay: '2.5s' }} />
      <div style={{ position: 'relative', zIndex: 2 }}><div className="eyebrow">🦢 S.W.A.N.</div><h1>Every ripple<br />starts with <em>you.</em></h1>
        <ul className="perks"><li>📍 Report lake problems in under a minute</li><li>📸 Add a photo as proof</li><li>🏆 Earn points and badges</li></ul></div>
      <div className="waves"><Wave fill="#0e8a94" /><Wave fill="#59d6c9" /><Wave fill="#eaf6f3" /></div></aside>
    <main className="auth-form"><form className="auth-card" onSubmit={go}>
      <div className="seg" role="tablist"><button type="button" className={!reg ? 'on' : ''} onClick={() => { setMode('login'); setErr(''); }}>Sign in</button><button type="button" className={reg ? 'on' : ''} onClick={() => { setMode('register'); setErr(''); }}>Create account</button></div>
      <h2 className="auth-title">{reg ? 'Join the lake watch' : 'Welcome back'}</h2>
      <p className="muted" style={{ marginBottom: '1.4rem' }}>{reg ? 'Free, takes 20 seconds.' : 'Sign in to report issues and earn points.'}</p>
      {reg && <div className="field"><label htmlFor="n">Full name</label><input id="n" autoComplete="name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Your name" /></div>}
      <div className="field"><label htmlFor="e">Email</label><input id="e" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="you@example.com" /></div>
      <div className="field"><label htmlFor="pw">Password</label><div className="pw"><input id="pw" type={show ? 'text' : 'password'} autoComplete={reg ? 'new-password' : 'current-password'} minLength="8" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="At least 8 characters" /><button type="button" onClick={() => setShow(!show)} aria-label="Show or hide password">{show ? 'Hide' : 'Show'}</button></div></div>
      {err && <div className="alert" role="alert">{err}</div>}
      <button className="btn block" disabled={busy}>{busy ? 'Please wait…' : reg ? 'Create account' : 'Sign in'}</button>
      <div className="or">or</div>
      <div className="gbtn"><GoogleLogin width="280" shape="pill" text={reg ? 'signup_with' : 'signin_with'} onSuccess={async (c) => { try { done(await api('/auth/google', { method: 'POST', body: { credential: c.credential } })); } catch (x) { setErr(x.message); } }} onError={() => setErr('Google sign-in failed')} /></div>
    </form></main></div>);
}

function Admin() {
  const [an] = useLoad(() => api('/analytics')); const [lakes, , setLakes] = useLoad(() => api('/lakes')); const [reps, , setReps] = useLoad(() => api('/reports?status=open'));
  const refresh = useCallback(async () => { setReps(await api('/reports?status=open')); setLakes(await api('/lakes')); }, []); // eslint-disable-line
  const upd = async (id, body) => { await api('/reports/' + id, { method: 'PATCH', body }); refresh(); };
  const setLake = async (id, status) => { await api('/lakes/' + id, { method: 'PATCH', body: { status: status || null } }); setLakes(await api('/lakes')); };
  const max = Math.max(1, ...(an?.topPolluted.map((x) => x.n) || [1])); const tmax = Math.max(1, ...(an?.trend.map((x) => x.n) || [1]));
  return (<><div className="pagehead"><div><h1>Authority dashboard</h1></div></div><div className="wrap"><div className="grid">
    <div className="card"><h3>Most affected lakes</h3>{an?.topPolluted.map((x) => <div className="row" key={x._id}><span>{x.name}</span><div className="bar" style={{ width: `${(x.n / max) * 100}%` }} /><b>{x.n}</b></div>)}</div>
    <div className="card"><h3>Reports, last 30 days</h3><svg viewBox="0 0 300 80" width="100%">{an?.trend.map((x, i, a) => <rect key={x._id} x={i * (300 / Math.max(a.length, 1))} width={Math.max(300 / Math.max(a.length, 1) - 3, 3)} y={80 - (x.n / tmax) * 76} height={(x.n / tmax) * 76} rx="2" fill="#0e8a94" />)}</svg>
      {an?.byType.map((x) => <span className="pill" key={x._id} style={{ marginRight: 6 }}>{x._id}: {x.n}</span>)}{an?.byStatus.map((x) => <span className="pill" key={x._id} style={{ marginRight: 6 }}>{x._id.replace('_', ' ')}: {x.n}</span>)}</div></div>
    <div className="card" style={{ marginTop: '1.2rem' }}><h3>Lake status (manual or automatic)</h3>
      {lakes?.map((l) => <div className="row" style={{ gridTemplateColumns: '1fr 160px' }} key={l._id}><span><span className={`dot ${l.status}`} />{l.name} <small className="muted">{l.openReports} open{l.statusLocked ? ' · manual' : ''}</small></span>
        <select value={l.statusLocked ? l.status : ''} onChange={(e) => setLake(l._id, e.target.value)}><option value="">Automatic</option>{Object.keys(LABEL).map((s) => <option key={s} value={s}>{s}</option>)}</select></div>)}</div>
    <div className="card scroll" style={{ marginTop: '1.2rem' }}><h3>Open reports</h3><table><thead><tr><th>Lake</th><th>Issue</th><th>Photo</th><th>Action</th></tr></thead><tbody>
      {reps?.items.map((r) => <tr key={r._id}><td>{r.lake?.name}<br /><small className="muted">{r.user?.name}</small></td><td><span className="pill">{r.type}</span><br />{r.description}</td>
        <td>{r.photoUrl && <a href={r.photoUrl} target="_blank" rel="noreferrer"><img className="thumb" src={r.photoUrl} alt="Evidence" /></a>}</td>
        <td><select defaultValue={r.status} onChange={(e) => upd(r._id, { status: e.target.value })}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select>
          <input style={{ marginTop: 6 }} placeholder="Note to citizen, press Enter" onKeyDown={(e) => e.key === 'Enter' && upd(r._id, { adminNote: e.target.value })} /></td></tr>)}</tbody></table>
      {reps && !reps.items.length && <p>No open reports. Nice.</p>}</div></div></>);
}
