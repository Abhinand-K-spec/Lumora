import numpy as np


def cosine_similarity(embedding_a, embedding_b):
    """
    Compute cosine similarity (-1.0 to 1.0) between two 512-dim face vectors.
    Higher values mean more likely to be the same person.
    """
    # Convert inputs into 32-bit float NumPy arrays
    embedding_a = np.asarray(embedding_a, dtype=np.float32)
    embedding_b = np.asarray(embedding_b, dtype=np.float32)

    # Validate dimensions (must be 1D arrays of length 512)
    if embedding_a.shape != (512,) or embedding_b.shape != (512,):
        raise ValueError("Both embeddings must have 512 dimensions")

    # Calculate vector magnitudes (L2 norms)
    norm_a = np.linalg.norm(embedding_a)
    norm_b = np.linalg.norm(embedding_b)

    if norm_a == 0 or norm_b == 0:
        raise ValueError("Cannot compare zero embeddings")

    # Cosine similarity = (A · B) / (||A|| * ||B||)
    similarity = np.dot(embedding_a, embedding_b) / (
        norm_a * norm_b
    )

    # Cast from numpy.float32 to native Python float (JSON-serializable)
    return float(similarity)
