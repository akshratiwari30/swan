import { createContext, useContext, useEffect, useState } from 'react';
import { Routes, Route, NavLink, Link, Navigate, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import { GoogleLogin } from '@react-oauth/google';
import { api, getToken } from './api.js';

const Auth = createContext();
const useAuth = () => useContext(Auth);
const COLORS = { critical: '#d93a2b', poor: '#ee8a1c', moderate: '#2f6fe0', good: '#1ea76a' };
const LABEL = { critical: 'Critical, severe pollution', poor: 'Poor, treatment required', moderate: 'Moderate, maintenance needed', good: 'Good, relatively clean' };
const badge = (p) => (p >= 2000 ? ['City Protector', '🏆'] : p >= 500 ? ['Eco Warrior', '🌊'] : p >= 10 ? ['Lake Guardian', '🥉'] : ['Newcomer', '💧']);

function useLoad(fn, deps = []) {
  const [d, setD] = useState(null); const [e, setE] = useState('');
  useEffect(() => { fn().then(setD).catch((x) => setE(x.message)); }, deps); // eslint-disable-line
  return [d, e, setD];
}

export default function App() {
  const [user, setUser] = useState(null); const [ready, setReady] = useState(false);
  useEffect(() => { (getToken() ? api('/auth/me').then((r) => setUser(r.user)).catch(() => localStorage.removeItem('swan_token')) : Promise.resolve()).finally(() => setReady(true)); }, []);
  const login = (r) => { localStorage.setItem('swan_token', r.token); setUser(r.user); };
  const logout = () => { localStorage.removeItem('swan_token'); setUser(null); };
  if (!ready) return <p className="wrap">Loading…</p>;
  return (
    <Auth.Provider value={{ user, login, logout }}>
      <header className="nav">
        <Link to="/" className="brand">S.W.A.N.</Link>
        <NavLink className="l" to="/map">Lake map</NavLink>
        <NavLink className="l" to="/report">Report an issue</NavLink>
        <NavLink className="l" to="/reports">Reports</NavLink>
        <NavLink className="l" to="/leaderboard">Leaderboard</NavLink>
        {user?.role === 'admin' && <NavLink className="l" to="/admin">Admin</NavLink>}
        {user ? <><span className="muted">{user.name} · {user.points} pts</span><button className="btn alt" onClick={logout}>Sign out</button></> : <Link className="btn" to="/login">Sign in</Link>}
      </header>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/report" element={user ? <ReportForm /> : <Navigate to="/login" />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={user?.role === 'admin' ? <Admin /> : <Navigate to="/login" />} />
        <Route path="*" element={<p className="wrap">Page not found.</p>} />
      </Routes>
    </Auth.Provider>);
}

function Home() {
  const [a] = useLoad(() => api('/analytics'));
  const total = a?.byStatus.reduce((s, x) => s + x.n, 0) ?? '–';
  const resolved = a?.byStatus.find((x) => x._id === 'resolved')?.n ?? 0;
  return (<>
    <section className="hero"><div className="in">
      <h1>Bhopal's lakes are talking.<br />Report what you see.</h1>
      <p>Photograph pollution, encroachment or neglect at any lake. Authorities see it ranked by urgency, and you see when it's fixed.</p>
      <p><Link className="btn amber" to="/report">Report an issue</Link> &nbsp; <Link className="btn alt" to="/map">See lake health</Link></p>
      <div className="stats"><div><b>{total}</b>reports filed</div><div><b>{resolved}</b>resolved</div><div><b>{a?.lakeHealth.reduce((s, x) => s + x.n, 0) ?? '–'}</b>lakes monitored</div></div>
    </div>
    <svg viewBox="0 0 1200 60" preserveAspectRatio="none"><path d="M0 30 Q150 0 300 30 T600 30 T900 30 T1200 30 V60 H0Z" fill="#eef5f3" /></svg></section>
    <div className="wrap grid">
      <div className="card"><h3>1. Pick the lake</h3>Choose from Bhopal's monitored water bodies.</div>
      <div className="card"><h3>2. Describe + photo</h3>Pollution, encroachment or maintenance, with a picture as evidence.</div>
      <div className="card"><h3>3. Authorities act</h3>Admins triage, update status and leave a note you can read.</div>
    </div></>);
}

function MapPage() {
  const [lakes, err] = useLoad(() => api('/lakes'));
  return (<div className="wrap"><h2>Lake health map</h2>{err && <p className="err">{err}</p>}
    <MapContainer center={[23.2400, 77.3800]} zoom={11} className="map" scrollWheelZoom={false}>
      <TileLayer attribution="© OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {lakes?.map((l) => (<CircleMarker key={l._id} center={[l.lat, l.lng]} radius={13} pathOptions={{ color: '#fff', weight: 2, fillColor: COLORS[l.status], fillOpacity: .95 }}>
        <Popup><b>{l.name}</b><br />{LABEL[l.status]}<br />{l.openReports} open reports<br /><Link to={`/reports?lake=${l._id}`}>View reports</Link></Popup></CircleMarker>))}
    </MapContainer>
    <div className="card" style={{ marginTop: '1rem' }}>{Object.entries(LABEL).map(([k, v]) => <div key={k}><span className={`dot ${k}`} />{v}</div>)}</div></div>);
}

function ReportForm() {
  const [lakes] = useLoad(() => api('/lakes'));
  const [f, setF] = useState({ lake: '', type: 'pollution', description: '' }); const [file, setFile] = useState(null);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const fd = new FormData(); Object.entries(f).forEach(([k, v]) => fd.append(k, v)); if (file) fd.append('photo', file);
      await api('/reports', { method: 'POST', form: fd }); setMsg('Report submitted. You earned points!'); setTimeout(() => nav('/reports?mine=1'), 1200);
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (<div className="wrap" style={{ maxWidth: 600 }}><h2>Report an issue</h2>
    <form className="card" onSubmit={submit}>
      <label htmlFor="lake">Lake</label>
      <select id="lake" required value={f.lake} onChange={(e) => setF({ ...f, lake: e.target.value })}><option value="">Select a lake…</option>{lakes?.map((l) => <option key={l._id} value={l._id}>{l.name}</option>)}</select>
      <label>Issue type</label>
      <div className="chips">{['pollution', 'encroachment', 'maintenance'].map((t) => <button type="button" key={t} className={`chip ${f.type === t ? 'on' : ''}`} onClick={() => setF({ ...f, type: t })}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
      <label htmlFor="d">What did you see?</label>
      <textarea id="d" rows="4" required maxLength="1000" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Where exactly, what is happening, since when…" />
      <label htmlFor="p">Photo (optional, max 5 MB)</label>
      <input id="p" type="file" accept="image/*" capture="environment" onChange={(e) => setFile(e.target.files[0])} />
      {err && <p className="err">{err}</p>}{msg && <p className="ok">{msg}</p>}
      <p><button className="btn" disabled={busy}>{busy ? 'Submitting…' : 'Submit report'}</button></p>
    </form></div>);
}

function Reports() {
  const { user } = useAuth(); const q = new URLSearchParams(window.location.search);
  const [type, setType] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ page, ...(type && { type }), ...(status && { status }), ...(q.get('lake') && { lake: q.get('lake') }), ...(q.get('mine') && user && { mine: 1 }) });
  const [d, err] = useLoad(() => api('/reports?' + qs), [type, status, page]);
  return (<div className="wrap"><h2>{q.get('mine') ? 'My reports' : 'Citizen reports'}</h2>
    <div className="chips" style={{ marginBottom: '1rem' }}>
      <select style={{ width: 'auto' }} value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}><option value="">All types</option><option value="pollution">Pollution</option><option value="encroachment">Encroachment</option><option value="maintenance">Maintenance</option></select>
      <select style={{ width: 'auto' }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></div>
    {err && <p className="err">{err}</p>}{d && !d.items.length && <p>No reports match yet. <Link to="/report">File the first one.</Link></p>}
    {d?.items.map((r) => (<div className="card" key={r._id} style={{ display: 'flex', gap: '1rem' }}>
      {r.photoUrl && <img className="thumb" src={r.photoUrl} alt="Report evidence" />}
      <div><b>{r.lake?.name}</b> <span className="pill">{r.type}</span> <span className="pill">{r.status.replace('_', ' ')}</span>
        <div>{r.description}</div>{r.adminNote && <div className="ok">Authority note: {r.adminNote}</div>}
        <small className="muted">by {r.user?.name} · {new Date(r.createdAt).toLocaleDateString()}</small></div></div>))}
    {d?.pages > 1 && <p><button className="btn alt" disabled={page < 2} onClick={() => setPage(page - 1)}>Previous</button> Page {page}/{d.pages} <button className="btn alt" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next</button></p>}</div>);
}

function Leaderboard() {
  const [d, err] = useLoad(() => api('/leaderboard'));
  return (<div className="wrap" style={{ maxWidth: 600 }}><h2>Top contributors</h2>{err && <p className="err">{err}</p>}
    {d?.map((u, i) => { const [b, ic] = badge(u.points); return (<div className="card lb" key={u._id}><span className="rank">{i + 1}</span><b style={{ flex: 1 }}>{u.name}<br /><small className="muted">{ic} {b}</small></b><b>{u.points}</b></div>); })}
    <div className="card"><b>How points work:</b> 10 per report, +5 with a photo, +20 when your report is resolved. 10+ Lake Guardian · 500+ Eco Warrior · 2000+ City Protector.</div></div>);
}

function Login() {
  const { login } = useAuth(); const nav = useNavigate();
  const [mode, setMode] = useState('login'); const [f, setF] = useState({ name: '', email: '', password: '' }); const [err, setErr] = useState('');
  const done = (r) => { login(r); nav(r.user.role === 'admin' ? '/admin' : '/report'); };
  const go = async (e) => { e.preventDefault(); setErr(''); try { done(await api(`/auth/${mode === 'login' ? 'login' : 'register'}`, { method: 'POST', body: f })); } catch (x) { setErr(x.message); } };
  return (<div className="wrap" style={{ maxWidth: 420 }}><h2>{mode === 'login' ? 'Sign in' : 'Create account'}</h2>
    <form className="card" onSubmit={go}>
      {mode === 'register' && <><label htmlFor="n">Name</label><input id="n" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></>}
      <label htmlFor="e">Email</label><input id="e" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <label htmlFor="pw">Password (8+ characters)</label><input id="pw" type="password" minLength="8" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      {err && <p className="err">{err}</p>}<p><button className="btn">{mode === 'login' ? 'Sign in' : 'Create account'}</button></p>
      <GoogleLogin onSuccess={async (c) => { try { done(await api('/auth/google', { method: 'POST', body: { credential: c.credential } })); } catch (x) { setErr(x.message); } }} onError={() => setErr('Google sign-in failed')} />
      <p><button type="button" className="chip" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'New here? Create an account' : 'Have an account? Sign in'}</button></p>
    </form></div>);
}

function Admin() {
  const [an, , ] = useLoad(() => api('/analytics'));
  const [lakes, , setLakes] = useLoad(() => api('/lakes'));
  const [reps, , setReps] = useLoad(() => api('/reports?status=open'));
  const [tick, setTick] = useState(0);
  const upd = async (id, body) => { await api('/reports/' + id, { method: 'PATCH', body }); setReps(await api('/reports?status=open')); setLakes(await api('/lakes')); setTick(tick + 1); };
  const setLake = async (id, status) => { await api('/lakes/' + id, { method: 'PATCH', body: { status: status || null } }); setLakes(await api('/lakes')); };
  const max = Math.max(1, ...(an?.topPolluted.map((x) => x.n) || [1]));
  return (<div className="wrap"><h2>Authority dashboard</h2>
    <div className="grid">
      <div className="card"><h3>Most affected lakes</h3>{an?.topPolluted.map((x) => <div className="row" key={x._id}><span>{x.name}</span><div className="bar" style={{ width: `${(x.n / max) * 100}%` }} /><b>{x.n}</b></div>)}</div>
      <div className="card"><h3>By issue type</h3>{an?.byType.map((x) => <div key={x._id}>{x._id}: <b>{x.n}</b></div>)}<h3 style={{ marginTop: '1rem' }}>By status</h3>{an?.byStatus.map((x) => <div key={x._id}>{x._id.replace('_', ' ')}: <b>{x.n}</b></div>)}</div>
    </div>
    <div className="card"><h3>Lake status (set manually or leave on automatic)</h3>
      {lakes?.map((l) => <div className="row" style={{ gridTemplateColumns: '1fr 160px' }} key={l._id}><span><span className={`dot ${l.status}`} />{l.name} <small className="muted">{l.openReports} open{l.statusLocked ? ' · manual' : ''}</small></span>
        <select value={l.statusLocked ? l.status : ''} onChange={(e) => setLake(l._id, e.target.value)}><option value="">Automatic</option>{Object.keys(LABEL).map((s) => <option key={s} value={s}>{s}</option>)}</select></div>)}</div>
    <div className="card scroll"><h3>Open reports</h3><table><thead><tr><th>Lake</th><th>Issue</th><th>Photo</th><th>Action</th></tr></thead><tbody>
      {reps?.items.map((r) => <tr key={r._id}><td>{r.lake?.name}<br /><small className="muted">{r.user?.name}</small></td><td><span className="pill">{r.type}</span><br />{r.description}</td>
        <td>{r.photoUrl && <a href={r.photoUrl} target="_blank" rel="noreferrer"><img className="thumb" src={r.photoUrl} alt="Evidence" /></a>}</td>
        <td><select defaultValue={r.status} onChange={(e) => upd(r._id, { status: e.target.value })}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select>
          <input placeholder="Note to citizen, press Enter" onKeyDown={(e) => e.key === 'Enter' && upd(r._id, { adminNote: e.target.value })} /></td></tr>)}
    </tbody></table>{reps && !reps.items.length && <p>No open reports. Nice.</p>}</div></div>);
}
