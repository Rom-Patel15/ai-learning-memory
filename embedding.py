"""
embedding.py — Phase 3: Embedding Setup
Converts text into vector embeddings for semantic search.
"""

import hashlib
import math

try:
    from sentence_transformers import SentenceTransformer
except Exception:  # pragma: no cover - runtime fallback for broken torch installs
    SentenceTransformer = None

DIMENSION = 384

# 1. Load model once (globally)
# 'all-MiniLM-L6-v2' is a fast and efficient model that maps sentences & paragraphs
# to a 384-dimensional dense vector space.
model = None
if SentenceTransformer is not None:
    try:
        print("Loading sentence-transformers model...")
        model = SentenceTransformer("all-MiniLM-L6-v2")
        print("Model loaded successfully.")
    except Exception as exc:
        print(f"[EMBEDDING WARNING] Could not load sentence-transformers model: {exc}")
        print("[EMBEDDING WARNING] Falling back to deterministic lightweight embeddings.")


def _fallback_embedding(text: str) -> list:
    """Create a deterministic 384-dim embedding without torch dependencies."""
    if not text:
        return [0.0] * DIMENSION

    values = [0.0] * DIMENSION
    for token in text.lower().split():
        digest = hashlib.sha256(token.encode("utf-8")).digest()
        for i in range(0, len(digest), 2):
            idx = digest[i] % DIMENSION
            sign = -1.0 if digest[i + 1] % 2 else 1.0
            values[idx] += sign * (1.0 + (digest[i + 1] / 255.0))

    norm = math.sqrt(sum(v * v for v in values))
    if norm > 0:
        values = [v / norm for v in values]
    return values


def get_embedding(text: str) -> list:
    """
    Convert text into a list of floats (vector embedding).

    Args:
        text (str): The text to embed.

    Returns:
        list: The embedding vector as a list of floats (384 dimensions).
    """
    # 2. Use transformer model when available, otherwise deterministic fallback.
    if model is not None:
        embedding_array = model.encode(text)
        return embedding_array.tolist()

    return _fallback_embedding(text)


# ---------------------------------------------------------------------------
# Quick standalone test
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    import sys

    # Default test string if no arguments are passed via CLI
    sample_text = "FastAPI is a modern, fast (high-performance), web framework for building APIs with Python."

    if len(sys.argv) > 1:
        sample_text = " ".join(sys.argv[1:])

    print(f"\nEncoding text:\n'{sample_text}'\n")

    # Generate the embedding
    vector = get_embedding(sample_text)

    print("─── Embedding Info ───────────────────────────────")
    print(f"Vector Dimensions : {len(vector)}  (Expected: 384)")
    print(f"Type              : {type(vector)}")
    print(f"First 5 values    : {vector[:5]}")
    print("──────────────────────────────────────────────────\n")
