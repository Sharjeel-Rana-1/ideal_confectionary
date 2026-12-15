process.env.TZ = process.env.TZ || 'Asia/Karachi';
const express = require('express'), session = require('express-session'), bcrypt = require('bcryptjs');
const mongoose = require('mongoose'),  MongoStore = require('connect-mongo').default, path = require('path'), crypto = require('crypto');
require("dotenv").config();
const MONGODB_URI = process.env.MONGODB_URI 
const cors = require("cors");
// ---- Models ----
const User = mongoose.model('User', new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  username: { type: String, required: true, trim: true },
  uname: { type: String, required: true, unique: true },          // lowercase username (case-insensitive uniqueness)
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin', 'worker'], required: true },
}, { timestamps: { createdAt: 'createdAt', updatedAt: false } }));

const recSchema = new mongoose.Schema({
  worker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true },                          // YYYY-MM-DD
  sales: { type: Number, required: true, min: 0 },
  profit: { type: Number, required: true },
});
recSchema.index({ worker: 1, date: 1 }, { unique: true });         // one record per worker per day: no double counting
const Record = mongoose.model('Record', recSchema);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));
app.use(cors({
  origin: process.env.CLIENT_URL,
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "X-Requested-With"]
}));
app.use(session({
  name: 'ic.sid', secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false, saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: MONGODB_URI, ttl: 8 * 3600 }),
  cookie: {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 3600e3
}}));
app.use((req, res, next) => {            // security headers + CSRF guard (custom header required for writes)
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
  if (req.method !== 'GET' && req.get('x-requested-with') !== 'fetch') return res.status(403).json({ error: 'Forbidden' });
  next();
});
const DIST = path.join(__dirname, '..', 'client', 'dist');   // built React app
app.use(express.static(DIST));
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s));
const validMonth = s => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const oid = s => /^[a-f\d]{24}$/i.test(String(s)) ? new mongoose.Types.ObjectId(String(s)) : null;
const num = v => (v === '' || v === null || v === undefined || isNaN(Number(v))) ? null : Math.round(Number(v) * 100) / 100;
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const h = fn => (req, res, next) => fn(req, res, next).catch(next);
const auth = (req, res, next) => req.session.uid ? next() : bad(res, 'Please log in', 401);
const admin = (req, res, next) => req.session.role === 'admin' ? next() : bad(res, 'Admin access only', 403);
const monthRange = m => ({ $gte: m + '-01', $lte: m + '-31' });
const wView = u => ({ id: u._id, name: u.name, username: u.username, created_at: u.createdAt.toISOString() });

// ---- Auth ----
const tries = new Map();
app.post('/api/login', h(async (req, res) => {
  const key = req.ip, t = tries.get(key) || { n: 0, at: Date.now() };
  if (Date.now() - t.at > 15 * 60e3) { t.n = 0; t.at = Date.now(); }
  if (t.n >= 8) return bad(res, 'Too many attempts. Try again in 15 minutes.', 429);
  const { username = '', password = '' } = req.body || {};
  const u = await User.findOne({ uname: String(username).trim().toLowerCase() });
  if (!u || !bcrypt.compareSync(String(password), u.passwordHash)) {
    t.n++; tries.set(key, t); return bad(res, 'Incorrect username or password', 401);
  }
  tries.delete(key);
  req.session.regenerate(() => {
    req.session.uid = String(u._id); req.session.role = u.role;
    res.json({ user: { id: u._id, name: u.name, role: u.role } });
  });
}));
app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/me', auth, h(async (req, res) => {
  const u = await User.findById(req.session.uid);
  u ? res.json({ user: { id: u._id, name: u.name, username: u.username, role: u.role } }) : bad(res, 'Please log in', 401);
}));

// ---- Reporting helper ----
const total = async match => {
  const r = await Record.aggregate([{ $match: match }, { $group: { _id: null, sales: { $sum: '$sales' }, profit: { $sum: '$profit' } } }]);
  return r[0] ? { sales: r[0].sales, profit: r[0].profit } : { sales: 0, profit: 0 };
};
async function summary(wid, date, month) {
  const w = wid ? { worker: wid } : {}, mm = { ...w, date: monthRange(month) };
  const daily = await Record.aggregate([{ $match: mm }, { $group: { _id: '$date', sales: { $sum: '$sales' }, profit: { $sum: '$profit' } } }, { $sort: { _id: 1 } }]);
  const byWorker = wid ? [] : await Record.aggregate([{ $match: mm },
    { $group: { _id: '$worker', sales: { $sum: '$sales' }, profit: { $sum: '$profit' } } },
    { $lookup: { from: User.collection.name, localField: '_id', foreignField: '_id', as: 'u' } }, { $unwind: '$u' },
    { $project: { _id: 0, name: '$u.name', sales: 1, profit: 1 } }, { $sort: { sales: -1 } }]);
  return { date, month, day: await total({ ...w, date }), monthTotal: await total(mm),
    daily: daily.map(d => ({ date: d._id, sales: d.sales, profit: d.profit })), byWorker };
}

// ---- Worker: only their own data ----
app.get('/api/my', auth, h(async (req, res) => {
  const date = today(), month = validMonth(req.query.month) ? req.query.month : date.slice(0, 7), uid = oid(req.session.uid);
  const s = await summary(uid, date, month);
  s.history = (await Record.find({ worker: uid, date: monthRange(month) }).sort({ date: -1 }))
    .map(r => ({ date: r.date, sales: r.sales, profit: r.profit }));
  res.json(s);
}));

// ---- Admin: workers ----
const checkWorker = (b, needPw) => {
  const name = String(b.name || '').trim(), username = String(b.username || '').trim(), pw = String(b.password || '');
  if (name.length < 2 || name.length > 60) return 'Name must be 2-60 characters';
  if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username)) return 'Username: 3-30 letters, numbers, . _ -';
  if ((needPw || pw) && pw.length < 6) return 'Password must be at least 6 characters';
};
const dupe = (e, res) => e.code === 11000 ? bad(res, 'That username is already taken') : null;
app.get('/api/workers', auth, admin, h(async (req, res) =>
  res.json((await User.find({ role: 'worker' }).collation({ locale: 'en' }).sort({ name: 1 })).map(wView))));
app.post('/api/workers', auth, admin, h(async (req, res) => {
  const err = checkWorker(req.body, true); if (err) return bad(res, err);
  const username = req.body.username.trim();
  try {
    const u = await User.create({ name: req.body.name.trim(), username, uname: username.toLowerCase(),
      passwordHash: bcrypt.hashSync(req.body.password, 12), role: 'worker' });
    res.json({ id: u._id });
  } catch (e) { dupe(e, res) || Promise.reject(e); }
}));
app.put('/api/workers/:id', auth, admin, h(async (req, res) => {
  const err = checkWorker(req.body, false); if (err) return bad(res, err);
  const id = oid(req.params.id), u = id && await User.findOne({ _id: id, role: 'worker' });
  if (!u) return bad(res, 'Worker not found', 404);
  const username = req.body.username.trim();
  u.name = req.body.name.trim(); u.username = username; u.uname = username.toLowerCase();
  if (req.body.password) u.passwordHash = bcrypt.hashSync(req.body.password, 12);
  try { await u.save(); res.json({ ok: true }); } catch (e) { dupe(e, res) || Promise.reject(e); }
}));
app.delete('/api/workers/:id', auth, admin, h(async (req, res) => {
  const id = oid(req.params.id), u = id && await User.findOneAndDelete({ _id: id, role: 'worker' });
  if (!u) return bad(res, 'Worker not found', 404);
  await Record.deleteMany({ worker: id });          // remove their records too
  res.json({ ok: true });
}));
app.post('/api/password', auth, admin, h(async (req, res) => {
  const { current = '', password = '' } = req.body || {};
  const u = await User.findById(req.session.uid);
  if (!bcrypt.compareSync(String(current), u.passwordHash)) return bad(res, 'Current password is incorrect');
  if (String(password).length < 8) return bad(res, 'New password must be at least 8 characters');
  u.passwordHash = bcrypt.hashSync(password, 12); await u.save();
  res.json({ ok: true });
}));

// ---- Admin: records & reports ----
app.get('/api/report', auth, admin, h(async (req, res) => {
  const date = validDate(req.query.date) ? req.query.date : today();
  const month = validMonth(req.query.month) ? req.query.month : date.slice(0, 7);
  res.json(await summary(oid(req.query.worker), date, month));
}));
app.get('/api/records', auth, admin, h(async (req, res) => {
  const month = validMonth(req.query.month) ? req.query.month : today().slice(0, 7), wid = oid(req.query.worker);
  const rows = await Record.find({ date: monthRange(month), ...(wid ? { worker: wid } : {}) }).populate('worker', 'name').sort({ date: -1 });
  res.json(rows.filter(r => r.worker).map(r => ({ id: r._id, worker_id: r.worker._id, worker: r.worker.name, date: r.date, sales: r.sales, profit: r.profit })));
}));
app.post('/api/records', auth, admin, h(async (req, res) => {   // saving the same worker + date again replaces the entry
  const b = req.body || {}, sales = num(b.sales), profit = num(b.profit), wid = oid(b.worker_id);
  if (!validDate(b.date)) return bad(res, 'Choose a valid date');
  if (sales === null || sales < 0) return bad(res, 'Sales must be 0 or more');
  if (profit === null) return bad(res, 'Enter a valid profit');
  if (!wid || !await User.exists({ _id: wid, role: 'worker' })) return bad(res, 'Choose a worker');
  const old = await Record.findOneAndUpdate({ worker: wid, date: b.date }, { $set: { sales, profit } }, { upsert: true, new: false });
  res.json({ updated: !!old });
}));
app.delete('/api/records/:id', auth, admin, h(async (req, res) => {
  const id = oid(req.params.id), r = id && await Record.findByIdAndDelete(id);
  r ? res.json({ ok: true }) : bad(res, 'Record not found', 404);
}));

app.use('/api', (req, res) => bad(res, 'Not found', 404));
app.get('/{*splat}', (req, res) => {
  const i = path.join(DIST, 'index.html');

  require('fs').existsSync(i)
      ? res.sendFile(i)
      : res.status(404).send('Frontend not built. Run "npm run build" (or use "npm run dev").');
});
app.use((err, req, res, next) => { console.error(err); bad(res, 'Server error', 500); });

(async () => {
  await mongoose.connect(MONGODB_URI);
  await User.init(); await Record.init();
  if (!await User.exists({ role: 'admin' })) {   // first admin (change password after first login!)
    const un = process.env.ADMIN_USERNAME, pw = process.env.ADMIN_PASSWORD;
    if (!un || !pw) {
      throw new Error("Admin credentials are required");
  }
    await User.create({ name: 'Administrator', username: un, uname: un.toLowerCase(), passwordHash: bcrypt.hashSync(pw, 12), role: 'admin' });
    console.log(`Admin created -> username: ${un}  password: ${pw}`);
  }
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
});})().catch(e => { console.error('Could not start (is MongoDB running / MONGODB_URI correct?):', e.message); process.exit(1); });
