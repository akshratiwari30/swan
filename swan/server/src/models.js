import mongoose from 'mongoose';
const { Schema, model } = mongoose;
export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: String, googleId: String, avatar: String,
  role: { type: String, enum: ['citizen', 'admin'], default: 'citizen' },
  points: { type: Number, default: 0 },
}, { timestamps: true }));
export const Lake = model('Lake', new Schema({
  name: { type: String, required: true, unique: true }, lat: Number, lng: Number, areaKm2: Number,
  kind: { type: String, default: 'Lake' }, about: String,
  status: { type: String, enum: ['critical', 'poor', 'moderate', 'good'], default: 'good' },
  statusLocked: { type: Boolean, default: false },
}, { timestamps: true }));
export const Report = model('Report', new Schema({
  lake: { type: Schema.Types.ObjectId, ref: 'Lake', required: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['pollution', 'encroachment', 'maintenance'], required: true },
  description: { type: String, required: true, maxlength: 1000 },
  photoUrl: String,
  status: { type: String, enum: ['open', 'in_progress', 'resolved'], default: 'open' },
  adminNote: String,
}, { timestamps: true }));
