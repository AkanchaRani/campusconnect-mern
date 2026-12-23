import 'dotenv/config';
import mongoose from 'mongoose';
import { randomBytes, createHash } from 'node:crypto';
import { Event } from './event.js';

const examples = [
  ['Build with AI Workshop', 'Technology', 'Innovation Lab', 'Hands-on introductions to building responsible AI projects.', 40],
  ['Cultural Night Live', 'Cultural', 'Main Auditorium', 'An evening of music, dance and performances from campus societies.', 120],
  ['Intercollege Football Cup', 'Sports', 'Campus Sports Ground', 'Cheer on college teams in a friendly football tournament.', 100],
  ['Research Poster Forum', 'Academic', 'Library Hall', 'Explore student research and discuss projects with presenters.', 60],
  ['Community Volunteer Meetup', 'Community', 'Student Centre', 'Meet local volunteer groups and find upcoming service opportunities.', 35],
  ['Frontend Study Jam', 'Technology', 'Computer Block', 'Practice React fundamentals with fellow students.', 30],
];
try {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campusconnect');
  if (await Event.exists({})) {
    console.log('Database already contains events. Seed skipped.');
  } else {
    await Event.insertMany(examples.map(([title, category, venue, description, capacity], i) => ({
      title, category, venue, description, capacity, organizer: 'Campus Society',
      date: new Date(Date.now() + (i + 2) * 86400000),
      // Seed events have no usable management key.
      ownerHash: createHash('sha256').update(randomBytes(32)).digest('hex'),
    })));
    console.log('Sample events added.');
  }
} finally {
  await mongoose.disconnect();
}
