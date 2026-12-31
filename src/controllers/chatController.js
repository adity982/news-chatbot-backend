const { qdrantClient, redisClient } = require('../services');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// gemini-1.5-flash-latest has been retired by Google; keep the model configurable.
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const MAX_MESSAGE_LENGTH = 2000;
// Chat history expires after a week of inactivity instead of living forever.
const SESSION_TTL_SECONDS = Number(process.env.SESSION_TTL_SECONDS || 7 * 24 * 60 * 60);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Returns an error string for a bad request body, or null if it is fine. */
function validateChatRequest(body) {
  const { message, sessionId } = body || {};
  if (typeof message !== 'string' || message.trim() === '') {
    return 'message must be a non-empty string.';
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return `message must be at most ${MAX_MESSAGE_LENGTH} characters.`;
  }
  if (sessionId !== undefined && sessionId !== null && (typeof sessionId !== 'string' || !UUID_RE.test(sessionId))) {
    return 'sessionId must be a UUID returned by a previous /api/chat call.';
  }
  return null;
}

const handleChat = async (req, res) => {
  try {
    // 1. Get message and sessionId from the request
    const invalid = validateChatRequest(req.body);
    if (invalid) {
      return res.status(400).json({ error: invalid });
    }
    let { message, sessionId } = req.body;
    message = message.trim();

    // If no sessionId is provided, create a new one
    if (!sessionId) {
      sessionId = uuidv4();
    }

    // 2. Get embedding for the user's message from Jina AI
    const jinaResponse = await axios.post(
      'https://api.jina.ai/v1/embeddings',
      {
        input: [message],
        model: 'jina-embeddings-v2-base-en',
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.JINA_API_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );
    const queryEmbedding = jinaResponse.data.data[0].embedding;

    // 3. Use the embedding to search for relevant context in Qdrant
    const searchResults = await qdrantClient.search('news_articles', {
      vector: queryEmbedding,
      limit: 3, // Retrieve top 3 most relevant passages
    });

    // 4. Format the retrieved context
    const context = searchResults
      .map((result) => result.payload && result.payload.text)
      .filter(Boolean)
      .join('\n\n---\n\n');

    // 5. Construct a prompt for the Gemini AI model
    const prompt = `
      Based on the following news articles, please answer the user's question.
      Provide a concise answer and act like a helpful news assistant.

      Context from News Articles:
      ${context}

      User's Question:
      ${message}
    `;

    // 6. Call the Gemini API to get the final answer
    const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });
    const result = await model.generateContent(prompt);
    const botResponse = await result.response.text();

    // 7. Save the conversation turn to Redis chat history
    const conversationKey = `session:${sessionId}`;
    await redisClient.rPush(conversationKey, JSON.stringify({ sender: 'user', text: message }));
    await redisClient.rPush(conversationKey, JSON.stringify({ sender: 'bot', text: botResponse }));
    await redisClient.expire(conversationKey, SESSION_TTL_SECONDS);

    // 8. Send the response back to the client
    res.json({ response: botResponse, sessionId: sessionId });

  } catch (error) {
    console.error('Error in chat handler:', error);
    res.status(500).json({ error: 'Something went wrong.' });
  }
};

module.exports = { handleChat, validateChatRequest };