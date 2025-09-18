import os
import uuid
import requests # We will use requests for the Jina API call as well
from dotenv import load_dotenv
from qdrant_client import QdrantClient, models
# We no longer need the Jina client, so the import is removed

# --- 1. INITIAL SETUP ---
load_dotenv()

JINA_API_KEY = os.getenv("JINA_API_KEY")
NEWS_API_KEY = os.getenv("NEWS_API_KEY")

if not JINA_API_KEY or not NEWS_API_KEY:
    raise ValueError("JINA_API_KEY or NEWS_API_KEY not found in .env file")

qdrant_client = QdrantClient(host="localhost", port=6333)
# The old jina_client initialization is removed

COLLECTION_NAME = "news_articles"
VECTOR_SIZE = 768

# --- 2. CREATE QDRANT COLLECTION ---
try:
    qdrant_client.get_collection(collection_name=COLLECTION_NAME)
    print(f"Collection '{COLLECTION_NAME}' already exists.")
except Exception:
    print(f"Creating collection '{COLLECTION_NAME}'...")
    qdrant_client.recreate_collection(
        collection_name=COLLECTION_NAME,
        vectors_config=models.VectorParams(size=VECTOR_SIZE, distance=models.Distance.COSINE),
    )
    print("Collection created successfully.")

# --- 3. DATA FETCHING & CHUNKING (from NewsAPI) ---
def get_and_chunk_articles(article_count=50):
    # The new line to search for AI articles:
    url = f"https://newsapi.org/v2/everything?q=AI&pageSize={article_count}&apiKey={NEWS_API_KEY}"
    
    print(f"Fetching articles from NewsAPI...")
    response = requests.get(url)
    data = response.json()

    if data.get("status") != "ok":
        raise RuntimeError(f"Failed to fetch news from NewsAPI: {data.get('message')}")
    
    articles = data.get("articles", [])
    print(f"Found {len(articles)} articles to process.")
    
    all_chunks = []
    for article in articles:
        content = article.get("content") or article.get("description") or ""
        if not content:
            continue
            
        print(f"- Processing: {article['title']}")
        full_text = f"{article['title']}\n\n{content}"
        
        paragraphs = full_text.split('\n\n')
        chunks = [p.strip() for p in paragraphs if len(p.strip()) > 50]
        all_chunks.extend(chunks)
        print(f"  -- Found {len(chunks)} chunks.")
        
    return all_chunks

# --- 4. EMBEDDING & STORAGE (Corrected Version) ---
def embed_and_store(chunks):
    print("\nGenerating embeddings with Jina...")
    
    # --- The FIX: Use requests to call the Jina API directly ---
    jina_api_url = "https://api.jina.ai/v1/embeddings"
    headers = {
        "Authorization": f"Bearer {JINA_API_KEY}",
        "Content-Type": "application/json"
    }
    json_data = {
        "input": chunks,
        "model": "jina-embeddings-v2-base-en"
    }
    
    response = requests.post(jina_api_url, headers=headers, json=json_data)
    response_data = response.json()

    if 'data' not in response_data:
        raise RuntimeError(f"Jina API Error: {response_data.get('detail')}")

    embeddings = [item['embedding'] for item in response_data['data']]
    # --- End of fix ---

    print("Storing embeddings in Qdrant...")
    qdrant_client.upsert(collection_name=COLLECTION_NAME, points=[models.PointStruct(id=str(uuid.uuid4()), vector=embedding, payload={"text": chunk}) for chunk, embedding in zip(chunks, embeddings)], wait=True)
    print(f"\nSuccessfully stored {len(chunks)} chunks in Qdrant.")

# --- 5. EXECUTION ---
if __name__ == "__main__":
    news_chunks = get_and_chunk_articles()
    if news_chunks:
        embed_and_store(news_chunks)
    else:
        print("\nNo chunks were generated. Exiting.")