import { useEffect, useRef, useState } from "react";
import {
  Menu, X, Plus, Send, Mic, Settings, MessageSquare, Trash2,
  Sparkles, AlertTriangle, ChevronDown, FileText,
} from "lucide-react";

/* ───────────── CONFIG ───────────── */
const API_BASE: string = ((import.meta.env.VITE_API_URL as string | undefined) ?? "https://tadafur-chatbot-production.up.railway.app").replace(/\/+$/, "");
const API_URL = `${API_BASE}/chat`;
const REQUEST_KEY = "question";
const STORAGE_KEY = "tadafur-chats-v1";
const LANG_KEY = "tadafur-lang";
/* ─────────────────────────────────── */

type Source = string | { title?: string; url?: string; source?: string };
type Msg = { role: "user" | "ai"; content: string; sources?: Source[]; error?: boolean };
type Chat = { id: string; title: string; messages: Msg[]; updated: number };
type Lang = "en" | "ar";

const T = {
  en: {
    assistant: "Tadafur Assistant", online: "Online", newChat: "New Chat",
    history: "Recent chats", noHistory: "Your conversations will appear here.",
    cardTitle: "Tadafur Assistant", cardSub: "Ask about our services",
    settings: "Settings", clear: "Clear all chats",
    heroTitle: "How can Tadafur help you transform today?",
    heroSub: "Bridging Vision and Execution",
    placeholder: "Ask about Tadafur services, 360Suite, AI, training...",
    disclaimer: "Tadafur AI can make mistakes. Verify important info.",
    sources: "Sources", down: "Cannot reach the server. Please try again in a moment.",
    serverErr: "Something went wrong on the server. Please try again.",
    chips: [
      "What services does Tadafur offer?", "What is 360Suite?",
      "Tell me about AI and data solutions", "How does Tadafur support Oman Vision 2040?",
    ],
    tagline: "Transform with Purpose", sub: "DIGITAL TRANSFORMATION & INNOVATION",
    newTitle: "New chat", mic: "Voice input", send: "Send", delete: "Delete chat",
  },
  ar: {
    assistant: "مساعد تدافر", online: "متصل", newChat: "محادثة جديدة",
    history: "المحادثات الأخيرة", noHistory: "ستظهر محادثاتك هنا.",
    cardTitle: "مساعد تدافر", cardSub: "اسأل عن خدماتنا",
    settings: "الإعدادات", clear: "حذف كل المحادثات",
    heroTitle: "كيف يمكن لتدافر أن تساعدك على التحول اليوم؟",
    heroSub: "نربط الرؤية بالتنفيذ",
    placeholder: "اسأل عن خدمات تدافر، 360Suite، الذكاء الاصطناعي، التدريب...",
    disclaimer: "قد يخطئ الذكاء الاصطناعي من تدافر. تحقق من المعلومات المهمة.",
    sources: "المصادر", down: "تعذر الاتصال بالخادم. حاول مرة أخرى بعد قليل.",
    serverErr: "حدث خطأ في الخادم. حاول مرة أخرى.",
    chips: [
      "ما الخدمات التي تقدمها تدافر؟", "ما هو 360Suite؟",
      "حدثني عن حلول الذكاء الاصطناعي والبيانات", "كيف تدعم تدافر رؤية عُمان 2040؟",
    ],
    tagline: "حوّل بهدف", sub: "التحول الرقمي والابتكار",
    newTitle: "محادثة جديدة", mic: "إدخال صوتي", send: "إرسال", delete: "حذف المحادثة",
  },
} as const;

const uid = () => Math.random().toString(36).slice(2, 10);
const load = <V,>(k: string, fb: V): V => {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as V) : fb; } catch { return fb; }
};

/* ───────────── Logo - CORRECTED, text-based, no image ───────────── */
function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <div
      className="relative grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#0A1628] to-[#0EA5A0] font-bold text-white shadow-md"
      style={{ width: size, height: size, fontSize: size * 0.52 }}
      aria-hidden
    >
      T
      <span
        className="absolute rounded-full bg-[#C9A227]"
        style={{ width: size * 0.16, height: size * 0.16, bottom: size * 0.14, insetInlineEnd: size * 0.14 }}
      />
    </div>
  );
}

function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark />
      <div className="leading-tight">
        <div className={`text-lg font-extrabold uppercase tracking-[0.18em] ${light ? "text-white" : "text-[#0A1628]"}`}>
          TADAFUR
        </div>
        <div className={`text-[8.5px] font-medium tracking-[0.12em] ${light ? "text-white/60" : "text-slate-500"}`}>
          DIGITAL TRANSFORMATION &amp; INNOVATION
        </div>
      </div>
    </div>
  );
}

function Typing() {
  return (
    <div className="flex items-center gap-1.5 px-1 py-2" aria-label="Typing">
      {[0, 1, 2].map((i) => (
        <span key={i} className="td-dot h-2 w-2 rounded-full bg-[#0EA5A0]" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </div>
  );
}

function SourcesPill({ sources, label }: { sources?: Source[]; label: string }) {
  const [open, setOpen] = useState(false);
  const has = !!sources?.length;
  return (
    <div className="mt-3">
      <button
        onClick={() => has && setOpen(!open)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A227]/40 bg-[#C9A227]/10 px-3 py-1 text-xs font-medium text-[#8a6d0f] transition hover:bg-[#C9A227]/20"
      >
        <FileText size={12} /> {label}{has ? ` (${sources!.length})` : ""}
        {has && <ChevronDown size={12} className={`transition ${open ? "rotate-180" : ""}`} />}
      </button>
      {open && (
        <ul className="mt-2 space-y-1 text-xs text-slate-600">
          {sources!.map((s, i) => {
            const o = typeof s === "string" ? { title: s } : s;
            const text = o.title ?? o.source ?? o.url ?? "Source";
            return (
              <li key={i} className="rounded-lg bg-slate-50 px-3 py-1.5">
                {o.url ? <a href={o.url} target="_blank" rel="noreferrer" className="text-[#0EA5A0] underline">{text}</a> : text}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ───────────── App ───────────── */
export default function App() {
  const [lang, setLang] = useState<Lang>(() => load<Lang>(LANG_KEY, "en"));
  const [chats, setChats] = useState<Chat[]>(() => load<Chat[]>(STORAGE_KEY, []));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const [menu, setMenu] = useState(false);
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const t = T[lang];
  const rtl = lang === "ar";
  const active = chats.find((c) => c.id === activeId) ?? null;

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(chats)); }, [chats]);
  useEffect(() => { localStorage.setItem(LANG_KEY, JSON.stringify(lang)); }, [lang]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [active?.messages.length, loading]);

  const patch = (id: string, fn: (c: Chat) => Chat) =>
    setChats((cs) => cs.map((c) => (c.id === id ? fn(c) : c)));

  const newChat = () => { setActiveId(null); setSidebar(false); setInput(""); };

  async function send(text: string) {
    const q = text.trim();
    if (!q || loading) return;
    setInput("");
    let id = activeId;
    const userMsg: Msg = { role: "user", content: q };
    if (!id) {
      id = uid();
      const chat: Chat = { id, title: q.slice(0, 40), messages: [userMsg], updated: Date.now() };
      setChats((cs) => [chat, ...cs]);
      setActiveId(id);
    } else {
      patch(id, (c) => ({ ...c, messages: [...c.messages, userMsg], updated: Date.now() }));
    }
    setLoading(true);
    const chatId = id;
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [REQUEST_KEY]: q }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      const answer = data.answer ?? data.response ?? data.reply ?? data.message ?? data.result ?? "";
      const sources: Source[] | undefined = data.sources ?? data.source ?? data.references;
      patch(chatId, (c) => ({
        ...c,
        messages: [...c.messages, { role: "ai", content: String(answer) || "…", sources: Array.isArray(sources) ? sources : undefined }],
      }));
    } catch (e) {
      const down = e instanceof TypeError;
      patch(chatId, (c) => ({
        ...c,
        messages: [...c.messages, { role: "ai", content: down ? t.down : t.serverErr, error: true }],
      }));
    } finally {
      setLoading(false);
    }
  }

  function startVoice() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const r = new SR();
    r.lang = rtl ? "ar-OM" : "en-US";
    r.onstart = () => setListening(true);
    r.onend = () => setListening(false);
    r.onresult = (ev: any) => setInput(ev.results[0][0].transcript);
    r.start();
  }

  const delChat = (id: string) => {
    setChats((cs) => cs.filter((c) => c.id !== id));
    if (activeId === id) setActiveId(null);
  };

  return (
    <div dir={rtl ? "rtl" : "ltr"} className="td-root flex h-dvh overflow-hidden bg-[#F8FAFC] text-[#0A1628]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap');
        .td-root{font-family:'Plus Jakarta Sans','IBM Plex Sans Arabic',Inter,system-ui,sans-serif}
        .td-root[dir=rtl]{font-family:'IBM Plex Sans Arabic','Plus Jakarta Sans',system-ui,sans-serif}
        @keyframes td-bounce{0%,80%,100%{transform:translateY(0);opacity:.4}40%{transform:translateY(-6px);opacity:1}}
        .td-dot{animation:td-bounce 1.1s infinite ease-in-out}
        @keyframes td-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
        .td-in{animation:td-in .25s ease-out}
        @media (prefers-reduced-motion:reduce){.td-dot,.td-in{animation:none}}
      `}</style>

      {sidebar && <div className="fixed inset-0 z-30 bg-[#0A1628]/60 md:hidden" onClick={() => setSidebar(false)} />}

      <aside
        className={`fixed inset-y-0 start-0 z-40 flex w-72 flex-col bg-[#0A1628] p-4 text-white transition-transform duration-300 md:static md:translate-x-0 ${
          sidebar ? "translate-x-0" : rtl ? "translate-x-full" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between">
          <Logo light />
          <button className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 md:hidden" onClick={() => setSidebar(false)} aria-label="Close sidebar">
            <X size={20} />
          </button>
        </div>

        <button
          onClick={newChat}
          className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-[#14B8A6] px-4 py-3 text-sm font-semibold text-[#0A1628] shadow-lg shadow-[#14B8A6]/20 transition hover:bg-[#2dd4bf] active:scale-[0.98]"
        >
          <Plus size={18} /> {t.newChat}
        </button>

        <div className="mt-6 px-1 text-xs font-semibold text-white/50">{t.history}</div>
        <nav className="mt-2 -mx-1 flex-1 space-y-1 overflow-y-auto px-1">
          {chats.length === 0 && <p className="px-2 py-3 text-sm text-white/40">{t.noHistory}</p>}
          {chats.map((c) => (
            <div
              key={c.id}
              className={`group flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition ${
                c.id === activeId ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5"
              }`}
            >
              <button className="flex min-w-0 flex-1 items-center gap-2 text-start" onClick={() => { setActiveId(c.id); setSidebar(false); }}>
                <MessageSquare size={15} className="shrink-0 text-[#14B8A6]" />
                <span className="truncate">{c.title || t.newTitle}</span>
              </button>
              <button onClick={() => delChat(c.id)} aria-label={t.delete} className="opacity-0 transition hover:text-red-300 focus:opacity-100 group-hover:opacity-100">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </nav>

        <div className="mt-3 rounded-xl border border-white/10 bg-gradient-to-br from-white/10 to-white/[0.03] p-3.5">
          <div className="flex items-center gap-2.5">
            <LogoMark size={32} />
            <div>
              <div className="text-sm font-semibold">{t.cardTitle}</div>
              <div className="text-xs text-white/60">{t.cardSub}</div>
            </div>
          </div>
        </div>

        <div className="relative mt-2">
          {menu && (
            <button
              onClick={() => { setChats([]); setActiveId(null); setMenu(false); }}
              className="absolute bottom-full mb-1 w-full rounded-lg bg-white px-3 py-2 text-start text-sm text-red-600 shadow-xl hover:bg-red-50"
            >
              {t.clear}
            </button>
          )}
          <button onClick={() => setMenu(!menu)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-white/70 transition hover:bg-white/5 hover:text-white">
            <Settings size={16} /> {t.settings}
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white/80 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-2 text-[#0A1628] hover:bg-slate-100 md:hidden" onClick={() => setSidebar(true)} aria-label="Open sidebar">
              <Menu size={22} />
            </button>
            <div className="md:hidden"><Logo /></div>
            <div className="hidden items-center gap-3 md:flex">
              <span className="font-semibold">{t.assistant}</span>
              <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> {t.online}
              </span>
            </div>
          </div>
          <button
            onClick={() => setLang(rtl ? "en" : "ar")}
            className="flex items-center overflow-hidden rounded-full border border-slate-200 text-xs font-semibold transition hover:border-[#0EA5A0]"
            aria-label="Toggle language"
          >
            <span className={`px-3 py-1.5 ${!rtl ? "bg-[#0A1628] text-white" : "text-slate-500"}`}>EN</span>
            <span className={`px-3 py-1.5 ${rtl ? "bg-[#0A1628] text-white" : "text-slate-500"}`}>عربي</span>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto">
          {!active ? (
            <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center px-5 py-10 text-center">
              <LogoMark size={72} />
              <div className="mt-6 text-sm font-extrabold uppercase tracking-[0.3em] text-[#C9A227]">TADAFUR</div>
              <h1 className="mt-3 text-balance text-3xl font-bold leading-tight md:text-4xl">{t.heroTitle}</h1>
              <p className="mt-3 text-slate-500">{t.heroSub} · {t.tagline}</p>
              <div className="mt-9 grid w-full gap-3 sm:grid-cols-2">
                {t.chips.map((c) => (
                  <button
                    key={c}
                    onClick={() => send(c)}
                    className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-start text-sm font-medium shadow-sm transition hover:-translate-y-0.5 hover:border-[#0EA5A0] hover:shadow-md"
                  >
                    <Sparkles size={16} className="mt-0.5 shrink-0 text-[#0EA5A0]" />
                    <span>{c}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 md:px-6">
              {active.messages.map((m, i) =>
                m.role === "user" ? (
                  <div key={i} className="td-in flex justify-end">
                    <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-ee-md bg-[#0EA5A0] px-4 py-3 text-[15px] leading-relaxed text-white shadow-sm">
                      {m.content}
                    </div>
                  </div>
                ) : (
                  <div key={i} className="td-in flex items-start gap-3">
                    <LogoMark size={34} />
                    <div className={`min-w-0 max-w-[88%] rounded-2xl rounded-ss-md border bg-white px-5 py-4 shadow-sm ${m.error ? "border-red-200" : "border-slate-200"}`}>
                      {m.error && (
                        <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-red-600">
                          <AlertTriangle size={14} /> Error
                        </div>
                      )}
                      <div className={`whitespace-pre-wrap text-[15px] leading-relaxed ${m.error ? "text-red-700" : ""}`}>{m.content}</div>
                      {!m.error && <SourcesPill sources={m.sources} label={t.sources} />}
                    </div>
                  </div>
                )
              )}
              {loading && (
                <div className="td-in flex items-start gap-3">
                  <LogoMark size={34} />
                  <div className="rounded-2xl rounded-ss-md border border-slate-200 bg-white px-5 py-3 shadow-sm"><Typing /></div>
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        <div className="shrink-0 bg-gradient-to-t from-[#F8FAFC] via-[#F8FAFC] to-transparent px-4 pb-4 pt-2 md:px-6">
          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="mx-auto flex max-w-3xl items-center gap-2 rounded-full border border-slate-200 bg-white p-2 ps-5 shadow-lg shadow-[#0A1628]/5 transition focus-within:border-[#0EA5A0] focus-within:ring-4 focus-within:ring-[#0EA5A0]/15"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.placeholder}
              className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] outline-none placeholder:text-slate-400"
            />
            <button
              type="button"
              onClick={startVoice}
              aria-label={t.mic}
              className={`grid h-10 w-10 place-items-center rounded-full transition hover:bg-slate-100 ${listening ? "animate-pulse bg-red-50 text-red-500" : "text-slate-500"}`}
            >
              <Mic size={19} />
            </button>
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label={t.send}
              className="grid h-11 w-11 place-items-center rounded-full bg-[#0EA5A0] text-white transition hover:bg-[#14B8A6] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send size={18} className={rtl ? "-scale-x-100" : ""} />
            </button>
          </form>
          <p className="mt-2 text-center text-xs text-slate-400">{t.disclaimer}</p>
        </div>
      </main>
    </div>
  );
}
