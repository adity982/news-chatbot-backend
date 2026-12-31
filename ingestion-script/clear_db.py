import os
from dotenv import load_dotenv

from qdrant_client import QdrantClient

load_dotenv()

# Connect to the same Qdrant instance as the API server
client = QdrantClient(url=os.getenv("QDRANT_URL", "http://localhost:6333"))

# Delete the old collection
client.delete_collection(collection_name="news_articles")

print("Collection 'news_articles' has been deleted.")