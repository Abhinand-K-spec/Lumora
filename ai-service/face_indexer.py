import threading
import numpy as np

from face_pipeline import FacePipeline
from face_index import FaceIndex


class EventFaceIndexer:
    """
    Coordinates face indexing and guest selfie search across multiple events.
    Manages one FaceIndex per event_id and caches them in memory.
    """

    def __init__(
        self,
        detection_model,
        recognition_model,
        storage_dir="face_indexes"
    ):
        # Initialize the shared detection + embedding pipeline once
        self.pipeline = FacePipeline(
            detection_model,
            recognition_model
        )

        self.storage_dir = storage_dir

        # In-memory cache: { event_id: FaceIndex } (like a JS Map/Record)
        self.event_indexes = {}
        self._indexes_lock = threading.Lock()

    def get_event_index(self, event_id):
        """Return cached FaceIndex for event_id, or load/create it from disk."""
        with self._indexes_lock:
            if event_id not in self.event_indexes:
                self.event_indexes[event_id] = FaceIndex(
                    event_id,
                    storage_dir=self.storage_dir
                )

            return self.event_indexes[event_id]

    def _index_faces(self, event_index, event_id, photo_id, faces):
        """Shared helper that builds embeddings + metadata and saves them to FAISS."""
        if not faces:
            return {
                "event_id": event_id,
                "photo_id": photo_id,
                "faces_detected": 0,
                "faces_indexed": 0
            }

        # Stack list of (512,) vectors into a 2D (num_faces, 512) matrix
        embeddings = np.stack([
            face["embedding"]
            for face in faces
        ])

        # Build JSON-serializable metadata for every detected face
        metadata = [
            {
                "event_id": event_id,
                "photo_id": photo_id,
                "face_id": str(face["face_id"]),
                "bounding_box": [
                    float(value)
                    for value in face["bounding_box"]
                ],
                "confidence": face["confidence"]
            }
            for face in faces
        ]

        # Store embeddings and metadata in FAISS + metadata.json
        event_index.add_faces(
            embeddings,
            metadata
        )

        return {
            "event_id": event_id,
            "photo_id": photo_id,
            "faces_detected": len(faces),
            "faces_indexed": len(embeddings)
        }

    def index_photo(self, event_id, photo_id, image_path):
        """Index all faces from a photo file path on disk (skips if photo_id already indexed)."""
        event_index = self.get_event_index(event_id)

        if event_index.has_photo(photo_id):
            return {
                "event_id": event_id,
                "photo_id": photo_id,
                "faces_detected": 0,
                "faces_indexed": 0,
                "already_indexed": True
            }

        faces = self.pipeline.process_image(image_path)
        return self._index_faces(event_index, event_id, photo_id, faces)

    def index_photo_bytes(self, event_id, photo_id, image_bytes):
        """Index all faces from raw uploaded image bytes (used by FastAPI endpoint)."""
        event_index = self.get_event_index(event_id)

        if event_index.has_photo(photo_id):
            return {
                "event_id": event_id,
                "photo_id": photo_id,
                "faces_detected": 0,
                "faces_indexed": 0,
                "already_indexed": True
            }

        faces = self.pipeline.process_image_bytes(image_bytes)
        return self._index_faces(event_index, event_id, photo_id, faces)

    def _search_faces(
        self,
        event_id,
        faces,
        top_k=20,
        similarity_threshold=0.40
    ):
        """
        Validate that the selfie has exactly 1 face, search the event's FAISS index,
        filter out matches below similarity_threshold, deduplicate by photo_id,
        and return matches sorted highest-similarity first.
        """
        if len(faces) == 0:
            raise ValueError("No face detected in the guest selfie")

        if len(faces) > 1:
            raise ValueError(
                "Please upload a selfie containing only one face"
            )

        query_embedding = faces[0]["embedding"]
        event_index = self.get_event_index(event_id)

        if event_index.index.ntotal == 0:
            return {
                "event_id": event_id,
                "matches": [],
                "message": "No faces have been indexed for this event"
            }

        # Search across all indexed faces so we can group by photo_id afterward
        results = event_index.search(
            query_embedding,
            top_k=event_index.index.ntotal
        )

        # Map of { photo_id: best_match } to avoid returning the same photo twice
        photo_matches = {}

        for result in results:

            similarity = result["similarity"]

            # Ignore low-confidence matches
            if similarity < similarity_threshold:
                continue

            metadata = result["metadata"]
            photo_id = metadata["photo_id"]

            # Keep only the highest-scoring face per photo
            if (
                photo_id not in photo_matches
                or similarity > photo_matches[photo_id]["similarity"]
            ):

                photo_matches[photo_id] = {
                    "photo_id": photo_id,
                    "similarity": similarity,
                    "matched_face": metadata
                }

        # Sort matched photos descending by similarity score (like JS .sort((a, b) => b.similarity - a.similarity))
        ranked_matches = sorted(
            photo_matches.values(),
            key=lambda item: item["similarity"],
            reverse=True
        )

        return {
            "event_id": event_id,
            "matches": ranked_matches[:top_k]
        }

    def search_guest_selfie(
        self,
        event_id,
        selfie_path,
        top_k=20,
        similarity_threshold=0.40
    ):
        """Search an event's indexed photos using a selfie file path on disk."""
        faces = self.pipeline.process_image(selfie_path)
        return self._search_faces(
            event_id,
            faces,
            top_k=top_k,
            similarity_threshold=similarity_threshold
        )

    def search_guest_selfie_bytes(
        self,
        event_id,
        selfie_bytes,
        top_k=20,
        similarity_threshold=0.40
    ):
        """Search an event's indexed photos using raw selfie bytes (used by FastAPI endpoint)."""
        faces = self.pipeline.process_image_bytes(selfie_bytes)
        return self._search_faces(
            event_id,
            faces,
            top_k=top_k,
            similarity_threshold=similarity_threshold
        )
