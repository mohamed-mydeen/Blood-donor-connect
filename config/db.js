const mongoose = require('mongoose');

// Connect Mongoose to the Atlas URI supplied through the environment.
async function connectDB() {
  const { MONGODB_URI } = process.env;

  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is not set in the environment.');
  }

  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB');
}

module.exports = connectDB;
