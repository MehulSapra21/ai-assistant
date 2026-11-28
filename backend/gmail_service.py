import base64
import os
import re
from email.mime.text import MIMEText
from html import unescape
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build

SCOPES = ["https://www.googleapis.com/auth/gmail.modify"]


def get_gmail_service():
    creds = None
    if os.path.exists("token.json"):
        creds = Credentials.from_authorized_user_file("token.json", SCOPES)

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            flow = InstalledAppFlow.from_client_secrets_file(
                "credentials.json", SCOPES
            )
            creds = flow.run_local_server(port=0)
        with open("token.json", "w") as token:
            token.write(creds.to_json())

    return build("gmail", "v1", credentials=creds)


def _decode_base64(data: str) -> str:
    if not data:
        return ""
    padded = data + "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(padded).decode("utf-8", errors="replace")


def _strip_html(html_text: str) -> str:
    text = re.sub(r"<(script|style).*?>.*?</\1>", "", html_text, flags=re.S | re.I)
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"</p>", "\n\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", "", text)
    text = unescape(text)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def _extract_body(payload: dict) -> str:
    if "body" in payload and payload["body"].get("data"):
        mime_type = payload.get("mimeType", "")
        decoded = _decode_base64(payload["body"]["data"])
        return _strip_html(decoded) if "html" in mime_type else decoded.strip()

    plain_text = ""
    html_text = ""

    def walk_parts(parts):
        nonlocal plain_text, html_text
        for part in parts:
            mime = part.get("mimeType", "")
            if part.get("parts"):
                walk_parts(part["parts"])
            elif mime == "text/plain" and part.get("body", {}).get("data"):
                plain_text += _decode_base64(part["body"]["data"])
            elif mime == "text/html" and part.get("body", {}).get("data"):
                html_text += _decode_base64(part["body"]["data"])

    walk_parts(payload.get("parts", []))

    if plain_text.strip():
        return plain_text.strip()
    if html_text.strip():
        return _strip_html(html_text)
    return "(No readable text content)"


def _get_header(headers: list, name: str, default: str = "") -> str:
    for h in headers:
        if h.get("name", "").lower() == name.lower():
            return h.get("value", default)
    return default


def list_inbox_emails(max_results: int = 15) -> list:
    service = get_gmail_service()
    results = (
        service.users()
        .messages()
        .list(userId="me", labelIds=["INBOX"], maxResults=max_results)
        .execute()
    )
    messages = results.get("messages", [])
    email_list = []

    for msg in messages:
        msg_data = (
            service.users()
            .messages()
            .get(
                userId="me",
                id=msg["id"],
                format="metadata",
                metadataHeaders=["From", "Subject", "Date"],
            )
            .execute()
        )
        headers = msg_data.get("payload", {}).get("headers", [])
        labels = msg_data.get("labelIds", [])

        email_list.append(
            {
                "id": msg_data["id"],
                "thread_id": msg_data["threadId"],
                "sender": _get_header(headers, "From", "(Unknown Sender)"),
                "subject": _get_header(headers, "Subject", "(No Subject)"),
                "date": _get_header(headers, "Date", ""),
                "snippet": unescape(msg_data.get("snippet", "")),
                "is_unread": "UNREAD" in labels,
            }
        )

    return email_list


def get_email_detail(message_id: str) -> dict:
    service = get_gmail_service()
    msg_data = (
        service.users()
        .messages()
        .get(userId="me", id=message_id, format="full")
        .execute()
    )
    payload = msg_data.get("payload", {})
    headers = payload.get("headers", [])
    labels = msg_data.get("labelIds", [])

    return {
        "id": msg_data["id"],
        "thread_id": msg_data["threadId"],
        "message_id_header": _get_header(headers, "Message-ID", ""),
        "sender": _get_header(headers, "From", "(Unknown Sender)"),
        "to": _get_header(headers, "To", ""),
        "subject": _get_header(headers, "Subject", "(No Subject)"),
        "date": _get_header(headers, "Date", ""),
        "snippet": unescape(msg_data.get("snippet", "")),
        "body": _extract_body(payload),
        "is_unread": "UNREAD" in labels,
    }


def send_email_reply(
    to_email: str,
    subject: str,
    body: str,
    thread_id: str = "",
    message_id_header: str = "",
) -> dict:
    service = get_gmail_service()

    reply_subject = (
        subject if subject.lower().startswith("re:") else f"Re: {subject}"
    )

    message = MIMEText(body)
    message["to"] = to_email
    message["subject"] = reply_subject
    if message_id_header:
        message["In-Reply-To"] = message_id_header
        message["References"] = message_id_header

    raw_message = base64.urlsafe_b64encode(message.as_bytes()).decode("utf-8")
    send_body = {"raw": raw_message}
    if thread_id:
        send_body["threadId"] = thread_id

    sent = (
        service.users()
        .messages()
        .send(userId="me", body=send_body)
        .execute()
    )
    return {"status": "sent", "id": sent["id"], "thread_id": sent["threadId"]}


def mark_email_as_read(message_id: str) -> dict:
    service = get_gmail_service()
    service.users().messages().modify(
        userId="me",
        id=message_id,
        body={"removeLabelIds": ["UNREAD"]},
    ).execute()
    return {"status": "marked_as_read", "id": message_id}