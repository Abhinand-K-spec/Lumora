import cv2

image = cv2.imread("test1.jpg");

if image is None:
    print("Image not found")
    exit();

gray = cv2.cvtColor(
    image,
    cv2.COLOR_BGR2GRAY
)

face_cascade = cv2.CascadeClassifier(
    cv2.data.haarcascades+
    "haarcascade_frontalface_default.xml"
)

print("Cascade loaded:", not face_cascade.empty())



faces = face_cascade.detectMultiScale(
    gray,
    scaleFactor=1.1,
    minNeighbors = 8,
    minSize=(80,80)
)


for (x, y, w, h) in faces:

    cv2.rectangle(
        image,
        (x, y),
        (x+w, y+h),
        (0, 255, 0),
        2
    )

print("Total faces detected:", len(faces))

cv2.imwrite("detected_faces.jpg", image)

print("Face detection completed!")