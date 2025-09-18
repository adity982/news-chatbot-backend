// src/index.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const chatRoutes = require('./routes/chatRoutes');
const { connectRedis } = require('./services'); // Import the Redis connection function

const app = express();
const port = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use('/api', chatRoutes); // All chat routes will be prefixed with /api

// A simple test route
app.get('/', (req, res) => {
  res.send('Hello from the RAG Chatbot Backend!');
});

// Start the server after connecting to services
const startServer = async () => {
  await connectRedis(); // Connect to Redis before starting the server
  app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
  });
};

startServer();