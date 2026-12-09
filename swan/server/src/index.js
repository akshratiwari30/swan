import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import routes from './routes.js';
import { Lake, User } from './models.js';

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: (process.env.CLIENT_URL || '').split(',').map((s) => s.trim().replace(/\/$/, '')) }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('tiny'));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));
app.get('/health', (_, res) => res.json({ ok: true }));
app.use('/api', routes);
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

// Coordinates are approximate map positions; statuses are starting values that citizen reports and admins update.
const LAKES = [
  { name: 'Upper Lake (Bada Talab)', kind: 'Lake', lat: 23.2560, lng: 77.3450, areaKm2: 31, status: 'moderate', about: 'Built in the 11th century under Raja Bhoj. Part of the Bhoj Wetland, a Ramsar site, and a major source of drinking water for Bhopal.' },
  { name: 'Lower Lake (Chhota Talab)', kind: 'Lake', lat: 23.2480, lng: 77.4020, areaKm2: 1.3, status: 'poor', about: 'Created in the late 18th century and linked to the Upper Lake by the Pul Pukhta bridge. Faces heavy pressure from sewage inflow and urban runoff.' },
  { name: 'Van Vihar Lake', kind: 'Lake', lat: 23.2380, lng: 77.3700, status: 'critical', about: 'The lake inside Van Vihar National Park on the shore of the Upper Lake. Pollution here affects both wildlife and the Upper Lake.' },
  { name: 'Shahpura Lake', kind: 'Lake', lat: 23.1990, lng: 77.4330, status: 'moderate', about: 'A popular promenade lake in southern Bhopal, used for boating and evening walks. Litter and idol immersion are recurring issues.' },
  { name: 'Motia Talab', kind: 'Lake', lat: 23.2660, lng: 77.3990, status: 'poor', about: 'A historic old-city lake whose name means pearl. Encroachment along its banks and dumped waste are the main concerns.' },
  { name: 'Munshi Hussain Khan Talab', kind: 'Lake', lat: 23.2290, lng: 77.4350, status: 'moderate', about: 'A small city lake in the older part of Bhopal that needs regular cleaning and shoreline care.' },
  { name: 'Siddique Hasan Khan Talab', kind: 'Lake', lat: 23.2610, lng: 77.4120, status: 'poor', about: 'A small urban lake named after a former Nawab-era figure of Bhopal. Waste dumping and weed growth are common reports.' },
  { name: 'Lendiya Talab', kind: 'Lake', lat: 23.2000, lng: 77.4200, status: 'moderate', about: 'A neighbourhood lake in the southern part of the city, important for local groundwater recharge.' },
  { name: 'Prempura Talab', kind: 'Lake', lat: 23.2840, lng: 77.4390, status: 'moderate', about: 'A smaller lake in the northern part of the city that depends on citizen vigilance to stay clean.' },
  { name: 'Kaliasot Dam', kind: 'Reservoir', lat: 23.1860, lng: 77.3760, status: 'good', about: 'A reservoir on the western side of Bhopal, popular with visitors, with forest around its banks.' },
  { name: 'Kerwa Dam', kind: 'Reservoir', lat: 23.1650, lng: 77.4050, status: 'good', about: 'A reservoir on the southern edge of Bhopal, surrounded by forest and a favourite spot for weekend visitors.' },
  { name: 'Kolar Dam', kind: 'Reservoir', lat: 23.1200, lng: 77.3500, status: 'good', about: 'A large reservoir south of Bhopal that supplements the city’s drinking water supply.' },
];

async function autoSeed() {
  await Lake.updateOne({ name: 'Kolar Reservoir' }, { $set: { name: 'Kolar Dam' } }).catch(() => {});
  for (const { status, ...rest } of LAKES) {
    await Lake.updateOne({ name: rest.name }, { $set: rest, $setOnInsert: { status } }, { upsert: true });
  }
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    await User.updateOne({ email: ADMIN_EMAIL.toLowerCase() },
      { $setOnInsert: { name: 'SWAN Admin', role: 'admin', password: await bcrypt.hash(ADMIN_PASSWORD, 10) } }, { upsert: true });
  }
}

const port = process.env.PORT || 5000;
mongoose.connect(process.env.MONGO_URI).then(async () => {
  await autoSeed();
  app.listen(port, () => console.log(`SWAN API on :${port}`));
}).catch((e) => { console.error('Startup failed', e.message); process.exit(1); });
