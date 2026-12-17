import os
import re
import io
import tempfile
import json
import mimetypes
import urllib.request
from pathlib import Path
from typing import Optional
from fastapi import FastAPI, UploadFile, File, Header, HTTPException
from fastapi.responses import JSONResponse
from PIL import Image, ImageSequence, ImageDraw, ImageFont
import pytesseract
from pytesseract import Output
import ocrmypdf
from pypdf import PdfReader

app = FastAPI(title="Danial Private OCR Worker", docs_url=None, redoc_url=None, openapi_url=None)
MAX_BYTES = int(os.getenv("OCR_MAX_BYTES", str(40 * 1024 * 1024)))
MAX_PAGES = int(os.getenv("OCR_MAX_PAGES", "80"))
MAX_IMAGE_PIXELS = int(os.getenv("OCR_MAX_IMAGE_PIXELS", str(40_000_000)))
TOKEN = os.getenv("OCR_WORKER_TOKEN", "")
# External OCR is deliberately opt-in. Client documents stay on this worker by default.
FARSIHOOSH_ENABLED = os.getenv("FARSIHOOSH_ENABLED", "false").strip().lower() in {"1", "true", "yes", "on"}
FARSIHOOSH_API_KEY = os.getenv("FARSIHOOSH_API_KEY", "")
FARSIHOOSH_MODEL = os.getenv("FARSIHOOSH_MODEL", "bina-0.4-koochik")
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS

def authorize(value: Optional[str]):
    if not TOKEN:
        raise HTTPException(status_code=503, detail="OCR worker token is not configured")
    if value != f"Bearer {TOKEN}":
        raise HTTPException(status_code=401, detail="Unauthorized")

def normalize_fa(text: str) -> str:
    table = str.maketrans({"ي":"ی", "ى":"ی", "ك":"ک", "ۀ":"ه", "ة":"ه", "ؤ":"و", "إ":"ا", "أ":"ا"})
    text = text.translate(table).replace("\u0640", "")
    text = re.sub(r"[\u200e\u200f\u202a-\u202e]", "", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" *\n *", "\n", text)
    return text.strip()

def farsihoosh_image_ocr(data: bytes, filename: str):
    """Use optional Persian OCR provider for supported small images; return None for local fallback."""
    if not FARSIHOOSH_ENABLED or not FARSIHOOSH_API_KEY or len(data) > 3 * 1024 * 1024:
        return None
    mime = mimetypes.guess_type(filename)[0] or "application/octet-stream"
    if mime not in {"image/jpeg", "image/png", "image/webp", "image/gif"}:
        return None
    boundary = "----DanialOCRBoundary7MA4YWxkTrZu0gW"
    header = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{Path(filename).name}"\r\n'
        f"Content-Type: {mime}\r\n\r\n"
    ).encode("utf-8")
    body = header + data + f"\r\n--{boundary}--\r\n".encode("utf-8")
    url = "https://farsihoosh.ir/api/ocr?model=" + FARSIHOOSH_MODEL
    req = urllib.request.Request(
        url, data=body, method="POST",
        headers={
            "Authorization": "Bearer " + FARSIHOOSH_API_KEY,
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=50) as response:
            payload = json.loads(response.read().decode("utf-8"))
        text = str(payload.get("text") or "").strip()
        return (text, payload.get("gen_ms")) if text else None
    except Exception:
        return None


def ocr_image_bytes(data: bytes, filename: str = "image.jpg"):
    provider_result = farsihoosh_image_ocr(data, filename)
    if provider_result:
        return provider_result[0], [], 1, "farsihoosh/" + FARSIHOOSH_MODEL
    try:
        im = Image.open(io.BytesIO(data))
        frame_count = int(getattr(im, "n_frames", 1) or 1)
        if frame_count > MAX_PAGES:
            raise HTTPException(status_code=413, detail="Image frame limit exceeded")
        width, height = im.size
        if width <= 0 or height <= 0 or width * height > MAX_IMAGE_PIXELS:
            raise HTTPException(status_code=413, detail="Image pixel limit exceeded")
        frames, confs = [], []
        for idx, frame in enumerate(ImageSequence.Iterator(im)):
            if idx >= MAX_PAGES:
                raise HTTPException(status_code=413, detail="Image frame limit exceeded")
            d = pytesseract.image_to_data(frame.convert("RGB"), lang="fas+eng",
                                          output_type=Output.DICT, config="--psm 3")
            words = []
            for i, word in enumerate(d.get("text", [])):
                word = (word or "").strip()
                if word:
                    words.append(word)
                    try:
                        confidence_value = float(d["conf"][i])
                        if confidence_value >= 0:
                            confs.append(confidence_value)
                    except (ValueError, TypeError, KeyError):
                        pass
            frames.append(" ".join(words))
        return "\n\n".join(frames), confs, len(frames), "tesseract"
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Image decode/OCR failed: {type(e).__name__}")



@app.get("/health")
def health():
    try:
        langs = pytesseract.get_languages(config="")
        sample = Image.new("RGB", (900, 180), "white")
        draw = ImageDraw.Draw(sample)
        draw.text((30, 45), "DANIAL OCR TEST 12345", fill="black", font=ImageFont.load_default(size=48))
        sample_text = pytesseract.image_to_string(sample, lang="eng", config="--psm 6").strip()
        self_test = "DANIAL" in sample_text.upper() and "12345" in sample_text
        normalization_test = normalize_fa("ي ك") == "ی ک"
        return {"status":"ok" if self_test and normalization_test and "fas" in langs and "eng" in langs else "degraded",
                "engine":"tesseract","tesseract_version":str(pytesseract.get_tesseract_version()),
                "languages":{"fas":"fas" in langs,"eng":"eng" in langs},
                "self_test":{"english_sample_passed":self_test,"persian_normalization_passed":normalization_test,
                             "persian_accuracy":"not_measured_by_health_probe","sample_ocr":sample_text},
                "provider":{"name":"farsihoosh","enabled":FARSIHOOSH_ENABLED,
                            "configured":bool(FARSIHOOSH_API_KEY),"used_by_default":False},
                "limits":{"max_bytes":MAX_BYTES,"max_pages":MAX_PAGES,"max_image_pixels":MAX_IMAGE_PIXELS},
                "pdf_engine":"ocrmypdf","authenticated":bool(TOKEN)}
    except Exception as e:
        return JSONResponse(status_code=503,content={"status":"degraded","error":type(e).__name__})

@app.post("/v1/ocr")
async def run_ocr(file: UploadFile = File(...), authorization: Optional[str] = Header(default=None)):
    authorize(authorization)
    name = Path(file.filename or "upload").name
    mime = (file.content_type or "").lower()
    data = await file.read(MAX_BYTES + 1)
    if not data: raise HTTPException(status_code=400,detail="Empty file")
    if len(data) > MAX_BYTES: raise HTTPException(status_code=413,detail="File exceeds configured size limit")
    if mime == "application/pdf" or name.lower().endswith(".pdf") or data[:5] == b"%PDF-":
        try:
            pdf_reader = PdfReader(io.BytesIO(data), strict=False)
            if pdf_reader.is_encrypted:
                raise HTTPException(status_code=422, detail="Encrypted PDFs are not supported")
            pdf_pages = len(pdf_reader.pages)
            if pdf_pages < 1:
                raise HTTPException(status_code=422, detail="PDF contains no pages")
            if pdf_pages > MAX_PAGES:
                raise HTTPException(status_code=413, detail="PDF page limit exceeded")
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=422, detail=f"PDF validation failed: {type(e).__name__}")
        with tempfile.TemporaryDirectory(prefix="danial-ocr-") as td:
            src,dst,sidecar = Path(td)/"source.pdf",Path(td)/"ocr.pdf",Path(td)/"sidecar.txt"
            src.write_bytes(data)
            try:
                ocrmypdf.ocr(str(src),str(dst),language=["fas","eng"],force_ocr=True,
                             deskew=True,rotate_pages=True,optimize=0,sidecar=str(sidecar),
                             jobs=2,progress_bar=False)
                raw = sidecar.read_text(encoding="utf-8",errors="replace")
                pages = pdf_pages
            except Exception as e:
                raise HTTPException(status_code=422,detail=f"PDF OCR failed: {type(e).__name__}")
        raw = raw.strip()
        return {"status":"completed" if raw else "needs_ocr","filename":name,
                "mime_type":mime or "application/pdf","pages":pages,"raw_text":raw,
                "normalized_text":normalize_fa(raw),"confidence":None,
                "confidence_note":"OCRmyPDF does not expose a calibrated aggregate confidence","engine":"tesseract+ocrmypdf"}
    raw,confs,pages,engine = ocr_image_bytes(data, name)
    confidence = round(sum(confs)/len(confs),2) if confs else None
    return {"status":"completed" if raw.strip() else "needs_ocr","filename":name,
            "mime_type":mime or "application/octet-stream","pages":pages,"raw_text":raw,
            "normalized_text":normalize_fa(raw),"confidence":confidence,"engine":engine,
            "confidence_scale":"Tesseract word confidence 0-100" if engine == "tesseract" else None}
