from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from ai_service import analyze_email
from gmail_service import (
    get_email_detail,
    list_inbox_emails,
    mark_email_as_read,
    send_email_reply,
)

app = FastAPI(title="Personal AI Assistant API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ReplyRequest(BaseModel):
    to: str
    subject: str
    body: str
    thread_id: str = ""
    message_id_header: str = ""


@app.get("/")
def health_check():
    return {"status": "ok", "message": "AI Assistant Backend is running"}


@app.get("/api/emails")
def fetch_emails(max_results: int = 15):
    try:
        emails = list_inbox_emails(max_results=max_results)
        return {"count": len(emails), "emails": emails}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/emails/{message_id}")
def fetch_single_email(message_id: str):
    try:
        return get_email_detail(message_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/emails/reply")
def reply_to_email(req: ReplyRequest):
    try:
        return send_email_reply(
            to_email=req.to,
            subject=req.subject,
            body=req.body,
            thread_id=req.thread_id,
            message_id_header=req.message_id_header,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/emails/{message_id}/read")
def mark_as_read(message_id: str):
    try:
        return mark_email_as_read(message_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/emails/{message_id}/ai-analyze")
def ai_analyze_email(message_id: str):
    try:
        email = get_email_detail(message_id)
        analysis = analyze_email(
            sender=email["sender"],
            subject=email["subject"],
            body=email["body"],
        )
        return {"id": message_id, **analysis}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))