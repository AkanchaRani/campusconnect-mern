import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';

const port = process.env.PORT || 5000;
try {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campusconnect');
  app.listen(port, () => console.log(`API listening on http://127.0.0.1:${port}`));
} catch (error) {
  console.error('Database connection failed:', error.message);
  process.exit(1);
}
