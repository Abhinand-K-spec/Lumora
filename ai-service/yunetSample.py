import cv2

model_path = "models/face_detection_yunet_2023mar.onnx"

face_detector = cv2.FaceDetectorYN.create(
    model_path,
    "",
    (320,320),
    0.65,
    0.3,
    5000
)

image = cv2.imread("test1.jpg")


if image is None:
    raise ValueError('Image not found')


height,width,_= image.shape

face_detector.setInputSize((width,height))
_,faces = face_detector.detect(image)
print(_)

if faces is not None:

    for face in faces:
        x,y,w,h = face[:4]

        x = int(x)
        y = int(y)
        w = int(w)
        h = int(h)

        cv2.rectangle(
            image,
            (x,y),
            (x+w,y+h),
            (0,255,0),
            2
        )
cv2.imwrite('detected_face.jpg',image)
print(len(faces))