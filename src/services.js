// src/services.js
const { QdrantClient } = require('@qdrant/js-client-rest');
const { createClient } = require('redis');

// Initialize Qdrant client
const qdrantClient = new QdrantClient({ url: process.env.QDRANT_URL });

// Initialize and connect Redis client
const redisClient = createClient({ url: process.env.REDIS_URL });

redisClient.on('error', (err) => console.log('Redis Client Error', err));

// You must connect the client before you can use it.
// We'll call this from our main index.js file.
const connectRedis = async () => {
  if (!redisClient.isOpen) {
    await redisClient.connect();
    console.log('Connected to Redis');
  }
};

module.exports = {
  qdrantClient,
  redisClient,
  connectRedis,
};