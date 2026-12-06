import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AppDatabase, AppSection } from '../../types/models';
import {
  AgentChatMessage,
  AgentContent,
  AgentToolExecutors,
  runAgentConversationTurn,
} from '../../utils/aiAgent';
import { computeDashboardMetrics, computeNotifications } from '../../utils/calculations';
import { formatINR } from '../../utils/formatters';

interface AiAgentPanelProps {
  db: AppDatabase;
  executors: AgentToolExecutors;
  messages: AgentChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<AgentChatMessage[]>>;
  geminiHistory: AgentContent[];
  setGeminiHistory: React.Dispatch<React.SetStateAction<AgentContent[]>>;
  compact?: boolean;
  onClose?: () => void;
  onExpandFullView?: () => void;
}

const PROMPT_STARTERS = [
  'Summarize today’s trips, pending balances & urgent alerts',
  'Which drivers and vehicles are free today?',
  'List bookings missing a driver assignment',
  'Create a confirmed booking for Priya Nair tomorrow 09:00 AM from Delhi to Agra',
  'Audit vehicles with expiring insurance, fitness or permit',
  'Draft WhatsApp dispatch for our latest booking',
];

export const AiAgentPanel: React.FC<AiAgentPanelProps> = ({
  db,
  executors,
  messages,
  setMessages,
  geminiHistory,
  setGeminiHistory,
  compact = false,
  onClose,
  onExpandFullView,
}) => {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const metrics = computeDashboardMetrics(db);
  const alerts = computeNotifications(db);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || sending) return;

    if (!promptText) {
      setInput('');
    }

    const userMsg: AgentChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
      createdAt: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const turn = await runAgentConversationTurn({
        history: geminiHistory,
        userText: text,
        db,
        executors,
      });

      setGeminiHistory(turn.updatedHistory);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: turn.assistantText,
          createdAt: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          actions: turn.executedActions,
        },
      ]);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to communicate with MG TRAVELS AI Agent.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: message,
          createdAt: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          error: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleClear = () => {
    setMessages([]);
    setGeminiHistory([]);
  };

  return (
    <div
      className={`flex flex-col bg-white dark:bg-slate-900 ${
        compact
          ? 'h-full'
          : 'rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs h-[calc(100vh-11rem)] min-h-[540px]'
      }`}
    >
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1D63ED] to-[#0E3B8A] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Bot className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                MG TRAVELS AI Operations Agent
              </h2>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                <Sparkles className="w-3 h-3" />
                Dispatch & Fleet
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {metrics.todaysBookings} today • {metrics.upcomingBookings} upcoming •{' '}
              {formatINR(metrics.pendingPayments)} pending • {alerts.length} alerts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {messages.length > 0 ? (
            <button
              type="button"
              onClick={handleClear}
              className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
              title="Clear conversation"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          ) : null}

          {compact && onExpandFullView ? (
            <button
              type="button"
              onClick={onExpandFullView}
              className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
              title="Open full workspace"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Expand</span>
            </button>
          ) : null}

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              aria-label="Close AI Agent"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Live Context Strip */}
      <div className="px-4 sm:px-5 py-2 bg-[#F8FAFD] dark:bg-slate-950/60 border-b border-slate-200/80 dark:border-slate-800 grid grid-cols-4 gap-2 text-center shrink-0">
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 py-1.5 px-2">
          <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
            Active Fleet
          </div>
          <div className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {db.vehicles.filter((v) => v.availability === 'Available').length}/{db.vehicles.length}
          </div>
        </div>
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 py-1.5 px-2">
          <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
            Free Drivers
          </div>
          <div className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {db.drivers.filter((d) => d.availabilityStatus === 'Available').length}/
            {db.drivers.length}
          </div>
        </div>
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 py-1.5 px-2">
          <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
            Net Profit
          </div>
          <div className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums truncate">
            {formatINR(metrics.netProfit)}
          </div>
        </div>
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 py-1.5 px-2">
          <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
            Alerts
          </div>
          <div className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {alerts.length}
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {messages.length === 0 ? (
          <div className="space-y-4 py-2">
            <div className="rounded-2xl bg-[#F4F7FC] dark:bg-slate-800/70 border border-blue-100 dark:border-slate-700 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Ready to manage bookings, drivers, fleet & accounts</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Ask me to check driver/vehicle availability, create bookings with automatic
                conflict checking, assign drivers, log payments or fuel expenses, review
                expiring permits, or open WhatsApp dispatch messages.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Management Prompts
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PROMPT_STARTERS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => handleSend(starter)}
                    disabled={sending}
                    className="text-left min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-blue-400 hover:bg-blue-50/60 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#1D63ED] text-white rounded-br-md shadow-xs'
                    : msg.error
                      ? 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 rounded-bl-md'
                      : 'bg-[#F4F7FC] dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-md'
                }`}
              >
                {msg.error ? (
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    <span>{msg.text}</span>
                  </div>
                ) : (
                  msg.text
                )}
              </div>

              {msg.actions && msg.actions.length > 0 ? (
                <div className="mt-2 space-y-1.5 max-w-[92%] sm:max-w-[82%] w-full">
                  {msg.actions.map((act) => (
                    <div
                      key={act.id}
                      className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                        act.status === 'success'
                          ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                          : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {act.status === 'success' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{act.title}</div>
                          <div className="text-[11px] opacity-85 truncate">{act.detail}</div>
                        </div>
                      </div>

                      {act.targetSection ? (
                        <button
                          type="button"
                          onClick={() =>
                            executors.onNavigate(
                              act.targetSection as AppSection,
                              act.targetId
                            )
                          }
                          className="shrink-0 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50"
                        >
                          Open
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}

              <span className="mt-1 px-1 text-[10px] text-slate-400">
                {msg.createdAt}
              </span>
            </div>
          ))
        )}

        {sending ? (
          <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 rounded-xl px-3.5 py-2.5 w-fit">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Analyzing fleet state & executing actions...</span>
          </div>
        ) : null}

        <div ref={scrollEndRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask AI Agent to book a cab, assign driver, log expense, or summarize..."
            disabled={sending}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#F4F7FC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="min-h-[44px] px-4 rounded-xl bg-[#1D63ED] hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </div>
  );
};
