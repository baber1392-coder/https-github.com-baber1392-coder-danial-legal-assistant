"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Bot, LoaderCircle, MessageCircle, Plus, Send, ShieldCheck, Globe2, FolderOpen } from "lucide-react";

type Conversation = { id: string; title: string; updated_at: string };
type CaseOption = { id: string; title: string; case_number: string | null; archive_number: string | null; status: string };
type ChatMessage = { id: string; role: "user" | "assistant"; content: string; created_at: string };
type SlackChannel = { id: string; name: string; isPrivate: boolean; isMember: boolean; memberCount: number | null };

function renderMessageContent(content: string) {
  const parts = content.split(/(https?:\\/\\/[^\\s<>"،؛]+)/g);
  return parts.map((part, index) => {
    if (/^https?:\\/\\//i.test(part)) {
      return <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="assistant-source-link">{part}</a>;
    }
    return <span key={index}>{part}</span>;
  });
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
    } finally {
      setLoading(false);
    }
  }, []);

  const loadConversation = async (id: string) => {
    setError("");
    try {
      const response = await fetch(`/api/assistant/chat?conversationId=${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "گفتگو بارگذاری نشد.");
      setConversationId(id);
      setMessages(data.messages ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    }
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
      .finally(() => {
        if (active) setSlackLoading(false);
      });

    return () => { active = false; };
  }, [useSlackContext, slackChannels.length]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, sending]);

  const newConversation = () => {
    setConversationId(null);
    setMessages([]);
    setDraft("");
    setError("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    setSending(true);
    setError("");
    setDraft("");
    const optimistic: ChatMessage = {
      id: `local-${Date.now()}`,
      role: "user",
      content: message,
      created_at: new Date().toISOString(),
    };
    setMessages((current) => [...current, optimistic]);
    try {
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          conversationId,
          caseId: caseId || null,
          useWebSearch,
          useSlackContext,
          slackChannelId: useSlackContext ? slackChannelId : null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "پاسخ دریافت نشد.");
      setConversationId(data.conversationId);
      setMessages((current) => [
        ...current.filter((item) => item.id !== optimistic.id),
        optimistic,
        data.message,
      ]);
      setConversations((current) => {
        const known = current.find((item) => item.id === data.conversationId);
        const updated: Conversation = {
          id: data.conversationId,
          title: known?.title ?? message.replace(/\s+/g, " ").slice(0, 72),
          updated_at: new Date().toISOString(),
        };
        return [updated, ...current.filter((item) => item.id !== data.conversationId)];
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "ارتباط برقرار نشد.");
      setMessages((current) => current.filter((item) => item.id !== optimistic.id));
      setDraft(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="assistant-layout">
      <aside className="assistant-history">
        <div className="assistant-history-head">
          <Link href="/dashboard" className="assistant-back"><ArrowRight size={16} /> بازگشت به دفتر</Link>
          <button className="btn assistant-new-chat" type="button" onClick={newConversation}><Plus size={16} /> گفتگوی تازه</button>
        </div>
        <div className="assistant-history-section">
          <div className="assistant-history-title">تاریخچه گفتگوها</div>
          <span className="assistant-history-count">{conversations.length.toLocaleString("fa-IR")}</span>
        </div>
        <div className="assistant-history-list">
          {conversations.map((item) => (
            <button key={item.id} type="button"
              className={`assistant-history-item ${conversationId === item.id ? "selected" : ""}`}
              onClick={() => void loadConversation(item.id)}>
              <MessageCircle size={16} />
              <span>{item.title}</span>
            </button>
          ))}
          {!loading && conversations.length === 0 && <p className="assistant-empty-small">گفتگویی ثبت نشده است. اولین گفتگوی خود را آغاز کنید.</p>}
        </div>
        <div className="assistant-security-note"><ShieldCheck size={17} /><span><b>فضای خصوصی دفتر</b><br />تاریخچه گفتگوها فقط در محدوده دسترسی حساب شما نگهداری می‌شود.</span></div>
      </aside>

      <main className="assistant-main">
        <header className="assistant-header">
          <div className="assistant-header-copy">
            <div className="assistant-header-icon"><Bot size={23} /></div>
            <div>
              <div className="eyebrow">فضای هوشمند دفتر وکالت</div>
              <h1>گفتگو با دستیار دانیال</h1>
              <p className="muted text-sm mt-1">تحلیل حقوقی، بررسی اسناد، نگارش قضایی و پژوهش</p>
            </div>
          </div>
          <div className="assistant-header-status"><span className="assistant-status-dot" /> محیط خصوصی</div>
        </header>

        <section className="assistant-context-bar" aria-label="تنظیم زمینه گفتگو">
          <label className="assistant-case-picker">
            <FolderOpen size={17} />
            <span>پرونده مرتبط</span>
            <select className="field-input" value={caseId} onChange={(e) => setCaseId(e.target.value)}>
              <option value="">گفتگوی عمومی، بدون پرونده</option>
              {cases.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}{item.case_number ? ` · ${item.case_number}` : ""}
                </option>
              ))}
            </select>
          </label>
          <details className="assistant-tools-menu">
            <summary><span className="assistant-tools-summary-icon">⚙</span> ابزارهای تکمیلی <span className="assistant-tools-chevron">⌄</span></summary>
            <div className="assistant-tools-panel">
              <label className="assistant-toggle">
                <input type="checkbox" checked={useWebSearch} onChange={(e) => setUseWebSearch(e.target.checked)} />
                <Globe2 size={16} /> پژوهش اینترنتی با Firecrawl
              </label>
              <label className="assistant-toggle">
                <input type="checkbox" checked={useSlackContext} onChange={(e) => setUseSlackContext(e.target.checked)} />
                <MessageCircle size={16} /> استفاده از زمینه Slack
              </label>
              {useSlackContext && (
                <label className="assistant-slack-picker">
                  <span>کانال Slack</span>
                  {slackLoading ? <span className="muted text-sm">در حال دریافت کانال‌ها...</span> :
                    slackChannels.length > 0 ? (
                      <select className="field-input" value={slackChannelId} onChange={(e) => setSlackChannelId(e.target.value)}>
                        <option value="">انتخاب کانال</option>
                        {slackChannels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}{channel.isPrivate ? " · خصوصی" : ""}{!channel.isMember ? " · بدون عضویت برنامه" : ""}</option>)}
                      </select>
                    ) : <span className="muted text-sm">{slackError || "کانالی برای نمایش وجود ندارد."}</span>}
                </label>
              )}
              {(caseId || useSlackContext || useWebSearch) && (
                <div className="assistant-privacy-details">
                  <ShieldCheck size={16} />
                  <div>
                    {caseId && <p>اطلاعات پرونده و متن استخراج‌شده اسناد متصل، در صورت وجود، برای پردازش به سرویس هوش مصنوعی پیکربندی‌شده ارسال می‌شود.</p>}
                    {useSlackContext && <p>پیام‌های قابل بازیابی هفت روز اخیر از کانال انتخابی Slack همراه پرسش شما برای پردازش به مدل ارسال می‌شود.</p>}
                    {useWebSearch && <p>متن پرسش جاری برای جست‌وجو به Firecrawl ارسال می‌شود؛ متن پرونده و اسناد آن ارسال نمی‌شود. استفاده از این سرویس ممکن است اعتبار API مصرف کند.</p>}
                    <p>فقط منابعی را فعال کنید که پردازش آن‌ها مجاز است.</p>
                  </div>
                </div>
              )}
            </div>
          </details>
        </section>

        {(caseId || useSlackContext || useWebSearch) && (
          <div className="assistant-active-context-note">
            <ShieldCheck size={15} />
            <span>زمینه پردازش فعال است. اطلاعات انتخاب‌شده ممکن است برای تولید پاسخ به سرویس‌های پیکربندی‌شده ارسال شود.</span>
          </div>
        )}
        <section className="assistant-transcript" aria-live="polite">
          {loading ? (
            <div className="assistant-welcome"><LoaderCircle className="animate-spin" size={24} /> در حال آماده‌سازی فضای گفتگو...</div>
          ) : messages.length === 0 ? (
            <div className="assistant-welcome">
              <div className="assistant-welcome-icon"><Bot size={30} /></div>
              <span className="assistant-welcome-kicker">دستیار جامع اختصاصی دانیال</span>
              <h2>از کجا شروع کنیم؟</h2>
              <p>پرسش یا موضوع خود را بنویسید. در صورت نیاز، پرونده مرتبط را از بالای صفحه انتخاب کنید تا زمینه گفتگو مشخص باشد.</p>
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
                    <div className="assistant-message-text">{renderMessageContent(item.content)}</div>
                  </div>
                </article>
              ))}
              {sending && <div className="assistant-thinking"><LoaderCircle size={17} className="animate-spin" /> دستیار در حال آماده‌سازی پاسخ است...</div>}
              <div ref={bottomRef} />
            </div>
          )}
        </section>

        {error && <div className="assistant-error" role="alert">{error}</div>}

        <form onSubmit={submit} className="assistant-composer">
          <textarea className="field-input assistant-textarea"
            placeholder="پرسش خود را اینجا بنویسید..."
            value={draft} onChange={(e) => setDraft(e.target.value)}
            rows={3} maxLength={12000} disabled={sending || loading} />
          <div className="assistant-composer-foot">
            <span>حداکثر ۱۲٬۰۰۰ نویسه · پیش از اتکا به پاسخ، منابع و مستندات را بررسی کنید.</span>
            <button className="btn assistant-send-button" type="submit"
              disabled={!draft.trim() || sending || loading || (useSlackContext && !slackChannelId)}>
              {sending ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />}
              ارسال پیام
            </button>
          </div>
        </form>
      </main>
    </div>
  );

}
