import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Lake, User } from './models.js';
const lakes = [
  { name: 'Upper Lake (Bada Talab)', lat: 23.2565, lng: 77.3380, areaKm2: 31, status: 'moderate' },
  { name: 'Lower Lake (Chhota Talab)', lat: 23.2480, lng: 77.4020, areaKm2: 1.3, status: 'poor' },
  { name: 'Van Vihar Lake', lat: 23.2370, lng: 77.3680, areaKm2: 4.4, status: 'critical' },
  { name: 'Shahpura Lake', lat: 23.1990, lng: 77.4330, areaKm2: 0.4, status: 'moderate' },
  { name: 'Motia Talab', lat: 23.2680, lng: 77.3960, areaKm2: 0.1, status: 'poor' },
  { name: 'Kolar Reservoir', lat: 23.1400, lng: 77.3500, areaKm2: 5, status: 'good' },
];
await mongoose.connect(process.env.MONGO_URI);
for (const l of lakes) await Lake.updateOne({ name: l.name }, { $setOnInsert: l }, { upsert: true });
await User.updateOne({ email: process.env.ADMIN_EMAIL }, { $setOnInsert: { name: 'SWAN Admin', role: 'admin', password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10) } }, { upsert: true });
console.log('Seeded lakes + admin');
process.exit(0);
