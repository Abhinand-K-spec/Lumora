import faiss
import numpy as np
import json
import os
import re
import threading


class FaceIndex:
    """
    Stores and searches 512-dim face vectors for a single event using FAISS.
    Each event gets its own folder: <storage_dir>/<event_id>/{index.faiss, metadata.json}.
    """

    def __init__(self, event_id, storage_dir="face_indexes"):
        # Prevent path traversal (only allow letters, numbers, underscores, hyphens)
        if not re.fullmatch(r"[a-zA-Z0-9_-]+", event_id):
            raise ValueError("Invalid event ID")

        self.event_id = event_id
        self.dimension = 512
        self._lock = threading.Lock()

        self.storage_dir = os.path.join(storage_dir, event_id)
        os.makedirs(self.storage_dir, exist_ok=True)

        self.index_path = os.path.join(
            self.storage_dir,
            "index.faiss"
        )

        self.metadata_path = os.path.join(
            self.storage_dir,
            "metadata.json"
        )

        # IndexFlatIP = exact Inner Product search.
        # Because all vectors are L2-normalized, inner product == cosine similarity.
        self.index = faiss.IndexFlatIP(self.dimension)
        # Parallel list storing metadata at the exact same index position as each FAISS vector
        self.metadata = []

        self.load()

    def has_photo(self, photo_id):
        """Return True if any face from photo_id is already stored in this event index."""
        with self._lock:
            return any(item.get("photo_id") == photo_id for item in self.metadata)

    def add_faces(self, embeddings, metadata):
        """Validate, normalize, index, and persist a batch of face embeddings + metadata."""
        embeddings = np.asarray(
            embeddings,
            dtype=np.float32
        )

        # If a single 1D vector (512,) was passed, reshape to 2D (1, 512)
        if embeddings.ndim == 1:
            embeddings = embeddings.reshape(1, -1)

        if embeddings.ndim != 2 or embeddings.shape[1] != self.dimension:
            raise ValueError("Embeddings must have 512 dimensions")

        if len(embeddings) != len(metadata):
            raise ValueError("Each embedding needs matching metadata")

        if not np.isfinite(embeddings).all():
            raise ValueError("Embeddings contain invalid values")

        norms = np.linalg.norm(embeddings, axis=1)

        if np.any(norms == 0):
            raise ValueError("Zero embeddings cannot be indexed")

        # L2-normalize every row so FAISS inner product equals cosine similarity
        embeddings = embeddings / norms[:, np.newaxis]

        with self._lock:
            # FAISS requires contiguous C-order float32 memory layout
            self.index.add(np.ascontiguousarray(embeddings))

            # Append metadata in the exact same order so vector idx == metadata[idx]
            self.metadata.extend(metadata)

            # Persist both FAISS index and metadata.json to disk
            self._save_unlocked()

    def search(self, query_embedding, top_k=10):
        """Find the top_k most similar indexed faces for a single 512-dim query vector."""
        query_embedding = np.asarray(
            query_embedding,
            dtype=np.float32
        ).reshape(1, -1)

        if query_embedding.shape[1] != self.dimension:
            raise ValueError("Query embedding must have 512 dimensions")

        if not np.isfinite(query_embedding).all():
            raise ValueError("Query embedding contains invalid values")

        norm = np.linalg.norm(query_embedding)

        if norm == 0:
            raise ValueError("Query embedding cannot be zero")

        query_embedding = query_embedding / norm

        with self._lock:
            if self.index.ntotal == 0:
                return []

            # Do not ask FAISS for more results than exist in the index
            k = min(top_k, self.index.ntotal)

            scores, indices = self.index.search(
                np.ascontiguousarray(query_embedding),
                k
            )

            results = []

            # zip() pairs each score with its matching FAISS row index
            for score, idx in zip(scores[0], indices[0]):
                if idx == -1:
                    continue

                results.append({
                    "similarity": float(score),
                    "metadata": self.metadata[idx]
                })

            return results

    def _save_unlocked(self):
        """Write index.faiss and atomically replace metadata.json (caller must hold self._lock)."""
        faiss.write_index(
            self.index,
            self.index_path
        )

        # Write to a temp file first, then os.replace() so metadata.json is never half-written
        temp_path = self.metadata_path + ".tmp"

        with open(temp_path, "w") as file:
            json.dump(self.metadata, file, indent=4)

        os.replace(temp_path, self.metadata_path)

    def save(self):
        """Thread-safe wrapper to persist the FAISS index and metadata to disk."""
        with self._lock:
            self._save_unlocked()

    def load(self):
        """Load existing index.faiss and metadata.json from disk if present."""
        with self._lock:
            if os.path.exists(self.index_path):
                self.index = faiss.read_index(self.index_path)

            if os.path.exists(self.metadata_path):
                with open(self.metadata_path, "r") as file:
                    self.metadata = json.load(file)

            if self.index.ntotal != len(self.metadata):
                raise ValueError(
                    "FAISS index and metadata are inconsistent"
                )
