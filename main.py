import uuid
import os
import json
import re
import difflib
import hashlib

from sqlalchemy import or_, text as sql_text
from fastapi import FastAPI, UploadFile, File, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
from sqlalchemy.orm import Session

from database import Base, engine, get_db, SessionLocal
import models  # noqa: F401 — registers all models with Base
from ocr import extract_text_from_image, extract_text_with_boxes
from pdf_utils import extract_text_from_pdf
from embedding import get_embedding
from vector_store import add_vector, search_vector, INDEX_FILE, MAPPING_FILE, clear_index, index
from image_analysis import analyze_image, cosine_similarity

# ---------------------------------------------------------------------------
# Create all tables on startup (idempotent — safe to call every restart)
# ---------------------------------------------------------------------------
Base.metadata.create_all(bind=engine)

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
UPLOAD_DIR   = "uploads"
IMAGE_TYPES  = {"image/jpeg", "image/png"}   # types that trigger OCR
PDF_TYPES    = {"application/pdf"}            # types that trigger PDF extraction
ALLOWED_TYPES = {
    "image/jpeg":      "jpg",
    "image/png":       "png",
    "application/pdf": "pdf",
}

app = FastAPI(
    title="AI Learning Memory API",
    description="Phase 5 — Region-Aware OCR Data Persistence",
    version="5.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")


def ensure_schema_columns():
    # Lightweight migration for existing SQLite DBs.
    required_columns = {
        "image_summary": "TEXT",
        "image_tags": "TEXT",
        "image_features": "TEXT",
        "face_count": "INTEGER NOT NULL DEFAULT 0",
        "image_hash": "TEXT",
    }

    with engine.begin() as conn:
        rows = conn.execute(sql_text("PRAGMA table_info(documents)")).fetchall()
        existing = {row[1] for row in rows}

        for col, col_type in required_columns.items():
            if col not in existing:
                conn.execute(sql_text(f"ALTER TABLE documents ADD COLUMN {col} {col_type}"))


# ---------------------------------------------------------------------------
# Startup Event (FAISS Rebuild Logic)
# ---------------------------------------------------------------------------

@app.on_event("startup")
def startup_event():
    print(" FORCE REBUILD FAISS")
    ensure_schema_columns()

    db = SessionLocal()
    try:
        backfill_image_metadata(db)
        rebuild_faiss_from_db(db)
    finally:
        db.close()


def backfill_image_metadata(db: Session):
    docs = db.query(models.Document).filter(models.Document.file_type.in_(list(IMAGE_TYPES))).all()
    changed = 0

    for doc in docs:
        if not doc.file_path or not os.path.exists(doc.file_path):
            continue
        refresh_existing_summary = bool(doc.image_summary and "This appears to be a workflow diagram" not in doc.image_summary)
        if doc.image_features and doc.image_summary and doc.image_hash and not refresh_existing_summary:
            continue

        try:
            with open(doc.file_path, "rb") as rf:
                raw_bytes = rf.read()
            image_hash = hashlib.sha256(raw_bytes).hexdigest()
            ocr_text = extract_text_from_image(doc.file_path) or ""
            meta = analyze_image(doc.file_path, ocr_text=ocr_text)
        except Exception:
            continue

        joined_text = "\n".join(
            part.strip()
            for part in [
                f"Image description: {meta.get('summary', '')}" if meta.get("summary") else "",
                f"Detected tags: {', '.join(meta.get('tags', []))}" if meta.get("tags") else "",
                f"OCR text: {ocr_text}" if ocr_text else "",
            ]
            if part and part.strip()
        )

        doc.image_summary = meta.get("summary")
        doc.image_tags = json.dumps(meta.get("tags", []))
        doc.image_features = json.dumps(meta.get("feature", []))
        doc.face_count = int(meta.get("face_count", 0))
        doc.image_hash = image_hash
        doc.content = joined_text or doc.content
        changed += 1

    if changed:
        db.commit()
        print(f"[IMAGE BACKFILL] Updated {changed} image documents.")


def rebuild_faiss_from_db(db: Session):
    """Fetch all docs from DB, wipe the vector store, and regenerate embeddings."""
    
    documents = db.query(models.Document).all()
    count = 0
    for doc in documents:
        if doc.content:
            print(f"Rebuilding doc ID: {doc.id}")
            vector = get_embedding(doc.content)
            add_vector(vector, doc.id)
            count += 1
            
    print(f"Total vectors in FAISS: {index.ntotal}")


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@app.get("/")
def root():
    return {"message": "API is running"}


@app.post("/upload")
def upload_file(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    # 1. Validate file type
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{file.content_type}'. "
                   f"Allowed: JPEG, PNG, PDF."
        )

    # 2. Build a unique filename to avoid collisions
    extension   = ALLOWED_TYPES[file.content_type]
    unique_name = f"{uuid.uuid4()}.{extension}"
    file_path   = os.path.join(UPLOAD_DIR, unique_name)

    # 3. Save file to disk
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    file_bytes = file.file.read()
    image_hash = hashlib.sha256(file_bytes).hexdigest() if file.content_type in IMAGE_TYPES else None
    with open(file_path, "wb") as f:
        f.write(file_bytes)

    # 4. Extract text based on file type
    extracted_text = None
    ocr_data_json = None
    image_summary = None
    image_tags_json = None
    image_features_json = None
    face_count = 0
    if file.content_type in IMAGE_TYPES:
        print(f"[OCR] Running OCR on: {file_path}")
        extracted_text = extract_text_from_image(file_path)
        
        # Pull coordinates
        boxes = extract_text_with_boxes(file_path)
        if boxes:
            ocr_data_json = json.dumps(boxes)

        image_meta = analyze_image(file_path, ocr_text=extracted_text or "")
        image_summary = image_meta["summary"]
        image_tags_json = json.dumps(image_meta["tags"])
        image_features_json = json.dumps(image_meta["feature"])
        face_count = int(image_meta["face_count"])

        searchable_parts = [
            f"Image description: {image_summary}" if image_summary else "",
            f"Detected tags: {', '.join(image_meta.get('tags', []))}" if image_meta.get("tags") else "",
            f"OCR text: {extracted_text}" if extracted_text else "",
        ]
        extracted_text = "\n".join(part.strip() for part in searchable_parts if part and part.strip())
        print(f"[OCR] Extracted text:\n{extracted_text or '(none)'}\n")

    elif file.content_type in PDF_TYPES:
        print(f"[PDF] Extracting text from: {file_path}")
        extracted_text = extract_text_from_pdf(file_path)
        print(f"[PDF] Extracted text:\n{extracted_text or '(none)'}\n")

    # 5. Persist to the database
    document = models.Document(
        filename  = file.filename,
        file_type = file.content_type,
        file_path = file_path,
        content   = extracted_text if extracted_text else None,
        ocr_data  = ocr_data_json,
        image_summary=image_summary,
        image_tags=image_tags_json,
        image_features=image_features_json,
        face_count=face_count,
        image_hash=image_hash,
    )
    db.add(document)
    db.commit()
    db.refresh(document)

    # 6. Generate embedding & store in vector index
    if document.content:
        print(f"[FAISS] Generating embedding for Document ID {document.id}...")
        vector = get_embedding(document.content)
        add_vector(vector, document.id)
        print(f"[FAISS] Vector successfully added.")

    # 7. Return structured response
    return {
        "filename":     document.filename,
        "file_type":    document.file_type,
        "file_path":    document.file_path,
        "content":      document.content,
        "ocr_data":     document.ocr_data,
        "image_summary": document.image_summary,
        "image_tags":    document.image_tags,
        "face_count":    document.face_count,
    }


# ---------------------------------------------------------------------------
# Pydantic schemas
# ---------------------------------------------------------------------------

class TextInput(BaseModel):
    text: str


class DocumentOut(BaseModel):
    id:         int
    filename:   str
    file_type:  str
    file_path:  Optional[str] = None
    content:    Optional[str] = None
    ocr_data:   Optional[str] = None
    image_summary: Optional[str] = None
    image_tags: Optional[str] = None
    face_count: int = 0
    image_hash: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True  # allows ORM → Pydantic conversion


@app.post("/add-text")
def add_text(
    payload: TextInput,
    db: Session = Depends(get_db),
):
    # 1. Validate that text is not empty
    if not payload.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")

    # 2. Store the raw text directly in the content column
    document = models.Document(
        filename  = "text_entry",
        file_type = "text",
        file_path = None,
        content   = payload.text,
    )
    db.add(document)
    db.commit()
    db.refresh(document)

    # 3. Generate embedding & store in vector index
    if document.content:
        print(f"[FAISS] Generating embedding for Document ID {document.id}...")
        vector = get_embedding(document.content)
        add_vector(vector, document.id)
        print(f"[FAISS] Vector successfully added.")

    # 4. Return confirmation
    return {"message": "Text saved successfully"}


# ---------------------------------------------------------------------------
# List all documents
# ---------------------------------------------------------------------------

@app.get("/documents", response_model=List[DocumentOut])
def list_documents(db: Session = Depends(get_db)):
    """Return every document entry ordered newest first."""
    documents = (
        db.query(models.Document)
        .order_by(models.Document.created_at.desc())
        .all()
    )
    
    unique_docs = {}
    for doc in documents:
        # Deduplication based primarily on exact content, falling back to document filename
        key = doc.content.strip() if doc.content else doc.filename
        
        if key not in unique_docs:
            unique_docs[key] = doc
        else:
            # Overwrite if we find a newer version mapped to the same content
            if doc.created_at and unique_docs[key].created_at and doc.created_at > unique_docs[key].created_at:
                unique_docs[key] = doc
                
    # Keep final aggregated list ordered nicely
    sorted_docs = sorted(unique_docs.values(), key=lambda x: x.created_at if x.created_at else datetime.min, reverse=True)
    return sorted_docs


@app.get("/documents/{doc_id}", response_model=DocumentOut)
def get_document(doc_id: int, db: Session = Depends(get_db)):
    document = db.query(models.Document).filter(models.Document.id == doc_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    return document


@app.delete("/documents/{doc_id}")
def delete_document(doc_id: int, db: Session = Depends(get_db)):
    document = db.query(models.Document).filter(models.Document.id == doc_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    file_path = document.file_path
    db.delete(document)
    db.commit()

    if file_path and os.path.exists(file_path):
        try:
            os.remove(file_path)
        except OSError:
            pass

    rebuild_faiss_from_db(db)
    return {"message": "Document deleted successfully", "id": doc_id}


def _try_json_load(raw: Optional[str], default):
    if not raw:
        return default
    try:
        return json.loads(raw)
    except Exception:
        return default


@app.post("/search-image")
def search_by_image(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if file.content_type not in IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Only image files are supported for image search.")

    temp_name = f"query_{uuid.uuid4()}.jpg"
    temp_path = os.path.join(UPLOAD_DIR, temp_name)

    try:
        query_bytes = file.file.read()
        query_hash = hashlib.sha256(query_bytes).hexdigest()
        with open(temp_path, "wb") as f:
            f.write(query_bytes)

        query_meta = analyze_image(temp_path)
        query_feature = query_meta.get("feature", [])
        query_face_count = int(query_meta.get("face_count", 0))
        query_bg = str(query_meta.get("background_color", "mixed")).lower()

        docs = db.query(models.Document).filter(models.Document.file_type.in_(list(IMAGE_TYPES))).all()
        results = []

        for doc in docs:
            feature = _try_json_load(doc.image_features, [])
            if not feature:
                continue

            base_sim = cosine_similarity(query_feature, feature)

            tags = _try_json_load(doc.image_tags, [])
            tags_lower = [str(t).lower() for t in tags]
            stored_face_count = int(doc.face_count or 0)

            face_bonus = 0.0
            if query_face_count > 0 and stored_face_count > 0:
                face_bonus = 0.2

            bg_bonus = 0.0
            if query_bg and query_bg != "mixed" and any(query_bg in t for t in tags_lower):
                bg_bonus = 0.15

            exact_bonus = 0.0
            if doc.image_hash and doc.image_hash == query_hash:
                exact_bonus = 0.45

            confidence = min(1.0, base_sim * 0.75 + face_bonus + bg_bonus + exact_bonus)

            explanation_parts = [f"visual={round(base_sim, 2)}"]
            if exact_bonus > 0:
                explanation_parts.append("exact-image")
            if face_bonus > 0:
                explanation_parts.append("face-match")
            if bg_bonus > 0:
                explanation_parts.append(f"{query_bg}-background")

            snippet = doc.image_summary or doc.content or "Image match"

            results.append({
                "id": doc.id,
                "filename": doc.filename,
                "file_type": doc.file_type,
                "file_path": doc.file_path,
                "content": doc.content,
                "snippet_preview": snippet,
                "similarity_score": round(base_sim, 4),
                "confidence": round(confidence, 2),
                "match_type": "image",
                "ranking_explanation": " + ".join(explanation_parts),
            })

        results.sort(key=lambda x: x["confidence"], reverse=True)
        return results[:8]
    finally:
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except OSError:
                pass


# ---------------------------------------------------------------------------
# Semantic Search
# ---------------------------------------------------------------------------
import re
import difflib
import nltk
from typing import List
from fastapi import HTTPException, Depends
from sqlalchemy.orm import Session
from sqlalchemy import or_
from nltk.corpus import stopwords

# -------------------- NLTK SETUP --------------------
try:
    nltk.data.find('corpora/stopwords')
except LookupError:
    nltk.download('stopwords')

# -------------------- STOPWORDS --------------------
try:
    STOPWORDS = set(stopwords.words("english"))
except Exception:
    # fallback (production-safe)
    STOPWORDS = {
        "a","an","the","and","or","but","if","then","else","when",
        "at","from","by","for","with","about","against","between",
        "into","through","during","before","after","above","below","to",
        "of","in","on","is","are","was","were","be","been","being",
        "have","has","had","do","does","did","will","would","shall",
        "should","can","could","may","might","must"
    }

# -------------------- UTIL FUNCTIONS --------------------

def normalize_semantic_distance(distance: float) -> float:
    return 1.0 / (1.0 + distance)


def extract_tokens(query: str) -> List[str]:
    words = re.findall(r'\b\w+\b', query.lower())
    return [w for w in words if w not in STOPWORDS and len(w) > 1]


def expand_query(tokens: List[str]) -> List[str]:
    # No synonym expansion (clean)
    return list(set(tokens))


def evaluate_match_and_snippet(content: str, original_query: str, expanded_tokens: List[str]):
    content = content or ""

    if not content:
        return 0.0, {"type": "none", "desc": "no match"}, ""

    content_lower = content.lower()
    query_lower = original_query.lower()

    matched_exact = False
    matched_tokens = []
    fuzzy_tokens = []

    # Exact match
    if query_lower in content_lower:
        matched_exact = True
    else:
        content_words = set(re.findall(r'\b\w+\b', content_lower))

        for token in expanded_tokens:
            if token in content_words:
                matched_tokens.append(token)
            else:
                try:
                    close = difflib.get_close_matches(token, content_words, n=1, cutoff=0.75)
                except Exception:
                    close = []
                if close:
                    fuzzy_tokens.append(close[0])

    # Score
    if matched_exact:
        score = 1.0
        info = {"type": "exact", "desc": f"exact match on '{original_query}'"}
    elif matched_tokens:
        score = 0.7
        info = {"type": "token", "desc": f"token match on {matched_tokens}"}
    elif fuzzy_tokens:
        score = 0.5
        info = {"type": "fuzzy", "desc": f"fuzzy match on {fuzzy_tokens}"}
    else:
        score = 0.0
        info = {"type": "none", "desc": "no match"}

    # Snippet
    search_terms = []
    if matched_exact:
        search_terms.append(query_lower)
    search_terms.extend(matched_tokens)
    search_terms.extend(fuzzy_tokens)

    try:
        if search_terms:
            best_index = -1
            for term in search_terms:
                idx = content_lower.find(term)
                if idx != -1:
                    best_index = idx
                    break

            if best_index != -1:
                start = max(0, best_index - 100)
                end = min(len(content), best_index + 100)

                snippet_raw = content[start:end]

                try:
                    for term in search_terms:
                        pattern = re.compile(re.escape(term), re.IGNORECASE)
                        snippet_raw = pattern.sub(lambda m: f"<mark>{m.group(0)}</mark>", snippet_raw)
                except:
                    pass

                snippet = ("..." if start > 0 else "") + snippet_raw + ("..." if end < len(content) else "")
            else:
                snippet = content[:200]
        else:
            snippet = content[:200]
    except:
        snippet = content[:200]

    return score, info, snippet


# -------------------- SEARCH ENDPOINT --------------------

@app.get("/search")
def search_documents(q: str, db: Session = Depends(get_db)):
    try:
        if not q or not q.strip():
            return []

        query_str = q.strip()

        is_entity = bool(re.search(r'\b[A-Z][a-z]+\b|\b\d+\b', query_str))

        base_tokens = extract_tokens(query_str)
        if not base_tokens:
            base_tokens = [query_str.lower()]

        expanded_tokens = expand_query(base_tokens)

        # Keyword search
        conditions = [models.Document.content.ilike(f"%{t}%") for t in expanded_tokens]

        keyword_docs = db.query(models.Document).filter(or_(*conditions)).all() if conditions else []

        keyword_eval_results = {}
        for doc in keyword_docs:
            score, info, snippet = evaluate_match_and_snippet(doc.content, query_str, expanded_tokens)
            keyword_eval_results[doc.id] = {
                "score": score,
                "info": info,
                "snippet": snippet
            }

        matched_docs = {doc.id: doc for doc in keyword_docs}

        # Semantic search
        query_embedding = get_embedding(query_str)
        search_results = search_vector(query_embedding, k=5)

        semantic_matches = {
            res["doc_id"]: normalize_semantic_distance(res["distance"])
            for res in search_results
        }

        keyword_weight = 0.6 if is_entity else 0.4
        semantic_weight = 0.4 if is_entity else 0.6

        all_doc_ids = set(matched_docs) | set(semantic_matches)

        if not all_doc_ids:
            return []

        # Add FAISS-only docs
        missing_ids = [doc_id for doc_id in semantic_matches if doc_id not in matched_docs]
        if missing_ids:
            missing_docs = db.query(models.Document).filter(models.Document.id.in_(missing_ids)).all()
            for doc in missing_docs:
                matched_docs[doc.id] = doc
                score, info, snippet = evaluate_match_and_snippet(doc.content, query_str, expanded_tokens)
                keyword_eval_results[doc.id] = {
                    "score": score,
                    "info": info,
                    "snippet": snippet
                }

        results = []

        for doc_id in all_doc_ids:
            doc = matched_docs.get(doc_id)
            if not doc:
                continue

            semantic_score = semantic_matches.get(doc_id, 0.0)

            eval_data = keyword_eval_results.get(doc_id, {
                "score": 0.0,
                "info": {"type": "none", "desc": "no match"},
                "snippet": ""
            })

            keyword_score = eval_data["score"]
            match_info = eval_data["info"]
            snippet = eval_data["snippet"] or (doc.content[:200] if doc.content else "")

            final_score = (semantic_weight * semantic_score) + (keyword_weight * keyword_score)

            if keyword_score == 1.0:
                final_score += 0.3
                priority = 3
            elif keyword_score > 0:
                priority = 2
            else:
                priority = 1

            if keyword_score > 0 and semantic_score > 0:
                match_type = "hybrid"
            elif keyword_score > 0:
                match_type = "keyword"
            elif semantic_score > 0:
                match_type = "semantic"
            else:
                match_type = "none"

            explanation = f"{match_type.capitalize()} match: semantic={round(semantic_score,2)} + keyword={round(keyword_score,2)}"
            if match_info["type"] != "none":
                explanation += f" ({match_info['desc']})"

            results.append({
                "id": doc.id,
                "filename": doc.filename,
                "file_type": doc.file_type,
                "file_path": doc.file_path,
                "content": doc.content,
                "snippet_preview": snippet,
                "similarity_score": round(semantic_score, 4),
                "confidence": round(final_score, 2),
                "match_type": match_type,
                "ranking_explanation": explanation,
                "_priority": priority
            })

        results.sort(key=lambda x: (x["_priority"], x["confidence"]), reverse=True)

        for r in results:
            del r["_priority"]

        return results[:5]

    except Exception as e:
        print("[SEARCH ERROR]", str(e))
        raise HTTPException(status_code=500, detail=str(e))