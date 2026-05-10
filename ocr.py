"""
ocr.py — Phase 2: Image OCR
Extracts text from image files using OpenCV + Tesseract.
"""

import cv2
import pytesseract

try:
    from rapidocr_onnxruntime import RapidOCR
except Exception:  # pragma: no cover - optional dependency
    RapidOCR = None

pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

_rapid_ocr = None


def _get_rapid_ocr():
    global _rapid_ocr
    if _rapid_ocr is None and RapidOCR is not None:
        try:
            _rapid_ocr = RapidOCR()
        except Exception:
            _rapid_ocr = False
    return _rapid_ocr if _rapid_ocr not in (None, False) else None


def _ocr_with_rapidocr(image_path: str) -> tuple[str, list]:
    engine = _get_rapid_ocr()
    if engine is None:
        return "", []

    try:
        result, _ = engine(image_path)
    except Exception:
        return "", []

    if not result:
        return "", []

    texts = []
    boxes = []
    for item in result:
        if len(item) < 2:
            continue
        box, text = item[0], str(item[1]).strip()
        if not text or len(text) < 1:
            continue
        texts.append(text)

        try:
            xs = [point[0] for point in box]
            ys = [point[1] for point in box]
            x = int(min(xs))
            y = int(min(ys))
            w = int(max(xs) - min(xs))
            h = int(max(ys) - min(ys))
        except Exception:
            continue

        boxes.append({"text": text, "x": x, "y": y, "w": w, "h": h})

    return " ".join(texts).strip(), boxes


def _normalize_text(text: str) -> str:
    return " ".join((text or "").split()).strip()


def _enhance_for_ocr(image):
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    gray = cv2.bilateralFilter(gray, 9, 75, 75)
    thresh = cv2.adaptiveThreshold(
        gray,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        31,
        11,
    )
    return gray, thresh


def extract_text_from_image(image_path: str) -> str:
    """
    Extract text from an image file using OCR.

    Steps:
        1. Read image from disk using OpenCV
        2. Convert to grayscale
        3. Apply binary thresholding (improves OCR accuracy)
        4. Run Tesseract OCR on the processed image
        5. Return the extracted text string

    Args:
        image_path: Absolute or relative path to the image file (jpg/png).

    Returns:
        Extracted text as a string. Returns empty string if no text found.

    Raises:
        FileNotFoundError: If the image file does not exist.
        RuntimeError: If OpenCV fails to read the image.
    """
    # Step 1 — Read image from disk
    image = cv2.imread(image_path)
    if image is None:
        raise RuntimeError(f"Could not read image at path: {image_path}")

    gray, threshold = _enhance_for_ocr(image)

    # Step 4 — Run Tesseract OCR first, then fall back to RapidOCR if needed.
    try:
        extracted_text = pytesseract.image_to_string(threshold, lang="eng")
        cleaned = _normalize_text(extracted_text)
        if cleaned:
            return cleaned
    except pytesseract.TesseractNotFoundError:
        pass
    except Exception:
        pass

    rapid_text, _ = _ocr_with_rapidocr(image_path)
    return _normalize_text(rapid_text)


def extract_text_with_boxes(image_path: str) -> list:
    """
    Extract text elements along with bounding box coordinates from an image.

    Args:
        image_path: Path to the image file.

    Returns:
        List of dictionaries containing 'text', 'x', 'y', 'w', 'h'.
    """
    image = cv2.imread(image_path)
    if image is None:
        raise RuntimeError(f"Could not read image at path: {image_path}")

    gray, threshold = _enhance_for_ocr(image)

    # Use Output.DICT to get detailed structural data including bounding boxes
    try:
        data = pytesseract.image_to_data(threshold, lang="eng", output_type=pytesseract.Output.DICT)
        results = []

        for i in range(len(data['text'])):
            text = data['text'][i].strip()

            if not text or len(text) < 2:
                continue

            results.append({
                "text": text,
                "x": data['left'][i],
                "y": data['top'][i],
                "w": data['width'][i],
                "h": data['height'][i]
            })

        if results:
            return results
    except pytesseract.TesseractNotFoundError:
        pass
    except Exception:
        pass

    rapid_text, rapid_boxes = _ocr_with_rapidocr(image_path)
    if rapid_boxes:
        return rapid_boxes

    # Preserve extracted text even when no boxes are available.
    if rapid_text:
        return [{"text": rapid_text, "x": 0, "y": 0, "w": image.shape[1], "h": image.shape[0]}]

    return []


# ---------------------------------------------------------------------------
# Quick standalone test — run: python ocr.py <path-to-image>
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    import sys

    if len(sys.argv) < 2:
        print("Usage: python ocr.py <image_path>")
        sys.exit(1)

    path = sys.argv[1]
    print(f"Processing: {path}\n")

    text = extract_text_from_image(path)
    boxes = extract_text_with_boxes(path)

    if text:
        print("--- Extracted Raw Text ---")
        print(text)
        print("\n--- Extracted Bounding Boxes (First 5) ---")
        import json
        for box in boxes[:5]:
            print(json.dumps(box))
        if len(boxes) > 5:
            print(f"... and {len(boxes) - 5} more items.")
        print("--------------------------")
    else:
        print("No text found in image.")
