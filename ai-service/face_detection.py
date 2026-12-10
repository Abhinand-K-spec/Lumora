import threading
import cv2


class FaceDetector:
    """Wrapper around OpenCV's YuNet ONNX face detector."""

    def __init__(self, model_path):
        # Mutex lock (like a JS async mutex) so concurrent requests don't
        # overwrite setInputSize() on the shared detector instance at the same time.
        self._lock = threading.Lock()

        # Load the YuNet face detection model with default input size (300x300),
        # confidence threshold 0.65, NMS threshold 0.3, and max 5000 faces.
        self.detector = cv2.FaceDetectorYN.create(
            model_path,
            "",
            (300, 300),
            0.65,
            0.3,
            5000
        )

    def detect_faces(self, image):
        """
        Detect all faces in a BGR image (NumPy 3D array: height x width x 3).
        Returns a list/array of faces, where each face has 15 numbers:
        [x, y, w, h, left_eye_x, left_eye_y, ..., right_mouth_y, confidence].
        """
        if image is None or image.size == 0:
            raise ValueError("Input image is empty")

        # image.shape[:2] slices the first 2 elements of (height, width, channels)
        height, width = image.shape[:2]

        # Acquire lock before mutating detector input size and running inference
        with self._lock:
            self.detector.setInputSize((width, height))
            # "_" ignores the return status flag; "faces" holds the detections
            _, faces = self.detector.detect(image)

        # In Python, "None" is equivalent to null in JS
        if faces is None:
            return []

        return faces
