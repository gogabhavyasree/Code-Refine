"""Hugging Face SentenceTransformer embeddings helper for CodeRefine RAG."""

import os
from functools import lru_cache
from typing import List

DEFAULT_EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"


class EmbeddingError(Exception):
    """Raised when loading or running the embedding model fails."""


def get_embedding_model_name() -> str:
    return (
        os.getenv("EMBEDDING_MODEL_NAME", DEFAULT_EMBEDDING_MODEL).strip()
        or DEFAULT_EMBEDDING_MODEL
    )


@lru_cache(maxsize=1)
def get_embedding_model():
    """Load and cache the SentenceTransformer embedding model."""
    model_name = get_embedding_model_name()
    try:
        from sentence_transformers import SentenceTransformer

        return SentenceTransformer(model_name)
    except Exception as exc:
        raise EmbeddingError(
            f"Failed to load embedding model '{model_name}': {exc}"
        ) from exc


def embed_texts(texts: List[str]) -> List[List[float]]:
    """Generate normalized vector embeddings for a list of text chunks."""
    if not texts:
        return []

    cleaned = [str(t).strip() for t in texts if str(t).strip()]
    if not cleaned:
        return []

    try:
        model = get_embedding_model()
        vectors = model.encode(cleaned, normalize_embeddings=True)
        return vectors.tolist()
    except EmbeddingError:
        raise
    except Exception as exc:
        raise EmbeddingError(f"Failed to generate embeddings: {exc}") from exc


def embed_query(query: str) -> List[float]:
    """Generate a single normalized embedding vector for a retrieval query."""
    cleaned = (query or "").strip()
    if not cleaned:
        raise EmbeddingError("Query text for embedding cannot be empty.")

    vectors = embed_texts([cleaned])
    if not vectors:
        raise EmbeddingError("Embedding model returned an empty vector.")
    return vectors[0]
