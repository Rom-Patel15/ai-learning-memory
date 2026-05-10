"""
pdf_utils.py — Phase 2: PDF Text Extraction
Extracts text from PDF files using pdfplumber.
"""

import pdfplumber


def extract_text_from_pdf(pdf_path: str) -> str:
    """
    Extract all text from a PDF file.

    Steps:
        1. Open the PDF file using pdfplumber
        2. Loop through every page in the document
        3. Extract text from each page (returns None if page has no text)
        4. Combine all page texts into one string, separated by newlines
        5. Return the cleaned, combined text

    Args:
        pdf_path: Absolute or relative path to the PDF file.

    Returns:
        Full extracted text as a single string.
        Returns empty string if PDF has no extractable text (e.g. scanned image PDF).

    Raises:
        FileNotFoundError: If the PDF file does not exist.
        pdfplumber.exceptions.PdfminerException: If the file is not a valid PDF.
    """
    all_text = []

    with pdfplumber.open(pdf_path) as pdf:
        # Step 2 — Loop through every page
        for page_number, page in enumerate(pdf.pages, start=1):

            # Step 3 — Extract text (returns None if page has no text layer)
            page_text = page.extract_text()

            if page_text:
                all_text.append(page_text)
            else:
                # Page exists but has no extractable text (e.g. scanned image)
                print(f"[PDF] Page {page_number}: no text layer found (may need OCR)")

    # Step 4 — Join all page texts with double newline between pages
    combined = "\n\n".join(all_text)

    # Step 5 — Return cleaned text
    return combined.strip()


# ---------------------------------------------------------------------------
# Quick standalone test — run: python pdf_utils.py <path-to-pdf>
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    import sys

    if len(sys.argv) < 2:
        print("Usage: python pdf_utils.py <pdf_path>")
        sys.exit(1)

    path = sys.argv[1]
    print(f"Processing: {path}\n")

    text = extract_text_from_pdf(path)

    if text:
        print("─── Extracted Text ───────────────────────────────")
        print(text)
        print("──────────────────────────────────────────────────")
        print(f"\nTotal characters extracted: {len(text)}")
    else:
        print("No extractable text found in PDF.")
        print("This PDF may be image-based and require OCR.")
