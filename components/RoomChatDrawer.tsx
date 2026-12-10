import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { getAvatarById } from '../data/avatars';
import type { RoomChatMessage } from '../types/game';

const MAX_CHAT_LENGTH = 200;

interface RoomChatDrawerProps {
  messages: RoomChatMessage[];
  currentPlayerId: string;
  isInGame: boolean;
  isOpen: boolean;
  unreadCount: number;
  onOpenChange: (open: boolean) => void;
  onSendMessage: (text: string) => Promise<void> | void;
}

function formatShortTime(timestamp: number): string {
  if (!timestamp || !Number.isFinite(timestamp)) return '';
  try {
    return new Date(timestamp).toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    const d = new Date(timestamp);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
}

export const RoomChatDrawer: React.FC<RoomChatDrawerProps> = ({
  messages,
  currentPlayerId,
  isInGame,
  isOpen,
  unreadCount,
  onOpenChange,
  onSendMessage,
}) => {
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Auto-scroll to bottom on new messages while open
  useEffect(() => {
    if (!isOpen) return;
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [isOpen, messages.length]);

  // Focus input on desktop when opening & allow Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const timer =
      window.innerWidth >= 768
        ? window.setTimeout(() => inputRef.current?.focus(), 60)
        : null;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      if (timer !== null) {
        window.clearTimeout(timer);
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onOpenChange]);

  const trimmedDraft = draft.trim();
  const canSend = trimmedDraft.length > 0 && !isSending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim().slice(0, MAX_CHAT_LENGTH);
    if (!text || isSending) return;
    setIsSending(true);
    setDraft('');
    try {
      await onSendMessage(text);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      {/* Mobile backdrop when chat panel is open */}
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={() => onOpenChange(false)}
          className="md:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]"
        />
      )}

      <div
        className={`${
          isOpen
            ? `fixed inset-x-3 top-[62px] z-50 flex flex-col items-stretch md:inset-x-auto md:top-auto md:left-5 md:z-40 md:items-start ${
                isInGame ? 'md:bottom-5' : 'md:bottom-6'
              }`
            : `hidden md:flex fixed left-5 z-40 flex-col items-start ${
                isInGame ? 'bottom-5' : 'bottom-6'
              }`
        }`}
        dir="rtl"
      >
        {/* Collapsible chat panel */}
        {isOpen && (
          <div
            role="dialog"
            aria-label="دردشة الغرفة"
            className="w-full md:mb-2.5 md:w-[360px] h-[min(64svh,440px)] md:h-[min(66svh,460px)] rounded-2xl border border-white/15 bg-[#15171E]/95 backdrop-blur-xl shadow-2xl shadow-black/60 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/10 bg-[#1B1E28] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-white leading-tight truncate">
                    دردشة الغرفة
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-400 truncate">
                    {messages.length > 0
                      ? `${messages.length} رسالة في الجلسة`
                      : 'تواصل سريع مع لاعبي الغرفة'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="إغلاق الدردشة"
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages list */}
            <div
              ref={listRef}
              className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 scroll-smooth"
            >
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4 text-slate-400">
                  <MessageCircle className="w-9 h-9 text-slate-600 mb-2" />
                  <p className="text-sm font-bold text-slate-300">لا توجد رسائل بعد</p>
                  <p className="text-xs text-slate-500 mt-1">
                    ابدأ المحادثة مع باقي اللاعبين هنا!
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.playerId === currentPlayerId;
                  const avatar = getAvatarById(msg.senderAvatarId);
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 ${
                        isMine ? 'flex-row' : 'flex-row-reverse'
                      }`}
                    >
                      <div
                        className={`w-7 h-7 rounded-lg bg-gradient-to-br ${avatar.bgClass} border border-white/15 flex items-center justify-center text-sm shrink-0`}
                        title={msg.senderName}
                      >
                        {avatar.emoji}
                      </div>
                      <div
                        className={`max-w-[78%] rounded-2xl px-3 py-2 border ${
                          isMine
                            ? 'bg-indigo-600/90 border-indigo-400/40 text-white rounded-br-md'
                            : 'bg-white/[0.06] border-white/10 text-slate-100 rounded-bl-md'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span
                            className={`text-[11px] font-black truncate ${
                              isMine ? 'text-indigo-100' : 'text-indigo-300'
                            }`}
                          >
                            {isMine ? 'أنت' : msg.senderName}
                          </span>
                          <span
                            className={`text-[10px] font-semibold tabular-nums shrink-0 ${
                              isMine ? 'text-indigo-200/80' : 'text-slate-400'
                            }`}
                          >
                            {formatShortTime(msg.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs sm:text-[13px] font-medium leading-relaxed break-words whitespace-pre-wrap">
                          {msg.text}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Input composer */}
            <form
              onSubmit={handleSubmit}
              className="p-2.5 border-t border-white/10 bg-[#1B1E28] shrink-0"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.slice(0, MAX_CHAT_LENGTH))}
                  maxLength={MAX_CHAT_LENGTH}
                  placeholder="اكتب رسالة للغرفة..."
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-black/30 border border-white/10 focus:border-indigo-400/60 focus:outline-none text-xs sm:text-sm text-white placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label="إرسال الرسالة"
                  className="w-10 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              {draft.length >= 150 && (
                <div className="mt-1 flex justify-end">
                  <span
                    className={`text-[10px] font-bold tabular-nums ${
                      draft.length >= MAX_CHAT_LENGTH ? 'text-rose-400' : 'text-slate-400'
                    }`}
                  >
                    {draft.length}/{MAX_CHAT_LENGTH}
                  </span>
                </div>
              )}
            </form>
          </div>
        )}

        {/* Desktop-only floating toggle button (mobile uses Header icon) */}
        <button
          type="button"
          onClick={() => onOpenChange(!isOpen)}
          aria-label={isOpen ? 'إغلاق دردشة الغرفة' : 'فتح دردشة الغرفة'}
          className={`hidden md:flex relative h-11 px-3.5 rounded-2xl border shadow-xl shadow-black/40 items-center gap-2 font-black text-sm transition-all cursor-pointer ${
            isOpen
              ? 'bg-indigo-600 border-indigo-400/50 text-white'
              : 'bg-[#171A24]/95 hover:bg-[#1E2230] border-white/15 text-slate-100 backdrop-blur-md'
          }`}
        >
          <MessageCircle className="w-4 h-4 text-indigo-300 shrink-0" />
          <span>الدردشة</span>
          {unreadCount > 0 && !isOpen && (
            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-black flex items-center justify-center tabular-nums shadow-sm">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </div>
    </>
  );
};
