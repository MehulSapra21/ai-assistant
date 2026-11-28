"use client";

import React, { useEffect, useState } from "react";
import {
  Mail,
  MessageSquare,
  Camera,
  RefreshCw,
  Sparkles,
  Send,
  CheckCircle2,
  Search,
  Loader2,
  AlertCircle,
  Inbox,
} from "lucide-react";

const API_BASE = "http://127.0.0.1:8000";

interface EmailSummary {
  id: string;
  thread_id: string;
  sender: string;
  subject: string;
  date: string;
  snippet: string;
  is_unread: boolean;
}

interface EmailDetail extends EmailSummary {
  message_id_header: string;
  to: string;
  body: string;
}

interface AIAnalysis {
  id: string;
  summary: string;
  priority: "Urgent" | "Normal" | "Low" | string;
  drafts: {
    short: string;
    professional: string;
    casual: string;
  };
}

export default function CommandCenter() {
  const [emails, setEmails] = useState<EmailSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedEmail, setSelectedEmail] = useState<EmailDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [activeDraftTone, setActiveDraftTone] = useState<
    "short" | "professional" | "casual" | null
  >(null);

  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchEmails = async () => {
    setLoadingList(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`${API_BASE}/api/emails?max_results=20`);
      if (!res.ok) throw new Error("Failed to fetch emails from backend.");
      const data = await res.json();
      setEmails(data.emails || []);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not connect to backend."
      );
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    fetchEmails();
  }, []);

  const handleSelectEmail = async (id: string) => {
    setSelectedId(id);
    setLoadingDetail(true);
    setAiAnalysis(null);
    setAiError(null);
    setActiveDraftTone(null);
    setReplyText("");
    setStatusMessage(null);

    try {
      const res = await fetch(`${API_BASE}/api/emails/${id}`);
      if (!res.ok) throw new Error("Failed to load email details.");
      const data: EmailDetail = await res.json();
      setSelectedEmail(data);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to load email."
      );
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleMarkAsRead = async () => {
    if (!selectedEmail) return;
    try {
      const res = await fetch(
        `${API_BASE}/api/emails/${selectedEmail.id}/read`,
        { method: "POST" }
      );
      if (!res.ok) throw new Error("Failed to mark as read.");
      setSelectedEmail({ ...selectedEmail, is_unread: false });
      setEmails((prev) =>
        prev.map((e) =>
          e.id === selectedEmail.id ? { ...e, is_unread: false } : e
        )
      );
      setStatusMessage("Marked as read.");
    } catch {
      setErrorMessage("Could not mark email as read.");
    }
  };

  const handleAnalyzeAI = async () => {
    if (!selectedEmail) return;
    setLoadingAI(true);
    setAiError(null);
    try {
      const res = await fetch(
        `${API_BASE}/api/emails/${selectedEmail.id}/ai-analyze`,
        { method: "POST" }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "AI analysis failed.");
      }
      const data: AIAnalysis = await res.json();
      setAiAnalysis(data);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : "AI analysis failed.");
    } finally {
      setLoadingAI(false);
    }
  };

  const handleSelectDraft = (tone: "short" | "professional" | "casual") => {
    if (!aiAnalysis) return;
    setActiveDraftTone(tone);
    setReplyText(aiAnalysis.drafts[tone]);
  };

  const handleSendReply = async () => {
    if (!selectedEmail || !replyText.trim()) return;
    setSendingReply(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch(`${API_BASE}/api/emails/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: selectedEmail.sender,
          subject: selectedEmail.subject,
          body: replyText,
          thread_id: selectedEmail.thread_id,
          message_id_header: selectedEmail.message_id_header,
        }),
      });
      if (!res.ok) throw new Error("Failed to send reply.");
      setReplyText("");
      setActiveDraftTone(null);
      setStatusMessage("Reply sent successfully!");
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to send reply."
      );
    } finally {
      setSendingReply(false);
    }
  };

  const filteredEmails = emails.filter(
    (e) =>
      e.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.sender.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.snippet.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const priorityBadgeClass = (priority: string) => {
    const p = priority.toLowerCase();
    if (p === "urgent") return "bg-red-500/20 text-red-300 border-red-500/40";
    if (p === "normal")
      return "bg-amber-500/20 text-amber-300 border-amber-500/40";
    return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
  };

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 overflow-hidden font-sans">
      {/* Left Sidebar: Channels */}
      <aside className="w-56 border-r border-zinc-800 bg-zinc-900/60 flex flex-col p-4 shrink-0">
        <div className="flex items-center gap-2.5 px-2 mb-8">
          <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight">
              Command Center
            </h1>
            <p className="text-[11px] text-zinc-400">Local AI Hub</p>
          </div>
        </div>

        <nav className="space-y-1.5 flex-1">
          <button className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 text-sm font-medium">
            <span className="flex items-center gap-2.5">
              <Mail className="h-4 w-4" />
              Gmail
            </span>
            <span className="text-xs bg-indigo-500/30 px-1.5 py-0.5 rounded-md">
              {emails.filter((e) => e.is_unread).length}
            </span>
          </button>

          <button
            disabled
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-zinc-500 text-sm cursor-not-allowed"
          >
            <span className="flex items-center gap-2.5">
              <MessageSquare className="h-4 w-4" />
              WhatsApp
            </span>
            <span className="text-[10px] uppercase tracking-wider bg-zinc-800 px-1.5 py-0.5 rounded">
              Soon
            </span>
          </button>

          <button
            disabled
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-zinc-500 text-sm cursor-not-allowed"
          >
            <span className="flex items-center gap-2.5">
              <Camera className="h-4 w-4" />
              Instagram
            </span>
            <span className="text-[10px] uppercase tracking-wider bg-zinc-800 px-1.5 py-0.5 rounded">
              Soon
            </span>
          </button>
        </nav>

        <div className="pt-4 border-t border-zinc-800 text-xs text-zinc-500 px-2">
          Backend: <span className="text-emerald-400">127.0.0.1:8000</span>
        </div>
      </aside>

      {/* Middle Pane: Inbox List */}
      <section className="w-96 border-r border-zinc-800 flex flex-col bg-zinc-950 shrink-0">
        <div className="p-4 border-b border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Inbox</h2>
            <button
              onClick={fetchEmails}
              disabled={loadingList}
              className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition"
              title="Refresh Inbox"
            >
              <RefreshCw
                className={`h-4 w-4 ${loadingList ? "animate-spin" : ""}`}
              />
            </button>
          </div>

          <div className="relative">
            <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sender or subject..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/70">
          {loadingList ? (
            <div className="flex items-center justify-center h-40 text-zinc-400 gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading inbox...
            </div>
          ) : filteredEmails.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-zinc-500 text-sm">
              <Inbox className="h-6 w-6 mb-2 opacity-60" />
              No emails found
            </div>
          ) : (
            filteredEmails.map((email) => (
              <button
                key={email.id}
                onClick={() => handleSelectEmail(email.id)}
                className={`w-full text-left p-4 hover:bg-zinc-900/80 transition ${
                  selectedId === email.id
                    ? "bg-zinc-900 border-l-2 border-indigo-500"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span
                    className={`text-sm truncate ${
                      email.is_unread
                        ? "font-semibold text-white"
                        : "font-medium text-zinc-300"
                    }`}
                  >
                    {email.sender.replace(/<.*>/, "").trim() || email.sender}
                  </span>
                  {email.is_unread && (
                    <span className="h-2 w-2 rounded-full bg-indigo-500 shrink-0" />
                  )}
                </div>
                <p
                  className={`text-xs truncate mb-1 ${
                    email.is_unread ? "text-zinc-200" : "text-zinc-400"
                  }`}
                >
                  {email.subject}
                </p>
                <p className="text-xs text-zinc-500 line-clamp-2">
                  {email.snippet}
                </p>
              </button>
            ))
          )}
        </div>
      </section>

      {/* Right Pane: Email Reader + AI Assistant + Reply Composer */}
      <main className="flex-1 flex flex-col overflow-hidden bg-zinc-950">
        {errorMessage && (
          <div className="m-4 mb-0 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMessage}
          </div>
        )}

        {!selectedId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-zinc-500">
            <Mail className="h-10 w-10 mb-3 opacity-40" />
            <p className="text-sm">Select an email to read or analyze with AI</p>
          </div>
        ) : loadingDetail ? (
          <div className="flex-1 flex items-center justify-center text-zinc-400 gap-2 text-sm">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading email...
          </div>
        ) : (
          selectedEmail && (
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Email Header */}
              <div className="border-b border-zinc-800 pb-4 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <h2 className="text-xl font-semibold text-white break-words">
                    {selectedEmail.subject}
                  </h2>
                  <p className="text-sm text-zinc-400 break-all">
                    From:{" "}
                    <span className="text-zinc-200">{selectedEmail.sender}</span>
                  </p>
                  <p className="text-xs text-zinc-500">{selectedEmail.date}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {selectedEmail.is_unread && (
                    <button
                      onClick={handleMarkAsRead}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Read
                    </button>
                  )}
                  <button
                    onClick={handleAnalyzeAI}
                    disabled={loadingAI}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-medium text-white transition"
                  >
                    {loadingAI ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {loadingAI ? "Analyzing..." : "Analyze with AI"}
                  </button>
                </div>
              </div>

              {/* AI Analysis Card */}
              {aiError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                  AI Error: {aiError}
                </div>
              )}

              {aiAnalysis && (
                <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-indigo-300 text-sm font-medium">
                      <Sparkles className="h-4 w-4" />
                      Gemini Summary
                    </div>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full border font-medium ${priorityBadgeClass(
                        aiAnalysis.priority
                      )}`}
                    >
                      {aiAnalysis.priority} Priority
                    </span>
                  </div>

                  <p className="text-sm text-zinc-200 leading-relaxed">
                    {aiAnalysis.summary}
                  </p>

                  <div className="space-y-2">
                    <p className="text-xs text-zinc-400">
                      Click a tone to load draft into reply box:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(["short", "professional", "casual"] as const).map(
                        (tone) => (
                          <button
                            key={tone}
                            onClick={() => handleSelectDraft(tone)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border transition ${
                              activeDraftTone === tone
                                ? "bg-indigo-600 text-white border-indigo-500"
                                : "bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-indigo-500/60"
                            }`}
                          >
                            {tone} Draft
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Email Body */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
                <pre className="whitespace-pre-wrap font-sans text-sm text-zinc-200 leading-relaxed break-words">
                  {selectedEmail.body}
                </pre>
              </div>

              {/* Reply Composer */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-400">
                    Reply to {selectedEmail.sender}
                  </label>
                  {statusMessage && (
                    <span className="text-xs text-emerald-400">
                      {statusMessage}
                    </span>
                  )}
                </div>
                <textarea
                  rows={5}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write your reply here or click an AI draft above..."
                  className="w-full rounded-lg bg-zinc-950 border border-zinc-800 p-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500 resize-y"
                />
                <div className="flex justify-end">
                  <button
                    onClick={handleSendReply}
                    disabled={sendingReply || !replyText.trim()}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-medium text-white transition"
                  >
                    {sendingReply ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {sendingReply ? "Sending..." : "Send Reply"}
                  </button>
                </div>
              </div>
            </div>
          )
        )}
      </main>
    </div>
  );
}