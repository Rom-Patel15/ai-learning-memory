import cv2
import numpy as np
import re


def _safe_ratio(mask: np.ndarray) -> float:
    total = float(mask.size)
    if total <= 0:
        return 0.0
    return float(np.count_nonzero(mask)) / total


def _dominant_background_color_name(image_bgr: np.ndarray) -> str:
    # Approximate background by looking at border pixels.
    h, w = image_bgr.shape[:2]
    edge = max(4, min(h, w) // 18)

    top = image_bgr[:edge, :, :]
    bottom = image_bgr[h - edge :, :, :]
    left = image_bgr[:, :edge, :]
    right = image_bgr[:, w - edge :, :]
    border = np.concatenate([
        top.reshape(-1, 3),
        bottom.reshape(-1, 3),
        left.reshape(-1, 3),
        right.reshape(-1, 3),
    ])

    hsv = cv2.cvtColor(border.reshape(-1, 1, 3), cv2.COLOR_BGR2HSV).reshape(-1, 3)
    hch = hsv[:, 0]
    sat = hsv[:, 1]
    val = hsv[:, 2]

    # Low saturation: black/white/gray style backgrounds.
    if float(np.mean(sat)) < 35:
        if float(np.mean(val)) > 180:
            return "white"
        if float(np.mean(val)) < 75:
            return "black"
        return "gray"

    # Basic hue buckets.
    mean_h = float(np.mean(hch))
    if 90 <= mean_h <= 130:
        return "blue"
    if 35 <= mean_h < 90:
        return "green"
    if mean_h < 15 or mean_h > 165:
        return "red"
    if 15 <= mean_h < 35:
        return "yellow"
    return "mixed"


def _face_count(image_bgr: np.ndarray) -> int:
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
    cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    faces = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(40, 40))
    return int(len(faces))


def _color_hist_feature(image_bgr: np.ndarray) -> list[float]:
    hsv = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2HSV)
    hist = cv2.calcHist([hsv], [0, 1], None, [16, 8], [0, 180, 0, 256])
    hist = cv2.normalize(hist, hist).flatten().astype(np.float32)
    return hist.tolist()


def _texture_level(gray: np.ndarray) -> str:
    lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    if lap_var < 35:
        return "smooth"
    if lap_var < 120:
        return "moderate detail"
    return "high detail"


def _orientation(h: int, w: int) -> str:
    ratio = float(w) / max(1.0, float(h))
    if ratio > 1.2:
        return "landscape"
    if ratio < 0.83:
        return "portrait"
    return "square-ish"


def _rectangular_block_count(gray: np.ndarray) -> int:
    edges = cv2.Canny(gray, 60, 180)
    contours, _ = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    count = 0
    for c in contours:
        area = cv2.contourArea(c)
        if area < 500:
            continue
        peri = cv2.arcLength(c, True)
        approx = cv2.approxPolyDP(c, 0.03 * peri, True)
        if len(approx) == 4:
            x, y, w, h = cv2.boundingRect(approx)
            if w > 40 and h > 20:
                count += 1
    return count


def _extract_keywords(ocr_text: str) -> list[str]:
    words = re.findall(r"[a-zA-Z]{3,}", (ocr_text or "").lower())
    stop = {
        "the", "and", "for", "with", "that", "this", "from", "into", "using", "data",
        "image", "input", "output", "model", "system", "method", "based", "class", "label",
        "are", "was", "were", "has", "have", "had", "its", "their", "your", "into", "over",
    }
    freq = {}
    for w in words:
        if w in stop:
            continue
        freq[w] = freq.get(w, 0) + 1
    ranked = sorted(freq.items(), key=lambda kv: (-kv[1], kv[0]))
    return [k for k, _ in ranked[:6]]


def _infer_image_kind(ocr_text: str, rect_count: int) -> str:
    text = (ocr_text or "").lower()
    workflow_terms = {
        "workflow", "pipeline", "process", "step", "encoder", "decoder", "classification",
        "dataset", "preprocessing", "augmentation", "output", "feature", "module",
    }
    chart_terms = {"axis", "plot", "graph", "chart", "x", "y", "bar", "line"}

    workflow_hits = sum(1 for t in workflow_terms if t in text)
    chart_hits = sum(1 for t in chart_terms if t in text)

    if workflow_hits >= 2 or (workflow_hits >= 1 and rect_count >= 5):
        return "workflow"
    if chart_hits >= 2:
        return "chart"
    if len(text.split()) > 40:
        return "text-heavy"
    return "photo"


def analyze_image(image_path: str, ocr_text: str = "") -> dict:
    image = cv2.imread(image_path)
    if image is None:
        raise RuntimeError(f"Could not read image at path: {image_path}")

    h, w = image.shape[:2]
    bg_color = _dominant_background_color_name(image)
    face_count = _face_count(image)

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    brightness = float(np.mean(gray))
    if brightness > 170:
        tone = "bright"
    elif brightness < 85:
        tone = "dark"
    else:
        tone = "balanced"

    texture = _texture_level(gray)
    orient = _orientation(h, w)
    rect_count = _rectangular_block_count(gray)
    kind = _infer_image_kind(ocr_text, rect_count)
    key_terms = _extract_keywords(ocr_text)
    ocr_snippet = " ".join((ocr_text or "").split())[:90].strip()

    tags = [f"{bg_color} background", tone, orient, texture]
    if face_count > 0:
        tags.append("face")
        tags.append("portrait" if face_count == 1 else "group")
    if ocr_snippet:
        tags.append("contains text")

    if face_count > 0:
        summary = (
            f"This image looks like a {orient} portrait with a {bg_color} background. "
            f"I can detect {face_count} face{'s' if face_count != 1 else ''}, with {tone} lighting and {texture} details."
        )
    elif kind == "workflow":
        term_text = ", ".join(key_terms[:4]) if key_terms else "multiple processing stages"
        summary = (
            f"This appears to be a workflow diagram showing a step-by-step pipeline. "
            f"It contains around {rect_count} connected blocks, and the content suggests topics like {term_text}. "
            f"The overall layout is {orient} with a {bg_color} background."
        )
    elif kind == "chart":
        term_text = ", ".join(key_terms[:4]) if key_terms else "quantitative trends"
        summary = (
            f"This looks like a chart or graph-style visual focused on {term_text}. "
            f"The image is {orient}, has {tone} lighting, and appears {texture}."
        )
    elif kind == "text-heavy":
        summary = (
            f"This is a text-heavy visual in {orient} layout with a {bg_color} background. "
            f"It has {tone} lighting and {texture} details."
        )
    else:
        summary = (
            f"This looks like a {orient} photo with a {bg_color} background, "
            f"{tone} lighting, and {texture} details."
        )

    if ocr_snippet:
        summary += f" Key visible text: '{ocr_snippet}'."

    return {
        "summary": summary,
        "tags": tags,
        "face_count": face_count,
        "feature": _color_hist_feature(image),
        "background_color": bg_color,
    }


def cosine_similarity(a: list[float], b: list[float]) -> float:
    va = np.array(a, dtype=np.float32)
    vb = np.array(b, dtype=np.float32)

    denom = float(np.linalg.norm(va) * np.linalg.norm(vb))
    if denom <= 0:
        return 0.0

    sim = float(np.dot(va, vb) / denom)
    return max(0.0, min(1.0, sim))
