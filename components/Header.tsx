import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Info,
  Loader2,
  LogOut,
  MessageCircle,
  Search,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { RealtimeConnectionStatus } from '../lib/firebaseConfig';
import { sound } from '../lib/sound';
import type { GameId } from '../types/game';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  inRoom: boolean;
  activeGameId?: GameId | null;
  isMuted: boolean;
  connectionStatus: RealtimeConnectionStatus;
  isReconnecting?: boolean;
  showChat?: boolean;
  isChatOpen?: boolean;
  unreadChatCount?: number;
  onToggleChat?: () => void;
  onOpenGameSearch?: () => void;
  onOpenGameGuide?: (gameId: GameId) => void;
  onToggleMute: () => void;
  onLeaveRoom?: () => void;
}

export function Header({
  inRoom,
  activeGameId,
  isMuted,
  connectionStatus,
  isReconnecting = false,
  showChat = false,
  isChatOpen = false,
  unreadChatCount = 0,
  onToggleChat,
  onOpenGameSearch,
  onOpenGameGuide,
  onToggleMute,
  onLeaveRoom,
}: HeaderProps) {
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [justReconnected, setJustReconnected] = useState(false);
  const wasReconnectingRef = useRef(false);

  const showReconnecting =
    inRoom && (connectionStatus === 'disconnected' || isReconnecting);

  useEffect(() => {
    if (showReconnecting) {
      wasReconnectingRef.current = true;
      setJustReconnected(false);
      return;
    }
    if (wasReconnectingRef.current && inRoom && connectionStatus === 'connected') {
      wasReconnectingRef.current = false;
      setJustReconnected(true);
      const timer = window.setTimeout(() => setJustReconnected(false), 2600);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [showReconnecting, inRoom, connectionStatus]);

  useEffect(() => {
    if (!inRoom) {
      setConfirmLeave(false);
      wasReconnectingRef.current = false;
      setJustReconnected(false);
    }
  }, [inRoom]);

  useEffect(() => {
    if (!confirmLeave) return;
    const timer = window.setTimeout(() => setConfirmLeave(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmLeave]);

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0C10]/88 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4">
        <BrandLogo size="sm" />

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {showReconnecting && (
            <span
              role="status"
              aria-live="polite"
              className="min-h-[36px] px-2 sm:px-3 rounded-xl border border-amber-400/35 bg-amber-500/12 text-amber-200 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {connectionStatus === 'disconnected' ? (
                <WifiOff className="w-3.5 h-3.5 text-rose-400 shrink-0 animate-pulse" />
              ) : (
                <Loader2 className="w-3.5 h-3.5 text-amber-300 shrink-0 animate-spin" />
              )}
              <span className="hidden min-[420px]:inline">يعيد الاتصال...</span>
            </span>
          )}

          {!showReconnecting && justReconnected && (
            <span
              role="status"
              aria-live="polite"
              className="min-h-[36px] px-2 sm:px-3 rounded-xl border border-emerald-400/35 bg-emerald-500/12 text-emerald-200 text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">تمت استعادة الاتصال</span>
              <span className="sm:hidden">متصل</span>
            </span>
          )}

          {onOpenGameSearch && (
            <button
              type="button"
              onClick={onOpenGameSearch}
              aria-label="بحث سريع عن الألعاب"
              title="بحث سريع عن الألعاب (Ctrl+K)"
              className="min-h-[36px] sm:min-h-[40px] min-w-[36px] sm:min-w-[40px] px-2 sm:px-2.5 rounded-xl border border-white/[0.1] bg-[#15171E] hover:border-red-500/45 hover:bg-[#1C1F2A] text-zinc-200 hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
            >
              <Search className="w-4 h-4 text-red-400 shrink-0" />
              <span className="hidden md:inline text-xs">بحث</span>
            </button>
          )}

          {activeGameId && onOpenGameGuide && (
            <button
              type="button"
              onClick={() => onOpenGameGuide(activeGameId)}
              aria-label="كيف تلعب؟"
              title="تعليمات اللعبة وقواعدها"
              className="min-h-[36px] sm:min-h-[40px] min-w-[36px] sm:min-w-[40px] px-2 sm:px-3 rounded-xl border border-[#C81E2B]/45 bg-[#C81E2B]/15 hover:bg-[#C81E2B]/25 text-red-200 hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
            >
              <Info className="w-4 h-4 text-red-300 shrink-0" />
              <span className="hidden sm:inline">كيف تلعب؟</span>
            </button>
          )}

          {showChat && onToggleChat && (
            <button
              type="button"
              onClick={() => {
                sound.click();
                onToggleChat();
              }}
              aria-label={isChatOpen ? 'إغلاق دردشة الغرفة' : 'فتح دردشة الغرفة'}
              aria-expanded={isChatOpen}
              title="دردشة الغرفة"
              className={`md:hidden relative min-h-[36px] min-w-[36px] px-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 ${
                isChatOpen
                  ? 'border-indigo-400/55 bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                  : 'border-white/[0.1] bg-[#15171E] hover:border-indigo-400/45 hover:bg-[#1C1F2A] text-zinc-200 hover:text-white'
              }`}
            >
              <MessageCircle
                className={`w-4 h-4 shrink-0 ${isChatOpen ? 'text-white' : 'text-indigo-300'}`}
              />
              {unreadChatCount > 0 && !isChatOpen && (
                <span className="absolute -top-1.5 -left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E12D39] ring-2 ring-[#0B0C10] text-white text-[10px] font-black flex items-center justify-center tabular-nums shadow-sm">
                  {unreadChatCount > 99 ? '99+' : unreadChatCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'تشغيل المؤثرات الصوتية' : 'كتم المؤثرات الصوتية'}
            aria-pressed={!isMuted}
            title={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className={`min-h-[36px] sm:min-h-[40px] min-w-[36px] sm:min-w-[40px] px-2 sm:px-3 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 cursor-pointer ${
              isMuted
                ? 'border-white/[0.09] bg-[#15171E] text-zinc-400 hover:text-white hover:border-white/20'
                : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
            }`}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 shrink-0" />
            ) : (
              <Volume2 className="w-4 h-4 shrink-0 text-emerald-300" />
            )}
            <span className="hidden sm:inline">{isMuted ? 'صامت' : 'الصوت'}</span>
          </button>

          {inRoom && onLeaveRoom && (
            confirmLeave ? (
              <div className="inline-flex items-center gap-1 rounded-xl border border-rose-400/45 bg-rose-950/60 p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmLeave(false);
                    onLeaveRoom();
                  }}
                  className="min-h-[30px] sm:min-h-[32px] px-2 sm:px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>تأكيد</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmLeave(false)}
                  aria-label="إلغاء المغادرة"
                  className="min-h-[30px] sm:min-h-[32px] min-w-[30px] sm:min-w-[32px] rounded-lg bg-[#15171E] hover:bg-white/10 text-zinc-300 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setConfirmLeave(true);
                }}
                aria-label="مغادرة الغرفة"
                title="مغادرة الغرفة"
                className="min-h-[36px] sm:min-h-[40px] min-w-[36px] sm:min-w-[40px] px-2 sm:px-3.5 rounded-xl border border-white/[0.1] bg-[#15171E] text-zinc-300 hover:border-rose-400/45 hover:bg-rose-950/45 hover:text-rose-100 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0 text-rose-300" />
                <span className="hidden min-[400px]:inline">مغادرة</span>
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
}
