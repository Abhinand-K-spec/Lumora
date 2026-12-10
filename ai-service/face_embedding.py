import threading
import cv2
import numpy as np


class FaceEmbedding:
    """Generates a 512-dimensional face embedding vector using ArcFace ONNX."""

    def __init__(self, model_path):
        # Mutex lock because OpenCV's DNN net is not thread-safe for concurrent
        # setInput() + forward() calls across FastAPI worker threads.
        self._lock = threading.Lock()
        self.model = cv2.dnn.readNetFromONNX(model_path)

        print("ArcFace model loaded successfully")

    def extract_embedding(self, aligned_face):
        """
        Convert an aligned 112x112 BGR face image into a unit-length (L2-normalized)
        512-element float32 vector (similar to Float32Array(512) in JS).
        """
        if aligned_face is None:
            raise ValueError("Aligned face is empty")

        if aligned_face.shape[:2] != (112, 112):
            raise ValueError("Expected a 112x112 face")

        # Prepare tensor matching models/config.json:
        # NCHW layout, 112x112, swapRB=True (BGR -> RGB), no mean/scale normalization.
        blob = cv2.dnn.blobFromImage(
            aligned_face,
            scalefactor=1.0,
            size=(112, 112),
            mean=(0, 0, 0),
            swapRB=True,
            crop=False
        )

        # Run forward pass through the neural network under lock
        with self._lock:
            self.model.setInput(blob)
            embedding = self.model.forward().flatten()

        # L2-normalize the vector so its length is 1.0.
        # With unit vectors, dot product == cosine similarity.
        norm = np.linalg.norm(embedding)

        if norm == 0:
            raise ValueError("Invalid zero embedding")

        embedding = embedding / norm

        return embedding.astype(np.float32)
