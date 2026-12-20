"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Bot, LoaderCircle, MessageCircle, Plus, Send, ShieldCheck, Globe2, FolderOpen, Sparkles } from "lucide-react";

type Conversation = { id: string; title: string; updated_at: string };
type CaseOption = { id: string; title: string; case_number: string | null; archive_number: string | null; status: string };
type ChatMessage = { id: string; role: "user" | "assistant"; content: string; created_at: string };
type SlackChannel = { id: string; name: string; isPrivate: boolean; isMember: boolean; memberCount: number | null };

function inlineMarkdown(value: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  return value.split(pattern).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    return <span key={index}>{part}</span>;
  });
}

function renderAssistantContent(source: string): ReactNode[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }

    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) {
      const cells = (value: string) => value.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
      const headers = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) { rows.push(cells(lines[i])); i++; }
      blocks.push(<div className="assistant-table-wrap" key={blocks.length}><table className="assistant-markdown-table"><thead><tr>{headers.map((cell, index) => <th key={index}>{inlineMarkdown(cell)}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{headers.map((_, cellIndex) => <td key={cellIndex}>{inlineMarkdown(row[cellIndex] ?? "")}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }

    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2];
      blocks.push(level === 1 ? <h2 key={blocks.length}>{inlineMarkdown(text)}</h2> : level === 2 ? <h3 key={blocks.length}>{inlineMarkdown(text)}</h3> : <h4 key={blocks.length}>{inlineMarkdown(text)}</h4>);
      i++; continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*+]\s+/, "")); i++; }
      blocks.push(<ul key={blocks.length}>{items.map((item, index) => <li key={index}>{inlineMarkdown(item)}</li>)}</ul>);
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+[.)]\s+/, "")); i++; }
      blocks.push(<ol key={blocks.length}>{items.map((item, index) => <li key={index}>{inlineMarkdown(item)}</li>)}</ol>);
      continue;
    }
    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) { quote.push(lines[i].trim().replace(/^>\s?/, "")); i++; }
      blocks.push(<blockquote key={blocks.length}>{quote.map((item, index) => <p key={index}>{inlineMarkdown(item)}</p>)}</blockquote>);
      continue;
    }

    const paragraph = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^#{1,4}\s|^\s*[-*+]\s+|^\s*\d+[.)]\s+|^>/.test(lines[i]) && !(lines[i].includes("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1]))) {
      paragraph.push(lines[i].trim()); i++;
    }
    blocks.push(<p key={blocks.length}>{paragraph.map((part, index) => <span key={index}>{index > 0 ? " " : ""}{inlineMarkdown(part)}</span>)}</p>);
  }
  return blocks;
}

export default function AssistantChat() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [cases, setCases] = useState<CaseOption[]>([]);
  const [slackChannels, setSlackChannels] = useState<SlackChannel[]>([]);
  const [slackLoading, setSlackLoading] = useState(false);
  const [slackError, setSlackError] = useState("");
  const [slackChannelId, setSlackChannelId] = useState("");
  const [useSlackContext, setUseSlackContext] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [caseId, setCaseId] = useState("");
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadIndex = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/assistant/chat", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "دریافت اطلاعات گفتگو ممکن نشد.");
      setConversations(data.conversations ?? []);
      setCases(data.cases ?? []);
      if (data.conversations?.length) {
        const first = data.conversations[0];
        setConversationId(first.id);
        setMessages(data.messages ?? []);
      } else {
        setConversationId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally { setLoading(false); }
  }, []);

  const loadConversation = async (id: string) => {
    setError("");
    try {
      const response = await fetch(`/api/assistant/chat?conversationId=${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "گفتگو بارگذاری نشد.");
      setConversationId(id);
      setMessages(data.messages ?? []);
    } catch (err) { setError(err instanceof Error ? err.message : "خطای نامشخص"); }
  };

  useEffect(() => { void loadIndex(); }, [loadIndex]);
  useEffect(() => {
    if (!useSlackContext || slackChannels.length > 0) {
      if (!useSlackContext) setSlackLoading(false);
      return;
    }
    let active = true;
    setSlackLoading(true);
    setSlackError("");
    void fetch("/api/integrations/slack/channels", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || "دریافت کانال‌های Slack انجام نشد.");
        return data;
      })
      .then((data) => {
        if (!active) return;
        const channels = data?.channels ?? [];
        setSlackChannels(channels);
        if (channels.length === 0) setSlackError("کانالی برای نمایش وجود ندارد یا اتصال Slack برقرار نیست.");
      })
      .catch((err) => {
        if (!active) return;
        setSlackChannels([]);
        setSlackError(err instanceof Error ? err.message : "دریافت کانال‌های Slack انجام نشد.");
      })
      .finally(() => { if (active) setSlackLoading(false); });
    return () => { active = false; };
  }, [useSlackContext, slackChannels.length]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, sending]);

  const newConversation = () => {
    setConversationId(null); setMessages([]); setDraft(""); setError("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    setSending(true); setError(""); setDraft("");
    const optimistic: ChatMessage = { id: `local-${Date.now()}`, role: "user", content: message, created_at: new Date().toISOString() };
    setMessages((current) => [...current, optimistic]);
    try {
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, conversationId, caseId: caseId || null, useWebSearch, useSlackContext, slackChannelId: useSlackContext ? slackChannelId : null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "پاسخ دریافت نشد.");
      setConversationId(data.conversationId);
      setMessages((current) => [...current.filter((item) => item.id !== optimistic.id), optimistic, data.message]);
      setConversations((current) => {
        const known = current.find((item) => item.id === data.conversationId);
        const updated: Conversation = { id: data.conversationId, title: known?.title ?? message.replace(/\s+/g, " ").slice(0, 72), updated_at: new Date().toISOString() };
        return [updated, ...current.filter((item) => item.id !== data.conversationId)];
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "ارتباط برقرار نشد.");
      setMessages((current) => current.filter((item) => item.id !== optimistic.id));
      setDraft(message);
    } finally { setSending(false); }
  };

  return (
    <div className="assistant-layout">
      <aside className="assistant-history">
        <div className="assistant-history-head">
          <Link href="/dashboard" className="assistant-back"><ArrowRight size={16} /> بازگشت به دفتر</Link>
          <button className="btn assistant-new-chat" type="button" onClick={newConversation}><Plus size={16} /> گفتگوی جدید</button>
        </div>
        <div className="assistant-history-title">تاریخچه گفتگوها <span>{conversations.length}</span></div>
        <div className="assistant-history-list">
          {conversations.map((item) => (
            <button key={item.id} type="button" className={`assistant-history-item ${conversationId === item.id ? "selected" : ""}`} onClick={() => void loadConversation(item.id)}>
              <MessageCircle size={16} /><span>{item.title}</span>
            </button>
          ))}
          {!loading && conversations.length === 0 && <p className="assistant-empty-small">هنوز گفتگویی ثبت نشده است.</p>}
        </div>
        <div className="assistant-security-note"><ShieldCheck size={17} /> تاریخچه این حساب در فضای خصوصی دفتر نگهداری می‌شود.</div>
      </aside>

      <main className="assistant-main">
        <header className="assistant-header">
          <div className="assistant-header-icon"><Bot size={23} /></div>
          <div className="assistant-heading-copy">
            <div className="eyebrow">دستیار هوشمند دفتر</div>
            <h1>گفتگو با دستیار دانیال</h1>
            <p className="muted text-sm mt-1">پرسش حقوقی، تحلیل سند، نگارش متن و پژوهش</p>
          </div>
          <div className="assistant-header-badge"><Sparkles size={15} /> فضای کاری حقوقی</div>
        </header>

        <section className="assistant-controls" aria-label="تنظیمات گفتگو">
          <label className="assistant-control assistant-case-control">
            <span className="assistant-control-label"><FolderOpen size={16} /> زمینه پرونده</span>
            <select className="field-input" value={caseId} onChange={(e) => setCaseId(e.target.value)}>
              <option value="">گفتگوی عمومی، بدون اتصال به پرونده</option>
              {cases.map((item) => <option key={item.id} value={item.id}>{item.title}{item.case_number ? ` · ${item.case_number}` : ""}</option>)}
            </select>
          </label>
          <div className="assistant-tool-toggles">
            <label className="assistant-toggle">
              <input type="checkbox" checked={useSlackContext} onChange={(e) => setUseSlackContext(e.target.checked)} />
              <MessageCircle size={16} /> استفاده از Slack
            </label>
            <label className="assistant-toggle">
              <input type="checkbox" checked={useWebSearch} onChange={(e) => setUseWebSearch(e.target.checked)} />
              <Globe2 size={16} /> پژوهش اینترنتی
            </label>
          </div>
          {useSlackContext && (
            <label className="assistant-control assistant-slack-control">
              <span className="assistant-control-label">کانال Slack</span>
              {slackLoading ? <span className="muted text-sm">در حال دریافت کانال‌ها...</span> : slackChannels.length > 0 ? (
                <select className="field-input" value={slackChannelId} onChange={(e) => setSlackChannelId(e.target.value)}>
                  <option value="">انتخاب کانال</option>
                  {slackChannels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}{channel.isPrivate ? " · خصوصی" : ""}{!channel.isMember ? " · بدون عضویت برنامه" : ""}</option>)}
                </select>
              ) : <span className="muted text-sm">{slackError || "کانالی برای نمایش وجود ندارد."}</span>}
            </label>
          )}
        </section>

        {(caseId || useSlackContext || useWebSearch) && (
          <div className="assistant-context-notices">
            {caseId && <div className="assistant-privacy-banner">اطلاعات پرونده و متن استخراج‌شده اسناد متصل به آن، در صورت وجود، برای پردازش به سرویس هوش مصنوعی پیکربندی‌شده ارسال می‌شود. فقط پرونده‌ای را انتخاب کنید که پردازش آن مجاز است.</div>}
            {useSlackContext && <div className="assistant-privacy-banner">پیام‌های قابل بازیابی هفت روز اخیر از کانال انتخابی Slack همراه پرسش شما برای پردازش به مدل هوش مصنوعی ارسال می‌شود.</div>}
            {useWebSearch && <div className="assistant-privacy-banner">متن پرسش جاری برای جست‌وجو به Firecrawl ارسال می‌شود؛ متن پرونده و اسناد آن ارسال نمی‌شود. استفاده از Firecrawl ممکن است اعتبار API مصرف کند.</div>}
          </div>
        )}

        <section className="assistant-transcript" aria-live="polite">
          {loading ? <div className="assistant-welcome"><LoaderCircle className="animate-spin" size={24} /> در حال بارگذاری گفتگوها...</div> : messages.length === 0 ? (
            <div className="assistant-welcome">
              <div className="assistant-welcome-icon"><Bot size={30} /></div>
              <div className="assistant-welcome-kicker">همراه هوشمند دفتر شما</div>
              <h2>از کجا شروع کنیم؟</h2>
              <p>موضوع حقوقی یا پرسش خود را بنویسید. برای استفاده از سوابق یک پرونده، ابتدا آن را در بخش «زمینه پرونده» انتخاب کنید.</p>
              <div className="assistant-suggestions">
                <button type="button" onClick={() => setDraft("این مسئله را از نظر حقوق ایران تحلیل کن و ادله موافق و مخالف را جداگانه بررسی کن.")}>تحلیل حقوقی</button>
                <button type="button" onClick={() => setDraft("برای این موضوع یک لایحه رسمی و مستند تنظیم کن.")}>تنظیم لایحه</button>
                <button type="button" onClick={() => setDraft("این موضوع را مرحله‌به‌مرحله بررسی و اقدام بعدی را مشخص کن.")}>برنامه اقدام</button>
              </div>
            </div>
          ) : (
            <div className="assistant-message-list">
              {messages.map((item) => (
                <article key={item.id} className={`assistant-message ${item.role}`}>
                  <div className="assistant-message-avatar">{item.role === "assistant" ? <Bot size={17} /> : "شما"}</div>
                  <div className="assistant-message-content">
                    <div className="assistant-message-label">{item.role === "assistant" ? "دستیار دانیال" : "شما"}</div>
                    <div className="assistant-message-text">{item.role === "assistant" ? renderAssistantContent(item.content) : item.content}</div>
                  </div>
                </article>
              ))}
              {sending && <div className="assistant-thinking"><LoaderCircle size={17} className="animate-spin" /> در حال دریافت پاسخ...</div>}
              <div ref={bottomRef} />
            </div>
          )}
        </section>

        {error && <div className="assistant-error" role="alert">{error}</div>}
        <form onSubmit={submit} className="assistant-composer">
          <textarea className="field-input assistant-textarea" placeholder="پیام خود را بنویسید..." value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={12000} disabled={sending || loading} />
          <div className="assistant-composer-foot">
            <span>حداکثر ۱۲٬۰۰۰ نویسه · پاسخ‌ها ممکن است نیازمند بررسی وکیل باشند.</span>
            <button className="btn" type="submit" disabled={!draft.trim() || sending || loading || (useSlackContext && !slackChannelId)}>
              {sending ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />} ارسال پیام
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
