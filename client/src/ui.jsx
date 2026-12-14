import { useEffect, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid, PieChart, Pie, Cell } from 'recharts';

export const NAVY = '#0b1f3a', GOLD = '#c9a227', PALETTE = [NAVY, GOLD, '#3b5b8c', '#e6c65a', '#7d93b8', '#8a6d12'];
export const money = n => 'Rs ' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
export const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

let push = () => {};
export const toast = (m, e) => push({ m, e, id: Math.random() });
export function ToastHost() {
  const [t, setT] = useState([]);
  useEffect(() => { push = x => { setT(a => [...a, x]); setTimeout(() => setT(a => a.filter(y => y !== x)), 3200); }; }, []);
  return t.map(x => <div key={x.id} className={'toast' + (x.e ? ' e' : '')}>{x.m}</div>);
}
export const Stat = ({ label, value, gold }) => <div className={'card stat' + (gold ? ' p' : '')}><small>{label}</small><b>{money(value)}</b></div>;

export function DailyChart({ daily }) {
  if (!daily.length) return <div className="empty">No data to chart yet.</div>;
  const data = daily.map(d => ({ day: d.date.slice(8), Sales: d.sales, Profit: d.profit }));
  return <div className="chartbox"><ResponsiveContainer><BarChart data={data}>
    <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" /><YAxis /><Tooltip formatter={v => money(v)} /><Legend />
    <Bar dataKey="Sales" fill={NAVY} radius={[4, 4, 0, 0]} /><Bar dataKey="Profit" fill={GOLD} radius={[4, 4, 0, 0]} />
  </BarChart></ResponsiveContainer></div>;
}
export function WorkerPie({ byWorker }) {
  if (!byWorker.length) return <div className="empty">No data yet.</div>;
  const data = byWorker.map(w => ({ name: w.name, value: Math.max(0, w.profit) }));
  return <div className="chartbox"><ResponsiveContainer><PieChart>
    <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95}>{data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}</Pie>
    <Tooltip formatter={v => money(v)} /><Legend />
  </PieChart></ResponsiveContainer></div>;
}
