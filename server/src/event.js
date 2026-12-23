import mongoose from 'mongoose';

export const categories = ['Technology', 'Cultural', 'Sports', 'Academic', 'Community'];

const registrationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, trim: true },
  userId: { type: mongoose.Schema.Types.ObjectId },
  ticketToken: { type: String },
  checkedInAt: { type: Date, default: null },
}, { timestamps: true });

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  category: { type: String, enum: categories, required: true },
  venue: { type: String, required: true, trim: true, maxlength: 100 },
  date: { type: Date, required: true },
  capacity: { type: Number, required: true, min: 1, max: 10000, validate: Number.isInteger },
  organizer: { type: String, required: true, trim: true, maxlength: 80 },
  ownerHash: { type: String, required: true },
  ownerId: { type: mongoose.Schema.Types.ObjectId },
  registrations: { type: [registrationSchema], default: [] },
}, { timestamps: true, optimisticConcurrency: true });

export const Event = mongoose.model('Event', eventSchema);

// Public responses never include attendee names or email addresses.
export function publicEvent(event) {
  const data = event.toObject ? event.toObject() : event;
  const { registrations = [], ownerHash, ownerId, ...rest } = data;
  return { ...rest, registeredCount: registrations.length };
}
