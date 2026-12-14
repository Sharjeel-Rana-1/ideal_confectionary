import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { money, today, toast, Stat, DailyChart, WorkerPie } from './ui.jsx';

const useWorkers = () => {
  const [w, setW] = useState([]);
  const load = () => api('/api/workers').then(setW).catch(e => toast(e.message, 1));
  useEffect(() => { load(); }, []);
  return [w, load];
};
const WorkerOptions = ({ workers, all }) => <>
  <option value="">{all ? 'All workers' : 'Choose worker'}</option>{workers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</>;

/* ---------- Admin: Reports ---------- */
export function Reports({ f, setF }) {
  const [workers] = useWorkers(), [r, setR] = useState(null);
  useEffect(() => { api(`/api/report?date=${f.date}&month=${f.month}&worker=${f.worker}`).then(setR).catch(e => toast(e.message, 1)); }, [f]);
  const setDate = v => { const d = v || today(); setF({ ...f, date: d, month: d.slice(0, 7) }); };
  return <>
    <div className="top"><h2 className="brand">Reports</h2><div className="filters">
      <input type="date" value={f.date} onChange={e => setDate(e.target.value)} aria-label="Day" />
      <input type="month" value={f.month} onChange={e => setF({ ...f, month: e.target.value || f.month })} aria-label="Month" />
      <select value={f.worker} onChange={e => setF({ ...f, worker: e.target.value })} aria-label="Worker"><WorkerOptions workers={workers} all /></select></div></div>
    {r && <>
      <div className="cards"><Stat label={'Sales on ' + f.date} value={r.day.sales} /><Stat label={'Profit on ' + f.date} value={r.day.profit} gold />
        <Stat label={'Sales in ' + f.month} value={r.monthTotal.sales} /><Stat label={'Profit in ' + f.month} value={r.monthTotal.profit} gold /></div>
      <div className="grid2"><div className="card"><h3>Daily sales and profit, {f.month}</h3><DailyChart daily={r.daily} /></div>
        <div className="card"><h3>Profit by worker</h3><WorkerPie byWorker={r.byWorker} /></div></div>
      <div className="card"><h3>Days in {f.month}</h3>{r.daily.length ? <div className="tw"><table><thead><tr><th>Date</th><th className="n">Sales</th><th className="n">Profit</th></tr></thead><tbody>
        {r.daily.map(d => <tr key={d.date}><td>{d.date}</td><td className="n">{money(d.sales)}</td><td className="n">{money(d.profit)}</td></tr>)}
        <tr><th>Month total</th><th className="n">{money(r.monthTotal.sales)}</th><th className="n">{money(r.monthTotal.profit)}</th></tr></tbody></table></div>
        : <div className="empty">No entries for this month yet.</div>}</div></>}
  </>;
}

/* ---------- Admin: Daily entries ---------- */
export function Entries({ f, setF }) {
  const [workers] = useWorkers(), [recs, setRecs] = useState([]), [tick, setTick] = useState(0);
  const blank = { worker_id: '', date: today(), sales: '', profit: '' }, [form, setForm] = useState(blank);
  useEffect(() => { api(`/api/records?month=${f.month}&worker=${f.worker}`).then(setRecs).catch(e => toast(e.message, 1)); }, [f.month, f.worker, tick]);
  const set = k => e => setForm({ ...form, [k]: e.target.value });
  const save = async e => {
    e.preventDefault();
    try {
      const r = await api('/api/records', 'POST', form);
      toast(r.updated ? 'Existing entry for that day was updated' : 'Entry saved');
      setF({ ...f, month: form.date.slice(0, 7) }); setTick(t => t + 1); setForm({ ...form, sales: '', profit: '' });
    } catch (x) { toast(x.message, 1); }
  };
  const del = async id => {
    if (!confirm('Delete this entry? It will be removed from all totals.')) return;
    try { await api('/api/records/' + id, 'DELETE'); toast('Entry deleted'); setTick(t => t + 1); } catch (x) { toast(x.message, 1); }
  };
  return <>
    <div className="top"><h2 className="brand">Daily entries</h2></div>
    <form className="card form" onSubmit={save}>
      <div><label htmlFor="ew">Worker</label><select id="ew" value={form.worker_id} onChange={set('worker_id')} required><WorkerOptions workers={workers} /></select></div>
      <div><label htmlFor="ed">Date</label><input id="ed" type="date" value={form.date} onChange={set('date')} required /></div>
      <div><label htmlFor="es">Sales (Rs)</label><input id="es" type="number" min="0" step="0.01" value={form.sales} onChange={set('sales')} required /></div>
      <div><label htmlFor="ep">Profit (Rs)</label><input id="ep" type="number" step="0.01" value={form.profit} onChange={set('profit')} required /></div>
      <button className="btn gold">Save entry</button></form>
    <div className="card"><div className="top" style={{ margin: '0 0 8px' }}><h3 style={{ margin: 0 }}>Entries</h3><div className="filters">
      <input type="month" value={f.month} onChange={e => setF({ ...f, month: e.target.value || f.month })} />
      <select value={f.worker} onChange={e => setF({ ...f, worker: e.target.value })}><WorkerOptions workers={workers} all /></select></div></div>
      {recs.length ? <div className="tw"><table><thead><tr><th>Date</th><th>Worker</th><th className="n">Sales</th><th className="n">Profit</th><th></th></tr></thead><tbody>
        {recs.map(r => <tr key={r.id}><td>{r.date}</td><td>{r.worker}</td><td className="n">{money(r.sales)}</td><td className="n">{money(r.profit)}</td>
          <td><div className="acts"><button className="btn ghost sm" onClick={() => { setForm({ worker_id: r.worker_id, date: r.date, sales: r.sales, profit: r.profit }); scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
            <button className="btn danger sm" onClick={() => del(r.id)}>Delete</button></div></td></tr>)}</tbody></table></div>
        : <div className="empty">No entries for this month. Add the first one above.</div>}</div>
  </>;
}

/* ---------- Admin: Workers ---------- */
function WorkerDialog({ w, onClose, onSaved }) {
  const ref = useRef(), [name, setName] = useState(w?.name || ''), [username, setUsername] = useState(w?.username || ''), [password, setPassword] = useState(''), [err, setErr] = useState('');
  useEffect(() => { ref.current.showModal(); }, []);
  const submit = async e => {
    e.preventDefault();
    try {
      const b = { name, username, password };
      w ? await api('/api/workers/' + w.id, 'PUT', b) : await api('/api/workers', 'POST', b);
      toast('Worker saved'); ref.current.close(); onSaved();
    } catch (x) { setErr(x.message); }
  };
  return <dialog ref={ref} onClose={onClose}><form onSubmit={submit}>
    <h2 className="brand">{w ? 'Edit worker' : 'Add worker'}</h2>
    <label htmlFor="wn">Name</label><input id="wn" value={name} onChange={e => setName(e.target.value)} required />
    <label htmlFor="wu">Username</label><input id="wu" value={username} onChange={e => setUsername(e.target.value)} autoComplete="off" required />
    <label htmlFor="wp">{w ? 'New password (leave empty to keep current)' : 'Password'}</label>
    <input id="wp" value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" minLength={6} required={!w} />
    <div className="err">{err}</div>
    <div className="acts"><button type="button" className="btn ghost" onClick={() => ref.current.close()}>Cancel</button><button className="btn gold">Save worker</button></div>
  </form></dialog>;
}
export function Workers() {
  const [workers, load] = useWorkers(), [dlg, setDlg] = useState(null);   // null = closed, {} = add, worker = edit
  const del = async w => {
    if (!confirm(`Delete ${w.name}? Their login and all their sales and profit records will be permanently removed.`)) return;
    try { await api('/api/workers/' + w.id, 'DELETE'); toast('Worker deleted'); load(); } catch (x) { toast(x.message, 1); }
  };
  return <>
    <div className="top"><h2 className="brand">Workers</h2><button className="btn gold" onClick={() => setDlg({})}>Add worker</button></div>
    <div className="card">{workers.length ? <div className="tw"><table><thead><tr><th>Name</th><th>Username</th><th>Added</th><th></th></tr></thead><tbody>
      {workers.map(w => <tr key={w.id}><td>{w.name}</td><td>{w.username}</td><td>{w.created_at.slice(0, 10)}</td>
        <td><div className="acts"><button className="btn ghost sm" onClick={() => setDlg(w)}>Edit</button><button className="btn danger sm" onClick={() => del(w)}>Delete</button></div></td></tr>)}</tbody></table></div>
      : <div className="empty">No workers yet. Add one so they can log in.</div>}</div>
    {dlg && <WorkerDialog key={dlg.id || 'new'} w={dlg.id ? dlg : null} onClose={() => setDlg(null)} onSaved={load} />}
  </>;
}

/* ---------- Admin: own password ---------- */
export function Account() {
  const [cur, setCur] = useState(''), [pw, setPw] = useState('');
  const submit = async e => {
    e.preventDefault();
    try { await api('/api/password', 'POST', { current: cur, password: pw }); toast('Password changed'); setCur(''); setPw(''); } catch (x) { toast(x.message, 1); }
  };
  return <>
    <div className="top"><h2 className="brand">My password</h2></div>
    <form className="card" style={{ maxWidth: 420 }} onSubmit={submit}>
      <label htmlFor="pc">Current password</label><input id="pc" type="password" value={cur} onChange={e => setCur(e.target.value)} required />
      <label htmlFor="pn">New password (8+ characters)</label><input id="pn" type="password" minLength={8} value={pw} onChange={e => setPw(e.target.value)} required />
      <div style={{ marginTop: 16 }}><button className="btn gold">Change password</button></div></form>
  </>;
}

/* ---------- Worker dashboard (read only) ---------- */
export function MyDashboard({ me, f, setF }) {
  const [r, setR] = useState(null);
  useEffect(() => { api('/api/my?month=' + f.month).then(setR).catch(e => toast(e.message, 1)); }, [f.month]);
  return <>
    <div className="top"><h2 className="brand">Hello, {me.name}</h2><div className="filters">
      <input type="month" value={f.month} onChange={e => setF({ ...f, month: e.target.value || f.month })} aria-label="Month" /></div></div>
    {r && <>
      <div className="cards"><Stat label="Today's sales" value={r.day.sales} /><Stat label="Today's profit" value={r.day.profit} gold />
        <Stat label={`Monthly sales (${f.month})`} value={r.monthTotal.sales} /><Stat label={`Monthly profit (${f.month})`} value={r.monthTotal.profit} gold /></div>
      <div className="card" style={{ marginBottom: 20 }}><h3>Daily sales and profit</h3><DailyChart daily={r.daily} /></div>
      <div className="card"><h3>History for {f.month}</h3>{r.history.length ? <div className="tw"><table><thead><tr><th>Date</th><th className="n">Sales</th><th className="n">Profit</th></tr></thead><tbody>
        {r.history.map(h => <tr key={h.date}><td>{h.date}</td><td className="n">{money(h.sales)}</td><td className="n">{money(h.profit)}</td></tr>)}</tbody></table></div>
        : <div className="empty">Nothing recorded for this month yet.</div>}</div></>}
  </>;
}
