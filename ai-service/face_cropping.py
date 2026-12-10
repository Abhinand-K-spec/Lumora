def crop_face(image, face, padding_ratio=0.25):
    """
    Crop a detected face bounding box from the image with extra padding.
    Used only for debugging/inspection; alignment uses the full image instead.
    """
    height, width = image.shape[:2]

    # Unpack the first 4 values [x, y, w, h] from the YuNet detection row
    x, y, w, h = face[:4]

    x = int(x)
    y = int(y)
    w = int(w)
    h = int(h)

    # Add 25% padding around the face box
    padding_x = int(w * padding_ratio)
    padding_y = int(h * padding_ratio)

    # Clamp coordinates so we never slice outside image boundaries
    x1 = max(0, x - padding_x)
    y1 = max(0, y - padding_y)

    x2 = min(width, x + w + padding_x)
    y2 = min(height, y + h + padding_y)

    # NumPy array slicing [row_start:row_end, col_start:col_end]
    cropped_face = image[y1:y2, x1:x2]

    return cropped_face
