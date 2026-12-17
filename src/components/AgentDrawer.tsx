import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { api, type AgentChatResponse } from '../api/client';
import { useToast } from './Toast';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: AgentChatResponse['mode'];
  actions?: AgentChatResponse['actions'];
  links?: AgentChatResponse['links'];
  error?: boolean;
  retryPrompt?: string;
}

const SUGGESTED_PROMPTS = [
  'Give me a pipeline briefing',
  'What follow-ups are overdue?',
  'Show deals in Negotiation',
  'Add deal Cloud Security Audit for $40k at Acme Cloud Systems',
  'Log call with Priya Nair: Confirmed timeline, follow up tomorrow',
];

function renderFormattedLine(line: string): ReactNode[] {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={i} className="font-bold text-slate-900">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-[#ecad0a]/25 text-slate-900 text-[12px] font-mono border border-slate-300"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return tok;
  });
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-2 text-sm text-slate-800 leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;

        const headingMatch = /^#{1,3}\s+(.+)$/.exec(trimmed);
        if (headingMatch) {
          return (
            <h4
              key={idx}
              className="pt-1 text-xs font-display font-bold uppercase tracking-wider text-slate-900"
            >
              {renderFormattedLine(headingMatch[1])}
            </h4>
          );
        }

        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 w-2 h-2 rounded-full bg-[#209dd7] border border-slate-900 shrink-0" />
              <span className="flex-1">{renderFormattedLine(trimmed.slice(2))}</span>
            </div>
          );
        }

        const numberedMatch = /^(\d+)\.\s+(.+)$/.exec(trimmed);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-0.5 min-w-[1.25rem] text-xs font-bold text-[#753991] shrink-0">
                {numberedMatch[1]}.
              </span>
              <span className="flex-1">{renderFormattedLine(numberedMatch[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{renderFormattedLine(trimmed)}</p>;
      })}
    </div>
  );
}

interface AgentDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function AgentDrawer({ open, onClose }: AgentDrawerProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const res = await api.agentChat({
        message: trimmed,
        history: messages.map((m) => ({ role: m.role, content: m.content })),
        provider: 'auto',
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        mode: res.mode,
        actions: res.actions,
        links: res.links,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (res.mutated) {
        window.dispatchEvent(new Event('crm:data-changed'));
        if (res.actions.length > 0) {
          showToast(res.actions[0].summary);
        }
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: (err as Error).message,
          error: true,
          retryPrompt: trimmed,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  if (!open) return null;

  return (
    <div
      className="agent-backdrop-in fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      onClick={onClose}
    >
      <aside
        aria-label="CRM Agent"
        onClick={(e) => e.stopPropagation()}
        className="agent-drawer-in w-full sm:w-[440px] h-full bg-white border-l-2 border-slate-900 shadow-2xl flex flex-col"
      >
        <div className="px-4 py-3.5 border-b-2 border-slate-900 bg-[#f4f1ea] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`relative w-9 h-9 rounded-lg bg-[#ecad0a] border-2 border-slate-900 shadow-[2px_2px_0_#0f172a] text-slate-900 flex items-center justify-center ${
                sending ? 'agent-bot-thinking' : 'agent-bot-idle'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span
                className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border border-slate-900 ${
                  sending ? 'bg-[#209dd7] animate-ping' : 'bg-emerald-500'
                }`}
              />
            </div>
            <div>
              <h2 className="text-sm font-display font-bold text-slate-900">CRM Agent</h2>
              <p className="text-xs text-slate-600">Your local deal sidekick</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="p-1.5 rounded-md border-2 border-transparent hover:border-slate-900 bg-white text-slate-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close CRM Agent"
              className="p-1.5 rounded-md border-2 border-transparent hover:border-slate-900 bg-white text-slate-700 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#f4f1ea]/50">
          {messages.length === 0 ? (
            <div className="space-y-4 py-2">
              <div className="quirky-card-sm p-4 space-y-1.5">
                <p className="text-sm font-display font-bold text-slate-900">
                  Tell me what to check or update.
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Ask for a pipeline briefing, check overdue follow-ups, create deals or contacts,
                  move stages, or log calls and notes straight to SQLite.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-display font-bold uppercase tracking-wider text-slate-600">
                  Quick commands
                </div>
                <div className="flex flex-col gap-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="text-left px-3 py-2 rounded-lg border-2 border-slate-900 shadow-[2px_2px_0_#0f172a] hover:shadow-[3px_3px_0_#0f172a] hover:-translate-y-0.5 bg-white hover:bg-[#ecad0a]/20 text-xs font-semibold text-slate-800 transition-all flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span>{prompt}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`agent-msg-in flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[85%] px-3.5 py-2.5 rounded-xl border-2 border-slate-900 shadow-[2px_2px_0_#0f172a] bg-[#209dd7] text-white text-sm font-medium">
                    {msg.content}
                  </div>
                ) : (
                  <div
                    className={`w-full rounded-xl border-2 border-slate-900 shadow-[3px_3px_0_#0f172a] p-3.5 space-y-2.5 ${
                      msg.error ? 'bg-rose-50 text-rose-800' : 'bg-white'
                    }`}
                  >
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {msg.actions.map((act, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 border-2 border-slate-900 text-emerald-900 text-[11px] font-bold"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{act.summary}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    <FormattedReply text={msg.content} />

                    {msg.error && msg.retryPrompt && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={sending}
                          onClick={() => {
                            setMessages((prev) => prev.filter((m) => m.id !== msg.id));
                            void sendMessage(msg.retryPrompt!);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border-2 border-slate-900 bg-white hover:bg-[#ecad0a] text-xs font-bold text-slate-900 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Retry</span>
                        </button>
                      </div>
                    )}

                    {msg.links && msg.links.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {msg.links.map((link) => (
                          <button
                            key={link.to}
                            type="button"
                            onClick={() => navigate(link.to)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border-2 border-slate-900 bg-[#f4f1ea] hover:bg-[#ecad0a] text-xs font-bold text-slate-900 transition-colors cursor-pointer"
                          >
                            <span>{link.label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="agent-msg-in flex items-start">
              <div className="px-3.5 py-2.5 rounded-xl border-2 border-slate-900 shadow-[2px_2px_0_#0f172a] bg-white flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Thinking</span>
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="agent-dot-1 w-2 h-2 rounded-full bg-[#ecad0a] border border-slate-900" />
                  <span className="agent-dot-2 w-2 h-2 rounded-full bg-[#209dd7] border border-slate-900" />
                  <span className="agent-dot-3 w-2 h-2 rounded-full bg-[#753991] border border-slate-900" />
                </span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSubmit} className="p-3 border-t-2 border-slate-900 bg-white">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask or command (e.g. Move Fleet Dispatch to Won)..."
              className="flex-1 px-3 py-2 text-sm border-2 border-slate-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#209dd7]/40"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="quirky-btn-primary p-2.5 rounded-lg disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
