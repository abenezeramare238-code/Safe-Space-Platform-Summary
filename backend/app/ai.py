import json, os, uuid, pathlib
from typing import Literal
import httpx
from fastapi import APIRouter, HTTPException, Request, UploadFile
from pydantic import BaseModel, Field

router = APIRouter(prefix="/reports/ai")
BASE = "https://api.addisassistant.com/api/v1"
LAW = pathlib.Path(__file__).parent.parent / "law.json"
DANGER = ["kill", "knife", "gun", "bleeding", "in danger", "ሊገድ", "ገደለ", "ቢላ", "ሽጉጥ", "አደጋ"]
RULES = ("You help women in Ethiopia facing abuse. Reply in simple words. Never give a final legal judgment, "
         "never blame her, never push reconciliation. Use ONLY the law entries below for legal points; if they do not "
         "cover it, say you are not sure. Say what type of violence it may be and ask if she wants to report.\n")

def call(path, **kw):
    from .main import limit
    key = os.environ.get("ADDIS_API_KEY")
    if not key: raise HTTPException(503, "Advisor unavailable")
    limit("ai:all", 500, 3600)
    try:
        r = httpx.post(BASE + path, headers={"x-api-key": key}, timeout=60, **kw)
        r.raise_for_status()
        body = r.json()
        return body.get("data", body)
    except (httpx.HTTPError, ValueError): raise HTTPException(502, "Advisor unavailable")

class Ask(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    language: Literal["am", "en"]
class Say(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    language: Literal["am", "sid"]

def generate(language, system, text):
    out = call("/chat_generate", json={"prompt": text, "target_language": "am", "system": system +
               ("Answer in English." if language == "en" else "Answer in Amharic.")})
    if not out.get("response_text"): raise HTTPException(502, "Advisor unavailable")
    return out["response_text"]

@router.post("/chat")
def chat(b: Ask, req: Request):
    from .main import limit
    limit(f"chat:{req.client.host}", 40)
    danger = any(w in b.text.lower() for w in DANGER)
    law = [e for e in json.loads(LAW.read_text("utf-8")) if e.get("reviewed_by")]
    try: reply = generate(b.language, RULES + "LAW ENTRIES: " + json.dumps(law, ensure_ascii=False) + "\n", b.text)
    except HTTPException:
        if not danger: raise
        reply = ""
    return {"reply": reply, "danger": danger}

@router.post("/summary")
def summary(b: Ask, req: Request):
    from .main import limit
    limit(f"sum:{req.client.host}", 20)
    return {"summary": generate(b.language, "Summarize her account as a short factual report in her own meaning. Add nothing. ", b.text)}

@router.post("/transcribe")
def transcribe(audio: UploadFile, language: Literal["am", "sid", "en"], req: Request):
    from .main import limit
    limit(f"stt:{req.client.host}", 30)
    data = audio.file.read(5_000_001)
    if len(data) > 5_000_000: raise HTTPException(413, "Recording too long")
    out = call("/scribe/transcribe", params={"language": language, "request_id": uuid.uuid4().hex},
               files={"audio": ("a.m4a", data, "audio/mp4")})
    return {"text": out.get("text", "")}

@router.post("/speech")
def speech(b: Say, req: Request):
    from .main import limit
    limit(f"tts:{req.client.host}", 30)
    voice = os.environ.get("VOICE_AM", "am-hamen") if b.language == "am" else os.environ.get("VOICE_SID", "sid-tigist")
    out = call("/voice/generations", json={"text": b.text, "voice_id": voice, "language": b.language,
               "output_format": "mp3_44100", "client_request_id": uuid.uuid4().hex})
    return {"audio_url": out.get("audio_url")}
