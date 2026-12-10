import os
import secrets

from pathlib import Path
from contextlib import asynccontextmanager

from fastapi import (
    FastAPI,
    Depends,
    Request,
    UploadFile,
    File,
    Form,
    Header,
    HTTPException,
    Query
)

# run_in_threadpool lets async FastAPI routes run blocking CPU work (OpenCV/FAISS)
# on a background worker thread without freezing the async event loop.
from starlette.concurrency import run_in_threadpool

from face_indexer import EventFaceIndexer


# ==========================================
# 1. PATHS & CONSTANTS
# ==========================================

# Path(__file__).resolve().parent is equivalent to __dirname in Node.js
BASE_DIR = Path(__file__).resolve().parent

DETECTION_MODEL = (
    BASE_DIR / "models" / "face_detection_yunet_2023mar.onnx"
)

RECOGNITION_MODEL = (
    BASE_DIR / "models" / "arcface-resnet100_112x112.onnx"
)

# Directory where per-event FAISS indexes and metadata.json files are stored
FACE_INDEX_DIR = os.getenv(
    "FACE_INDEX_DIR",
    str(BASE_DIR / "face_indexes")
)

ALLOWED_IMAGE_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp"
}

MAX_IMAGE_BYTES = 15 * 1024 * 1024  # 15 MB


# ==========================================
# 2. APPLICATION LIFESPAN (Startup / Shutdown)
# ==========================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Runs once when FastAPI boots (before 'yield') and once on shutdown (after 'yield').
    Loads the ONNX models into memory once instead of on every HTTP request.
    """
    print("Loading AI models...")

    if not DETECTION_MODEL.exists():
        raise RuntimeError(
            f"YuNet model not found: {DETECTION_MODEL}"
        )

    if not RECOGNITION_MODEL.exists():
        raise RuntimeError(
            f"ArcFace model not found: {RECOGNITION_MODEL}"
        )

    # Store shared indexer on app.state (similar to app.locals in Express)
    app.state.face_indexer = EventFaceIndexer(
        detection_model=str(DETECTION_MODEL),
        recognition_model=str(RECOGNITION_MODEL),
        storage_dir=FACE_INDEX_DIR
    )

    print("AI service initialized successfully")

    yield

    print("AI service shutting down...")


# ==========================================
# 3. FASTAPI APPLICATION
# ==========================================

app = FastAPI(
    title="Lumora AI Service",
    description="Face recognition and event photo matching service",
    version="1.0.0",
    lifespan=lifespan
)


# ==========================================
# 4. AUTHENTICATION & HELPERS (like Express middlewares)
# ==========================================

async def verify_api_key(
    x_api_key: str | None = Header(
        default=None,
        alias="X-API-Key"
    )
):
    """
    FastAPI dependency (like Express auth middleware) that verifies the
    internal X-API-Key header sent by the Node.js backend.
    """
    expected_api_key = os.getenv("LUMORA_AI_API_KEY")

    if not expected_api_key:
        raise HTTPException(
            status_code=500,
            detail="AI service API key is not configured"
        )

    # compare_digest prevents timing attacks when comparing secret strings
    if not x_api_key or not secrets.compare_digest(
        x_api_key,
        expected_api_key
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid or missing API key"
        )


async def read_validated_image(
    image: UploadFile,
    empty_detail: str = "Uploaded image is empty"
) -> bytes:
    """Validate MIME type and 15 MB size limit, then return raw image bytes."""
    if image.content_type not in ALLOWED_IMAGE_TYPES:
        await image.close()
        raise HTTPException(
            status_code=400,
            detail="Only JPEG, PNG and WebP images are supported"
        )

    try:
        # Read 1 extra byte beyond MAX_IMAGE_BYTES to detect oversized uploads cleanly
        image_bytes = await image.read(MAX_IMAGE_BYTES + 1)
    finally:
        await image.close()

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail=empty_detail
        )

    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Image size cannot exceed 15 MB"
        )

    return image_bytes


# ==========================================
# 5. HEALTH CHECK
# ==========================================

@app.get("/health")
async def health_check():
    """Simple health endpoint to verify the service is running."""
    return {
        "status": "healthy",
        "service": "Lumora AI Service"
    }


# ==========================================
# 6. INDEX EVENT PHOTOGRAPH
# ==========================================

@app.post("/events/{event_id}/index")
async def index_event_photo(
    event_id: str,
    request: Request,
    photo_id: str = Form(...),
    image: UploadFile = File(...),
    _: None = Depends(verify_api_key)
):
    """
    Called by the Node backend when a photographer uploads an event photo.
    Detects all faces in the photo and stores their embeddings in the event's FAISS index.
    """
    normalized_photo_id = photo_id.strip()

    if not normalized_photo_id:
        await image.close()
        raise HTTPException(
            status_code=400,
            detail="photo_id cannot be empty"
        )

    image_bytes = await read_validated_image(
        image,
        empty_detail="Uploaded image is empty"
    )

    try:
        indexer = request.app.state.face_indexer

        # Run CPU-heavy face detection + embedding in a worker thread
        result = await run_in_threadpool(
            indexer.index_photo_bytes,
            event_id,
            normalized_photo_id,
            image_bytes
        )

        return {
            "success": True,
            "message": "Photo indexing completed",
            "data": result
        }

    except ValueError as error:
        # Map domain validation errors (e.g. invalid event_id or corrupt image) to HTTP 400
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# ==========================================
# 7. SEARCH EVENT PHOTOS USING GUEST SELFIE
# ==========================================

@app.post("/events/{event_id}/search")
async def search_event_photos(
    event_id: str,
    request: Request,
    image: UploadFile = File(...),
    top_k: int = Query(default=20, ge=1, le=100),
    similarity_threshold: float = Query(
        default=0.40,
        ge=0.0,
        le=1.0
    ),
    _: None = Depends(verify_api_key)
):
    """
    Called by the Node backend when a guest uploads a selfie.
    Returns ranked photo_id matches from the event's FAISS index above similarity_threshold.
    """
    image_bytes = await read_validated_image(
        image,
        empty_detail="Uploaded selfie is empty"
    )

    try:
        indexer = request.app.state.face_indexer

        # Run CPU-heavy selfie embedding + FAISS search in a worker thread
        result = await run_in_threadpool(
            indexer.search_guest_selfie_bytes,
            event_id,
            image_bytes,
            top_k,
            similarity_threshold
        )

        return {
            "success": True,
            "message": "Guest photo search completed",
            "data": result
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )
