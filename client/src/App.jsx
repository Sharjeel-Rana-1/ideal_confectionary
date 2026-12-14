import { useEffect, useState } from 'react';
import { api } from './api.js';
import { ToastHost, today } from './ui.jsx';
import { Reports, Entries, Workers, Account, MyDashboard } from './pages.jsx';

function Login({ onLogin }) {
  const [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { onLogin((await api('/api/login', 'POST', { username: u, password: p })).user); }
    catch (x) { setErr(x.message); setBusy(false); }
  };
  return <div className="login">
    <section className="hero"><div className="brand" style={{ color: 'var(--gold2)', fontSize: 20 }}>Since day one, sweetly kept</div>
      <h1 className="brand">Ideal<br /><span>Confectionery</span></h1>
      <p>Daily sales, profit and monthly reports for the shop, in one secure place.</p></section>
    <section className="formside"><form className="box" onSubmit={submit}>
      <h2 className="brand">Welcome back</h2><div style={{ color: 'var(--mute)' }}>Log in with the username your admin gave you.</div>
      <label htmlFor="u">Username</label><input id="u" value={u} onChange={e => setU(e.target.value)} autoComplete="username" required />
      <label htmlFor="p">Password</label><input id="p" type="password" value={p} onChange={e => setP(e.target.value)} autoComplete="current-password" required />
      <div className="err">{err}</div><button className="btn gold" style={{ width: '100%', marginTop: 6 }} disabled={busy}>Log in</button>
    </form></section></div>;
}

export default function App() {
  const [me, setMe] = useState(undefined), [tab, setTab] = useState('reports');
  const [f, setF] = useState({ date: today(), month: today().slice(0, 7), worker: '' });
  useEffect(() => {
    api('/api/me').then(d => setMe(d.user)).catch(() => setMe(null));
    const out = () => setMe(null); window.addEventListener('unauth', out);
    return () => window.removeEventListener('unauth', out);
  }, []);
  if (me === undefined) return null;
  const logout = async () => { await api('/api/logout', 'POST'); setMe(null); };
  let body;
  if (!me) body = <Login onLogin={u => { setMe(u); setTab('reports'); }} />;
  else {
    const admin = me.role === 'admin';
    const nav = admin ? [['reports', 'Reports'], ['entries', 'Daily entries'], ['workers', 'Workers'], ['account', 'My password']] : [['mine', 'My dashboard']];
    const t = admin ? tab : 'mine', props = { f, setF };
    body = <div className="app"><aside className="side"><div className="brand">Ideal Confectionery</div>
      {nav.map(([k, l]) => <button key={k} className={'nav' + (t === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}
      <div className="who">{me.name} ({me.role})<br /><button className="btn ghost sm" style={{ marginTop: 8 }} onClick={logout}>Log out</button></div></aside>
      <main>{t === 'reports' && <Reports {...props} />}{t === 'entries' && <Entries {...props} />}
        {t === 'workers' && <Workers />}{t === 'account' && <Account />}{t === 'mine' && <MyDashboard me={me} {...props} />}</main></div>;
  }
  return <>{body}<ToastHost /></>;
}
