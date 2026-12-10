import cv2
import numpy as np


# Standard ArcFace 112x112 target coordinates for the 5 facial landmarks.
# Aligning every face to these exact pixel positions is required so ArcFace
# compares eyes, nose, and mouth at consistent locations.
REFERENCE_LANDMARKS = np.array([
    [38.2946, 51.6963],  # Left eye
    [73.5318, 51.5014],  # Right eye
    [56.0252, 71.7366],  # Nose
    [41.5493, 92.3655],  # Left mouth
    [70.7299, 92.2041]   # Right mouth
], dtype=np.float32)


def align_face(image, landmarks):
    """
    Rotate, scale, and shift a face into a straight 112x112 image using
    its 5 facial landmarks (eyes, nose, mouth corners).
    """
    # Ensure landmarks are a 32-bit float NumPy array (required by OpenCV)
    landmarks = np.asarray(landmarks, dtype=np.float32)

    # Compute the 2x3 affine transformation matrix (rotation + scale + translation)
    matrix, _inliers = cv2.estimateAffinePartial2D(
        landmarks,
        REFERENCE_LANDMARKS,
        method=cv2.LMEDS
    )

    if matrix is None:
        raise ValueError("Face alignment failed")

    # Apply the affine transform to produce the aligned 112x112 face image
    aligned_face = cv2.warpAffine(
        image,
        matrix,
        (112, 112),
        borderValue=0
    )

    return aligned_face
