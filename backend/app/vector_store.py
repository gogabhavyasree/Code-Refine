"""Persistent ChromaDB vector store for CodeRefine programming guidelines."""

import os
from pathlib import Path
from typing import Any, Dict, List, Optional

import chromadb

from .embeddings import EmbeddingError, embed_query, embed_texts

COLLECTION_NAME = "coderefine_knowledge"


class VectorStoreError(Exception):
    """Raised when ChromaDB initialization, upsert, or retrieval fails."""


def get_chroma_dir() -> Path:
    raw = os.getenv("CHROMA_DB_PATH", "chroma_db").strip() or "chroma_db"
    path = Path(raw)
    if not path.is_absolute():
        backend_root = Path(__file__).resolve().parent.parent
        path = backend_root / path
    return path


def get_chroma_client():
    """Return a persistent ChromaDB client stored in backend/chroma_db/."""
    chroma_dir = get_chroma_dir()
    chroma_dir.mkdir(parents=True, exist_ok=True)
    try:
        return chromadb.PersistentClient(path=str(chroma_dir))
    except Exception as exc:
        raise VectorStoreError(
            f"Failed to initialize ChromaDB at '{chroma_dir}': {exc}"
        ) from exc


def get_knowledge_collection():
    """Return or create the persistent CodeRefine knowledge collection."""
    try:
        client = get_chroma_client()
        return client.get_or_create_collection(
            name=COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"},
        )
    except VectorStoreError:
        raise
    except Exception as exc:
        raise VectorStoreError(
            f"Failed to access ChromaDB collection '{COLLECTION_NAME}': {exc}"
        ) from exc


def get_existing_ids() -> set:
    """Return all currently stored document chunk IDs in ChromaDB."""
    try:
        collection = get_knowledge_collection()
        result = collection.get(include=[])
        return set(result.get("ids") or [])
    except Exception as exc:
        raise VectorStoreError(f"Failed to inspect existing vector IDs: {exc}") from exc


def upsert_documents(
    *,
    ids: List[str],
    documents: List[str],
    metadatas: List[Dict[str, Any]],
    embeddings: Optional[List[List[float]]] = None,
) -> int:
    """Insert or update document chunks in ChromaDB without creating duplicates."""
    if not ids or not documents:
        return 0

    if len(ids) != len(documents) or len(ids) != len(metadatas):
        raise VectorStoreError("ids, documents, and metadatas lengths must match.")

    try:
        vectors = embeddings if embeddings is not None else embed_texts(documents)
        collection = get_knowledge_collection()
        collection.upsert(
            ids=ids,
            documents=documents,
            embeddings=vectors,
            metadatas=metadatas,
        )
        return len(ids)
    except (EmbeddingError, VectorStoreError):
        raise
    except Exception as exc:
        raise VectorStoreError(f"Failed to store documents in ChromaDB: {exc}") from exc


def retrieve_relevant_docs(
    query_text: str,
    *,
    language: Optional[str] = None,
    top_k: int = 4,
) -> List[Dict[str, Any]]:
    """Retrieve the top-k most relevant programming guideline chunks from ChromaDB."""
    cleaned_query = (query_text or "").strip()
    if not cleaned_query:
        return []

    try:
        collection = get_knowledge_collection()
        total_count = collection.count()
        if total_count == 0:
            return []

        query_vector = embed_query(cleaned_query)
        n_results = min(max(1, top_k), total_count)

        query_kwargs: Dict[str, Any] = {
            "query_embeddings": [query_vector],
            "n_results": n_results,
            "include": ["documents", "metadatas", "distances"],
        }

        if language and language.strip():
            lang_norm = language.strip().lower()
            matching = collection.get(where={"language": lang_norm}, include=[])
            matching_count = len(matching.get("ids") or [])
            if matching_count > 0:
                query_kwargs["where"] = {"language": lang_norm}
                query_kwargs["n_results"] = min(n_results, matching_count)

        results = collection.query(**query_kwargs)
    except (EmbeddingError, VectorStoreError):
        raise
    except Exception as exc:
        raise VectorStoreError(f"Failed to retrieve RAG context from ChromaDB: {exc}") from exc

    ids_list = (results.get("ids") or [[]])[0]
    docs_list = (results.get("documents") or [[]])[0]
    metas_list = (results.get("metadatas") or [[]])[0]
    dists_list = (results.get("distances") or [[]])[0]

    retrieved: List[Dict[str, Any]] = []
    for doc_id, doc_text, meta, dist in zip(ids_list, docs_list, metas_list, dists_list):
        metadata = meta or {}
        retrieved.append(
            {
                "id": doc_id,
                "content": doc_text,
                "source": metadata.get("source", ""),
                "language": metadata.get("language", ""),
                "section": metadata.get("section", ""),
                "distance": round(float(dist), 4) if dist is not None else None,
            }
        )

    return retrieved


def get_vector_store_stats() -> Dict[str, Any]:
    """Return diagnostic information about the ChromaDB knowledge store."""
    chroma_dir = get_chroma_dir()
    try:
        collection = get_knowledge_collection()
        count = collection.count()
        return {
            "status": "ready" if count > 0 else "empty",
            "collection": COLLECTION_NAME,
            "document_count": count,
            "persist_directory": str(chroma_dir),
        }
    except Exception as exc:
        return {
            "status": "error",
            "collection": COLLECTION_NAME,
            "document_count": 0,
            "persist_directory": str(chroma_dir),
            "error": str(exc),
        }
