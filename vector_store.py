"""
vector_store.py — Phase 3: FAISS Vector Index Setup
Stores embeddings and performs fast semantic similarity searches.
"""

import os
import pickle
import faiss
import numpy as np

INDEX_FILE = "faiss.index"
MAPPING_FILE = "mapping.pkl"

# 1. Initialize FAISS index
# We use 384 dimensions matching our all-MiniLM-L6-v2 embeddings.
# IndexFlatL2 computes the Euclidean (L2) distance between vectors.
DIMENSION = 384
index = faiss.IndexFlatL2(DIMENSION)

# 2. Maintain a mapping of FAISS index row -> document ID
# This list holds the actual document IDs. Since FAISS returns integer ranks (0, 1, 2...),
index_to_doc_id = []


def clear_index():
    """Wipe the FAISS index and mapping cleanly."""
    global index, index_to_doc_id
    index.reset()
    index_to_doc_id.clear()


def load_index():
    """Load FAISS index and ID mapping from disk if they exist."""
    global index, index_to_doc_id
    if os.path.exists(INDEX_FILE) and os.path.exists(MAPPING_FILE):
        print("[FAISS] Loading existing index from disk...")
        index = faiss.read_index(INDEX_FILE)
        with open(MAPPING_FILE, "rb") as f:
            index_to_doc_id = pickle.load(f)
        print(f"[FAISS] Successfully loaded {index.ntotal} vectors.")
    else:
        print("[FAISS] No existing index found on disk. Starting fresh.")


def save_index():
    """Save FAISS index and ID mapping to disk."""
    faiss.write_index(index, INDEX_FILE)
    with open(MAPPING_FILE, "wb") as f:
        pickle.dump(index_to_doc_id, f)


# Automatically spin up existing indices when module initializes
load_index()


def add_vector(vector: list, doc_id: int):
    """
    Add a vector embedding and its corresponding document ID to the store.
    
    Args:
        vector (list): The 384-dimensional embedding vector list.
        doc_id (int): The unique database id of the text/document.
    """
    # FAISS expects numpy arrays as float32
    vector_np = np.array([vector], dtype=np.float32)
    
    # Add to FAISS index
    index.add(vector_np)
    
    # Track the doc_id. FAISS assigns it the next available sequential position,
    # which correlates exactly to the local len() of our list before appending.
    index_to_doc_id.append(doc_id)

    # Automatically save FAISS to disk
    save_index()


def search_vector(query_vector: list, k: int = 3):
    """
    Search for the top k most similar vectors.
    
    Args:
        query_vector (list): The vector embedding to search for.
        k (int): Number of top results to return.
        
    Returns:
        list of dicts containing the document ID and distance score.
    """
    # If the index is empty, avoid throwing an error
    if index.ntotal == 0:
        return []
    
    # Convert query list to float32 numpy array
    query_np = np.array([query_vector], dtype=np.float32)
    
    # Adjust k if there are fewer than k vectors in the index
    k_adjusted = min(k, index.ntotal)
    
    # search() returns distances (lower is closer) and the corresponding integer indices
    distances, indices = index.search(query_np, k_adjusted)
    
    results = []
    
    # Unpack the top k results (since we only queried 1 vector, we access row 0)
    for dist, idx in zip(distances[0], indices[0]):
        # idx can be -1 if there aren't enough vectors in the FAISS index to reach k
        if idx != -1:
            real_doc_id = index_to_doc_id[idx]
            results.append({
                "doc_id": real_doc_id,
                "distance": float(dist)
            })
            
    return results


# ---------------------------------------------------------------------------
# Quick standalone test
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    print("\nTesting FAISS vector store with sample embeddings...")
    
    # Create 3 dummy vectors of dimension 384
    # v1 is small, v2 is big, v3 is close to v1
    v1 = [0.1] * 384
    v2 = [0.9] * 384
    v3 = [0.12] * 384
    
    # Add to index mapping to fake database IDs
    print("--- Adding Vectors ---")
    add_vector(v1, doc_id=101)  # Apple
    add_vector(v2, doc_id=102)  # Rocket
    add_vector(v3, doc_id=103)  # Banana
    print(f"Total vectors in FAISS index: {index.ntotal}")
    
    # Query vector very similar to v1 & v3
    query = [0.105] * 384
    
    print("\n--- Executing Search (k=2) ---")
    results = search_vector(query, k=2)
    
    print("Search Results (lower distance is better):")
    for res in results:
        print(f"• Document ID: {res['doc_id']} | Distance: {res['distance']:.4f}")
    
    print("\nDone.")
