// src/index.js
require('dotenv').config();
const app = require('./app');
const { connectRedis } = require('./services');

const port = process.env.PORT || 3001;

// Start the server after connecting to services
const startServer = async () => {
  await connectRedis(); // Connect to Redis before starting the server
  app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
  });
};

startServer();
