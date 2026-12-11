// Load environment variables before initializing the database connection.
require('dotenv').config();

const cors = require('cors');
const express = require('express');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const donorRoutes = require('./routes/donorRoutes');

const app = express();
const port = process.env.PORT || 5000;

// Register the basic middleware used to handle cross-origin and JSON requests.
app.use(cors());
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/donors', donorRoutes);

// Connect to MongoDB before accepting requests; report startup errors explicitly.
async function startServer() {
  try {
    await connectDB();
    app.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exitCode = 1;
  }
}

startServer();
