"""Ingest programming knowledge base documents into persistent ChromaDB without duplicates."""

import hashlib
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Tuple

# Allow running both as `python -m app.ingest` and `python app/ingest.py` from backend/
if __package__ in (None, ""):
    BACKEND_ROOT = Path(__file__).resolve().parent.parent
    if str(BACKEND_ROOT) not in sys.path:
        sys.path.insert(0, str(BACKEND_ROOT))
    from app.embeddings import embed_texts  # type: ignore
    from app.vector_store import get_existing_ids, get_vector_store_stats, upsert_documents  # type: ignore
else:
    from .embeddings import embed_texts
    from .vector_store import get_existing_ids, get_vector_store_stats, upsert_documents

LANGUAGE_MAP = {
    "python": "python",
    "java": "java",
    "c": "c",
    "cpp": "c++",
    "c++": "c++",
    "javascript": "javascript",
    "js": "javascript",
}


def get_knowledge_base_dir() -> Path:
    return Path(__file__).resolve().parent.parent / "knowledge_base"


def _infer_language(filename: str) -> str:
    stem = Path(filename).stem.lower()
    prefix = stem.split("_")[0]
    return LANGUAGE_MAP.get(prefix, "general")


def _split_markdown_sections(text: str) -> List[Tuple[str, str]]:
    """Split markdown text into (section_title, section_body) blocks."""
    lines = text.splitlines()
    sections: List[Tuple[str, List[str]]] = []
    current_title = "Overview"
    current_lines: List[str] = []

    for line in lines:
        heading_match = re.match(r"^(#{1,3})\s+(.+)$", line.strip())
        if heading_match:
            if current_lines and "\n".join(current_lines).strip():
                sections.append((current_title, current_lines))
            current_title = heading_match.group(2).strip()
            current_lines = [line]
        else:
            current_lines.append(line)

    if current_lines and "\n".join(current_lines).strip():
        sections.append((current_title, current_lines))

    return [(title, "\n".join(body).strip()) for title, body in sections]


def chunk_document(
    text: str,
    *,
    max_chars: int = 700,
    overlap_chars: int = 100,
) -> List[Tuple[str, str]]:
    """Split a document into section-aware overlapping text chunks."""
    sections = _split_markdown_sections(text)
    chunks: List[Tuple[str, str]] = []

    for section_title, section_body in sections:
        if len(section_body) <= max_chars:
            chunks.append((section_title, section_body))
            continue

        start = 0
        body_len = len(section_body)
        while start < body_len:
            end = min(start + max_chars, body_len)
            if end < body_len:
                newline_pos = section_body.rfind("\n", start + max_chars // 2, end)
                if newline_pos > start:
                    end = newline_pos

            piece = section_body[start:end].strip()
            if piece:
                if not piece.startswith("#"):
                    piece = f"## {section_title}\n{piece}"
                chunks.append((section_title, piece))

            if end >= body_len:
                break
            start = max(end - overlap_chars, start + 1)

    return chunks


def ingest_knowledge_base(knowledge_dir: Path = None) -> Dict[str, Any]:
    """Read documents from knowledge_base/, chunk, embed, and store in ChromaDB."""
    target_dir = knowledge_dir or get_knowledge_base_dir()
    if not target_dir.exists():
        raise FileNotFoundError(
            f"Knowledge base directory not found at '{target_dir}'."
        )

    files = sorted(
        [
            p
            for p in target_dir.iterdir()
            if p.is_file() and p.suffix.lower() in {".md", ".txt"}
        ]
    )
    if not files:
        raise ValueError(f"No .md or .txt guideline files found in '{target_dir}'.")

    existing_ids = get_existing_ids()

    ids_to_store: List[str] = []
    docs_to_store: List[str] = []
    metas_to_store: List[Dict[str, Any]] = []
    total_chunks = 0
    skipped_existing = 0

    for file_path in files:
        raw_text = file_path.read_text(encoding="utf-8").strip()
        if not raw_text:
            continue

        language = _infer_language(file_path.name)
        chunks = chunk_document(raw_text)

        for idx, (section_title, chunk_text) in enumerate(chunks):
            total_chunks += 1
            digest = hashlib.sha256(chunk_text.encode("utf-8")).hexdigest()[:16]
            chunk_id = f"{file_path.stem}::chunk-{idx}::{digest}"

            if chunk_id in existing_ids:
                skipped_existing += 1
                continue

            ids_to_store.append(chunk_id)
            docs_to_store.append(chunk_text)
            metas_to_store.append(
                {
                    "source": file_path.name,
                    "language": language,
                    "section": section_title,
                    "chunk_index": idx,
                    "content_hash": digest,
                }
            )

    inserted = 0
    if docs_to_store:
        vectors = embed_texts(docs_to_store)
        inserted = upsert_documents(
            ids=ids_to_store,
            documents=docs_to_store,
            metadatas=metas_to_store,
            embeddings=vectors,
        )

    stats = get_vector_store_stats()
    return {
        "files_processed": len(files),
        "total_chunks": total_chunks,
        "new_chunks_ingested": inserted,
        "skipped_duplicates": skipped_existing,
        "vector_store": stats,
    }


if __name__ == "__main__":
    summary = ingest_knowledge_base()
    print("CodeRefine RAG Ingestion Complete:")
    print(f"  Files processed   : {summary['files_processed']}")
    print(f"  Total chunks      : {summary['total_chunks']}")
    print(f"  New chunks stored : {summary['new_chunks_ingested']}")
    print(f"  Skipped duplicates: {summary['skipped_duplicates']}")
    print(f"  ChromaDB path     : {summary['vector_store']['persist_directory']}")
    print(f"  Total vectors     : {summary['vector_store']['document_count']}")
