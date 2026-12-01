import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { OAuth2Client } from 'google-auth-library';
import { User, Lake, Report } from './models.js';

const r = Router();
const google = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_, f, cb) => cb(f.mimetype.startsWith('image/') ? null : new Error('Only images allowed'), f.mimetype.startsWith('image/')) });

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const fail = (status, message) => Object.assign(new Error(message), { status });
const sign = (u) => jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
const pub = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, points: u.points, avatar: u.avatar });
const auth = wrap(async (req, _res, next) => {
  const t = (req.headers.authorization || '').replace('Bearer ', '');
  try { req.user = await User.findById(jwt.verify(t, process.env.JWT_SECRET).id); } catch { /* invalid */ }
  if (!req.user) throw fail(401, 'Please sign in');
  next();
});
const admin = (req, _res, next) => (req.user.role === 'admin' ? next() : next(fail(403, 'Admins only')));

// ---- Auth
r.post('/auth/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 8) throw fail(400, 'Name, email and an 8+ character password are required');
  if (await User.findOne({ email: email.toLowerCase() })) throw fail(409, 'Email already registered');
  const u = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: sign(u), user: pub(u) });
}));
r.post('/auth/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!u?.password || !(await bcrypt.compare(req.body.password || '', u.password))) throw fail(401, 'Wrong email or password');
  res.json({ token: sign(u), user: pub(u) });
}));
r.post('/auth/google', wrap(async (req, res) => {
  const ticket = await google.verifyIdToken({ idToken: req.body.credential, audience: process.env.GOOGLE_CLIENT_ID });
  const p = ticket.getPayload();
  let u = await User.findOne({ email: p.email.toLowerCase() });
  if (!u) u = await User.create({ name: p.name, email: p.email, googleId: p.sub, avatar: p.picture });
  else if (!u.googleId) { u.googleId = p.sub; u.avatar = u.avatar || p.picture; await u.save(); }
  res.json({ token: sign(u), user: pub(u) });
}));
r.get('/auth/me', auth, (req, res) => res.json({ user: pub(req.user) }));

// ---- Lakes
async function refreshLake(lakeId) {
  const lake = await Lake.findById(lakeId);
  if (!lake || lake.statusLocked) return;
  const open = await Report.countDocuments({ lake: lakeId, status: { $ne: 'resolved' } });
  lake.status = open >= 7 ? 'critical' : open >= 4 ? 'poor' : open >= 2 ? 'moderate' : 'good';
  await lake.save();
}
r.get('/lakes', wrap(async (_req, res) => {
  const counts = await Report.aggregate([{ $match: { status: { $ne: 'resolved' } } }, { $group: { _id: '$lake', open: { $sum: 1 } } }]);
  const m = Object.fromEntries(counts.map((c) => [String(c._id), c.open]));
  const lakes = (await Lake.find().sort('name').lean()).map((l) => ({ ...l, openReports: m[String(l._id)] || 0 }));
  res.json(lakes);
}));
r.patch('/lakes/:id', auth, admin, wrap(async (req, res) => {
  const { status } = req.body; // set a status to lock it manually; null to return to automatic
  const lake = await Lake.findById(req.params.id);
  if (!lake) throw fail(404, 'Lake not found');
  if (status) { lake.status = status; lake.statusLocked = true; await lake.save(); }
  else { lake.statusLocked = false; await lake.save(); await refreshLake(lake._id); }
  res.json(await Lake.findById(lake._id));
}));

// ---- Reports
r.post('/reports', auth, upload.single('photo'), wrap(async (req, res) => {
  const { lake, type, description } = req.body;
  if (!lake || !type || !description?.trim()) throw fail(400, 'Lake, issue type and description are required');
  if (!(await Lake.exists({ _id: lake }))) throw fail(404, 'Lake not found');
  let photoUrl;
  if (req.file) {
    photoUrl = await new Promise((ok, no) => cloudinary.uploader.upload_stream({ folder: 'swan', resource_type: 'image' }, (e, d) => (e ? no(e) : ok(d.secure_url))).end(req.file.buffer));
  }
  const rep = await Report.create({ lake, type, description: description.trim(), photoUrl, user: req.user._id });
  await User.updateOne({ _id: req.user._id }, { $inc: { points: 10 + (photoUrl ? 5 : 0) } });
  await refreshLake(lake);
  res.status(201).json(rep);
}));
r.get('/reports', wrap(async (req, res) => {
  const { lake, type, status, mine, from, to, page = 1 } = req.query;
  const q = {};
  if (lake) q.lake = lake; if (type) q.type = type; if (status) q.status = status;
  if (from || to) q.createdAt = { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(to) }) };
  if (mine) {
    const t = (req.headers.authorization || '').replace('Bearer ', '');
    try { q.user = jwt.verify(t, process.env.JWT_SECRET).id; } catch { throw fail(401, 'Please sign in'); }
  }
  const limit = 20;
  const [items, total] = await Promise.all([
    Report.find(q).sort('-createdAt').skip((page - 1) * limit).limit(limit).populate('lake', 'name').populate('user', 'name').lean(),
    Report.countDocuments(q)]);
  res.json({ items, total, pages: Math.ceil(total / limit) });
}));
r.patch('/reports/:id', auth, admin, wrap(async (req, res) => {
  const rep = await Report.findById(req.params.id);
  if (!rep) throw fail(404, 'Report not found');
  const was = rep.status;
  if (req.body.status) rep.status = req.body.status;
  if (req.body.adminNote !== undefined) rep.adminNote = req.body.adminNote;
  await rep.save();
  if (was !== 'resolved' && rep.status === 'resolved') await User.updateOne({ _id: rep.user }, { $inc: { points: 20 } });
  await refreshLake(rep.lake);
  res.json(rep);
}));

// ---- Analytics & leaderboard
r.get('/analytics', wrap(async (_req, res) => {
  const by = (f) => Report.aggregate([{ $group: { _id: f, n: { $sum: 1 } } }]);
  const [byType, byStatus, byLake, trend, lakes] = await Promise.all([
    by('$type'), by('$status'),
    Report.aggregate([{ $match: { status: { $ne: 'resolved' } } }, { $group: { _id: '$lake', n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 5 }, { $lookup: { from: 'lakes', localField: '_id', foreignField: '_id', as: 'l' } }, { $project: { n: 1, name: { $arrayElemAt: ['$l.name', 0] } } }]),
    Report.aggregate([{ $match: { createdAt: { $gte: new Date(Date.now() - 30 * 864e5) } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, n: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Lake.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }])]);
  res.json({ byType, byStatus, topPolluted: byLake, trend, lakeHealth: lakes });
}));
r.get('/leaderboard', wrap(async (_req, res) => {
  res.json(await User.find({ role: 'citizen', points: { $gt: 0 } }).sort('-points').limit(10).select('name points avatar'));
}));
export default r;
