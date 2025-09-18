from qdrant_client import QdrantClient

# Connect to Qdrant
client = QdrantClient(host="localhost", port=6333)

# Delete the old collection
client.delete_collection(collection_name="news_articles")

print("Collection 'news_articles' has been deleted.")