// src/app.js — the Express app, kept separate from startup so it can be tested.
const express = require('express');
const cors = require('cors');
const chatRoutes = require('./routes/chatRoutes');

const app = express();

app.use(cors());
app.use(express.json({ limit: '32kb' }));

// All chat routes are prefixed with /api
app.use('/api', chatRoutes);

// A simple health route
app.get('/', (req, res) => {
  res.send('Hello from the RAG Chatbot Backend!');
});

// Malformed JSON is the client's mistake, not a server crash.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' });
  }
  return next(err);
});

module.exports = app;
