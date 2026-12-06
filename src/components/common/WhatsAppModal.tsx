import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Send,
  Share2,
  Smartphone,
  UserCheck,
  Car,
  X,
} from 'lucide-react';
import { buildWhatsAppAppUrl, buildWhatsAppUrl } from '../../utils/whatsapp';

export interface WhatsAppDispatchEndpoint {
  recipientLabel: string;
  recipientPhone: string;
  message: string;
}

export interface WhatsAppPairContext {
  bookingId: string;
  initialDirection: 'to-driver' | 'to-customer';
  toDriver: WhatsAppDispatchEndpoint;
  toCustomer: WhatsAppDispatchEndpoint;
}

interface WhatsAppModalProps {
  open: boolean;
  title: string;
  recipientLabel: string;
  recipientPhone: string;
  initialMessage: string;
  pairContext?: WhatsAppPairContext | null;
  onClose: () => void;
}

export const WhatsAppModal: React.FC<WhatsAppModalProps> = ({
  open,
  title,
  recipientLabel,
  recipientPhone,
  initialMessage,
  pairContext,
  onClose,
}) => {
  const [activeDirection, setActiveDirection] = useState<'to-driver' | 'to-customer'>(
    'to-driver'
  );
  const [message, setMessage] = useState(initialMessage);
  const [phone, setPhone] = useState(recipientPhone);
  const [copied, setCopied] = useState(false);
  const [sentDirections, setSentDirections] = useState<{
    'to-driver'?: boolean;
    'to-customer'?: boolean;
  }>({});

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setSentDirections({});
    if (pairContext) {
      setActiveDirection(pairContext.initialDirection);
      const active =
        pairContext.initialDirection === 'to-driver'
          ? pairContext.toDriver
          : pairContext.toCustomer;
      setMessage(active.message);
      setPhone(active.recipientPhone);
    } else {
      setMessage(initialMessage);
      setPhone(recipientPhone);
    }
  }, [open, initialMessage, recipientPhone, pairContext]);

  if (!open) return null;

  const activeEndpoint = pairContext
    ? activeDirection === 'to-driver'
      ? pairContext.toDriver
      : pairContext.toCustomer
    : null;

  const currentLabel = activeEndpoint ? activeEndpoint.recipientLabel : recipientLabel;
  const currentTitle = pairContext
    ? activeDirection === 'to-driver'
      ? `Send Customer Details to Driver (${pairContext.bookingId})`
      : `Send Driver Details to Customer (${pairContext.bookingId})`
    : title;

  const handleSwitchDirection = (dir: 'to-driver' | 'to-customer') => {
    if (!pairContext || dir === activeDirection) return;
    setActiveDirection(dir);
    const next = dir === 'to-driver' ? pairContext.toDriver : pairContext.toCustomer;
    setPhone(next.recipientPhone);
    setMessage(next.message);
    setCopied(false);
  };

  const waUrl = buildWhatsAppUrl(phone, message);
  const waAppUrl = buildWhatsAppAppUrl(phone, message);

  const markDispatched = () => {
    if (pairContext) {
      setSentDirections((prev) => ({ ...prev, [activeDirection]: true }));
    } else {
      onClose();
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: currentTitle,
          text: message,
        });
        markDispatched();
      } catch {
        // User cancelled native share sheet
      }
    }
  };

  const canShareNative =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/55 backdrop-blur-xs overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-emerald-600 text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageCircle className="w-5 h-5 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold truncate">{currentTitle}</h3>
              <p className="text-xs text-emerald-100 truncate">
                WhatsApp Dispatch Plugin — review, edit & open in WhatsApp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-emerald-700/70 transition-colors"
            aria-label="Close WhatsApp preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {pairContext ? (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => handleSwitchDirection('to-driver')}
                className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  activeDirection === 'to-driver'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-700'
                }`}
              >
                {sentDirections['to-driver'] ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">Customer → Driver</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchDirection('to-customer')}
                className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  activeDirection === 'to-customer'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-700'
                }`}
              >
                {sentDirections['to-customer'] ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Car className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">Driver → Customer</span>
              </button>
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Recipient ({currentLabel}) WhatsApp Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                WhatsApp Message Preview (Editable)
              </label>
              <div className="flex items-center gap-3">
                {canShareNative ? (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={handleCopy}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : null}
                  {copied ? 'Copied' : 'Copy text'}
                </button>
              </div>
            </div>
            <textarea
              rows={8}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {pairContext
              ? 'Send to one side and switch tabs above to dispatch the other side without closing this window.'
              : 'Opens the pre-filled chat in WhatsApp App or WhatsApp Web for your final tap to send.'}
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              {pairContext ? 'Done' : 'Cancel'}
            </button>
            <a
              href={waAppUrl}
              onClick={markDispatched}
              className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors inline-flex items-center gap-1.5"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>WhatsApp App</span>
            </a>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={markDispatched}
              className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors inline-flex items-center gap-1.5 shadow-sm"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Open WhatsApp Web</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
