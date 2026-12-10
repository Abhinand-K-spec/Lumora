import cv2
import numpy as np

from face_detection import FaceDetector
from face_cropping import crop_face
from face_alignment import align_face
from face_embedding import FaceEmbedding


class FacePipeline:
    """
    End-to-end face processing pipeline for a single image:
    Image -> Detect faces (YuNet) -> Align to 112x112 -> Extract 512-dim embedding (ArcFace).
    """

    def __init__(self, detection_model, recognition_model):
        self.face_detector = FaceDetector(detection_model)
        self.face_embedding = FaceEmbedding(recognition_model)

    def process_image(self, image_path, debug=False):
        """Read an image from a file path on disk and process all faces in it."""
        image = cv2.imread(image_path)

        if image is None:
            raise ValueError(f"Cannot read image: {image_path}")

        return self.process_image_array(image, debug=debug)

    def process_image_bytes(self, image_bytes, debug=False):
        """
        Decode raw uploaded image bytes (like a Node Buffer) in memory
        without writing a temporary file to disk.
        """
        if not image_bytes:
            raise ValueError("Input image bytes are empty")

        # Wrap raw bytes as a uint8 array and decode into a BGR image matrix
        buffer = np.frombuffer(image_bytes, dtype=np.uint8)
        image = cv2.imdecode(buffer, cv2.IMREAD_COLOR)

        if image is None:
            raise ValueError("Cannot decode image bytes")

        return self.process_image_array(image, debug=debug)

    def process_image_array(self, image, debug=False):
        """Detect, align, and embed every face found in an already-decoded image."""
        if image is None or image.size == 0:
            raise ValueError("Input image is empty")

        # Step 1: Detect all faces in the image
        faces = self.face_detector.detect_faces(image)

        results = []

        # Step 2: Process each detected face (enumerate gives index + item, like .map((face, index) => ...))
        for index, face in enumerate(faces):

            try:
                # Indices 4..13 contain 5 (x, y) landmark pairs; reshape(5, 2) turns 10 numbers into 5x2 points
                landmarks = face[4:14].reshape(5, 2)

                # Only save cropped debug images if debug=True
                if debug:
                    cropped_face = crop_face(image, face)
                    if cropped_face.size > 0:
                        cv2.imwrite(
                            f"cropped_face_{index + 1}.jpg",
                            cropped_face
                        )

                # Step 3: Align face using landmarks from the original image coordinates
                aligned_face = align_face(image, landmarks)

                if aligned_face is None:
                    continue

                # Step 4: Generate 512-dim normalized ArcFace embedding
                embedding = self.face_embedding.extract_embedding(
                    aligned_face
                )

                # Append a dictionary (Python's equivalent of a JS plain object)
                results.append({
                    "face_id": index + 1,
                    "bounding_box": face[:4].tolist(),
                    "confidence": float(face[14]),
                    "embedding": embedding,
                    "aligned_face": aligned_face
                })

            except (ValueError, cv2.error) as error:
                # Skip a single bad face without failing the whole photo
                print(f"Face {index + 1} processing failed: {error}")

        return results
