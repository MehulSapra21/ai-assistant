import json
import os
from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel

load_dotenv()


class ReplyDrafts(BaseModel):
    short: str
    professional: str
    casual: str


class EmailAnalysis(BaseModel):
    summary: str
    priority: str  # "Urgent", "Normal", or "Low"
    drafts: ReplyDrafts


def analyze_email(sender: str, subject: str, body: str) -> dict:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY is missing from backend/.env")

    client = genai.Client(api_key=api_key)

    prompt = f"""
You are a personal AI email assistant. Analyze the following email and return:
1. A concise 1-2 sentence summary.
2. A priority level: strictly one of "Urgent", "Normal", or "Low".
3. Three ready-to-send reply drafts (short, professional, casual) written from the recipient's perspective. Do not include subject lines or placeholders like [Your Name] if avoidable.

From: {sender}
Subject: {subject}
Body:
{body[:4000]}
"""

    response = client.models.generate_content(
        model="gemini-3.8-flash",
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=EmailAnalysis,
        ),
    )

    return json.loads(response.text)