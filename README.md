# RAG News Chatbot – Backend

An Express API that answers questions about recent news with retrieval-augmented
generation:

1. The question is embedded with **Jina** (`jina-embeddings-v2-base-en`).
2. The three closest news passages are retrieved from **Qdrant**.
3. **Gemini** answers using only those passages.
4. Each turn is stored in **Redis** under the session id, and expires after a week.

The frontend lives in [news-chatbot-frontend](https://github.com/adity982/news-chatbot-frontend).

## Run it locally

You need Node.js 18+, Python 3.10+ (for ingestion), and Qdrant and Redis running locally:

```bash
docker run -d -p 6333:6333 qdrant/qdrant
docker run -d -p 6379:6379 redis
```

```bash
cp .env.example .env          # fill in GEMINI_API_KEY, JINA_API_KEY, NEWS_API_KEY
npm install

# Load news into Qdrant (safe to re-run: chunks are upserted by content hash)
cd ingestion-script
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python ingest.py
cd ..

npm start                      # http://localhost:3001
```

## API

`POST /api/chat`

```json
{ "message": "What did the EU decide about AI?", "sessionId": "optional UUID from a previous reply" }
```

Response: `{ "response": "...", "sessionId": "..." }`

`message` must be a non-empty string of at most 2,000 characters, and
`sessionId`, if sent, must be a UUID this API returned. Bad input gets a 400
before any external service is called.

## Tests

```bash
npm test
```
