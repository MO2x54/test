import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Bot, Coins, Home, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getAvatarById } from '../../data/avatars';
import { BANK_GROUP_THEMES, getBankTile } from '../../data/bankBoard';
import { canTradeTile, hasBuildingsInColorGroup } from '../../lib/bankEngine';
import type { BankGameState, Player } from '../../types/game';

interface BankTradeModalProps {
  isOpen: boolean;
  game: BankGameState;
  players: Player[];
  currentPlayerId: string;
  initialTargetPlayerId?: string | null;
  onClose: () => void;
  onSubmitTrade: (offer: {
    toPlayerId: string;
    offerCash: number;
    requestCash: number;
    offerPropertyIndices: number[];
    requestPropertyIndices: number[];
  }) => Promise<void> | void;
}

export function BankTradeModal({
  isOpen,
  game,
  players,
  currentPlayerId,
  initialTargetPlayerId,
  onClose,
  onSubmitTrade,
}: BankTradeModalProps) {
  const eligibleOpponents = useMemo(() => {
    return players.filter(
      (p) =>
        p.id !== currentPlayerId &&
        game.turnOrder.includes(p.id) &&
        !game.bankruptIds[p.id],
    );
  }, [players, currentPlayerId, game.turnOrder, game.bankruptIds]);

  const [targetId, setTargetId] = useState<string>('');
  const [offerCash, setOfferCash] = useState<number>(0);
  const [requestCash, setRequestCash] = useState<number>(0);
  const [offerProps, setOfferProps] = useState<number[]>([]);
  const [requestProps, setRequestProps] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const preferred =
      initialTargetPlayerId &&
      eligibleOpponents.some((p) => p.id === initialTargetPlayerId)
        ? initialTargetPlayerId
        : eligibleOpponents[0]?.id ?? '';
    setTargetId(preferred);
    setOfferCash(0);
    setRequestCash(0);
    setOfferProps([]);
    setRequestProps([]);
  }, [isOpen, initialTargetPlayerId, eligibleOpponents]);

  const myCash = Math.max(0, game.cash[currentPlayerId] ?? 0);
  const targetCash = Math.max(0, game.cash[targetId] ?? 0);

  const myOwnedIndices = useMemo(() => {
    return Object.entries(game.properties ?? {})
      .filter(([, pr]) => pr.ownerId === currentPlayerId)
      .map(([idx]) => Number(idx))
      .sort((a, b) => a - b);
  }, [game.properties, currentPlayerId]);

  const targetOwnedIndices = useMemo(() => {
    if (!targetId) return [];
    return Object.entries(game.properties ?? {})
      .filter(([, pr]) => pr.ownerId === targetId)
      .map(([idx]) => Number(idx))
      .sort((a, b) => a - b);
  }, [game.properties, targetId]);

  const toggleOfferProp = (idx: number) => {
    setOfferProps((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx],
    );
  };

  const toggleRequestProp = (idx: number) => {
    setRequestProps((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx],
    );
  };

  const handleSelectTarget = (pid: string) => {
    setTargetId(pid);
    setRequestProps([]);
    setRequestCash(0);
  };

  const hasValidOffer =
    Boolean(targetId) &&
    (offerCash > 0 ||
      requestCash > 0 ||
      offerProps.length > 0 ||
      requestProps.length > 0);

  const estimateSideValue = (cashAmt: number, propIndices: number[]) => {
    let total = cashAmt;
    for (const idx of propIndices) {
      const tile = getBankTile(idx);
      const prop = game.properties[String(idx)];
      total += Math.round((tile.price ?? 0) * (prop?.mortgaged ? 0.5 : 1));
    }
    return total;
  };

  const offerTotalValue = estimateSideValue(offerCash, offerProps);
  const requestTotalValue = estimateSideValue(requestCash, requestProps);

  const handleSubmit = async () => {
    if (!hasValidOffer || submitting) return;
    setSubmitting(true);
    try {
      await onSubmitTrade({
        toPlayerId: targetId,
        offerCash: Math.min(myCash, Math.max(0, Math.floor(offerCash))),
        requestCash: Math.min(targetCash, Math.max(0, Math.floor(requestCash))),
        offerPropertyIndices: offerProps,
        requestPropertyIndices: requestProps,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bank-trade-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-2xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#15171E] border border-white/10 p-5 sm:p-6 space-y-5 shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
                  <ArrowLeftRight className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="bank-trade-modal-title"
                    className="font-display font-bold text-lg text-white"
                  >
                    عقد صفقة تبادل
                  </h2>
                  <p className="text-xs text-slate-400">
                    بادل عقاراتك أو مبالغك المالية مع أي لاعب نشط لإتمام المجموعات اللونية
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-white hover:bg-white/5 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {eligibleOpponents.length === 0 ? (
              <p className="text-sm text-slate-300 text-center py-6">
                لا يوجد لاعبون نشطون آخرون للتفاوض معهم حالياً.
              </p>
            ) : (
              <>
                {/* Opponent Selector */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-300">اختر الطرف الآخر:</p>
                  <div className="flex flex-wrap gap-2">
                    {eligibleOpponents.map((opp) => {
                      const av = getAvatarById(opp.avatarId);
                      const selected = opp.id === targetId;
                      return (
                        <button
                          key={opp.id}
                          type="button"
                          onClick={() => handleSelectTarget(opp.id)}
                          className={`min-h-[42px] px-3.5 py-1.5 rounded-2xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                            selected
                              ? 'bg-amber-400/15 border-amber-400 text-amber-200'
                              : 'bg-[#0F1117] border-white/[0.08] text-slate-300 hover:border-white/20'
                          }`}
                        >
                          <span>{av.emoji}</span>
                          <span>{opp.name}</span>
                          {opp.isBot && <Bot className="w-3.5 h-3.5 text-amber-300" />}
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            ({(game.cash[opp.id] ?? 0).toLocaleString('ar-EG')})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Two-Column Trade Builder */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* What You Offer */}
                  <div className="rounded-2xl bg-[#0F1117] border border-emerald-400/20 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-sm text-emerald-300">
                        ما تقدمه أنت
                      </h3>
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                        رصيدك: {myCash}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="offer-cash-input"
                        className="text-[11px] text-slate-400 flex items-center gap-1"
                      >
                        <Coins className="w-3.5 h-3.5 text-amber-400" />
                        <span>مبلغ نقدي تقدمه</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="offer-cash-input"
                          name={`bank_offer_cash_${targetId}`}
                          type="text"
                          inputMode="numeric"
                          dir="ltr"
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          aria-autocomplete="none"
                          data-form-type="other"
                          data-lpignore="true"
                          value={offerCash === 0 ? '' : String(offerCash)}
                          placeholder="0"
                          onChange={(e) => {
                            const digits = e.target.value
                              .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
                              .replace(/[^\d]/g, '');
                            setOfferCash(
                              Math.min(myCash, Math.max(0, Number(digits) || 0)),
                            );
                          }}
                          className="w-full min-h-[38px] rounded-xl bg-[#15171E] border border-white/10 px-3 text-base font-mono text-white focus:outline-none focus:border-red-500"
                        />
                        {offerCash > 0 && (
                          <button
                            type="button"
                            onClick={() => setOfferCash(0)}
                            className="text-[11px] px-2.5 min-h-[38px] rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                          >
                            صفر
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[50, 100, 200].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            disabled={offerCash + amt > myCash}
                            onClick={() =>
                              setOfferCash((c) => Math.min(myCash, c + amt))
                            }
                            className="text-[11px] px-2 py-1 rounded-lg bg-[#15171E] border border-white/10 hover:border-amber-400/50 disabled:opacity-40 font-mono text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                          >
                            +{amt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Home className="w-3.5 h-3.5 text-emerald-400" />
                        <span>عقاراتك المتاحة للتبادل</span>
                      </p>
                      {myOwnedIndices.length === 0 ? (
                        <p className="text-xs text-slate-500">لا تملك عقارات حالياً.</p>
                      ) : (
                        <div className="space-y-1 max-h-40 overflow-y-auto pl-1">
                          {myOwnedIndices.map((idx) => {
                            const tile = getBankTile(idx);
                            const prop = game.properties[String(idx)];
                            const tradable = canTradeTile(game, currentPlayerId, idx);
                            const hasBuildings = hasBuildingsInColorGroup(game, tile);
                            const checked = offerProps.includes(idx);
                            const hex = tile.colorGroup
                              ? BANK_GROUP_THEMES[tile.colorGroup].hex
                              : '#94A3B8';

                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={!tradable}
                                onClick={() => toggleOfferProp(idx)}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs transition-colors text-right cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                  checked
                                    ? 'bg-emerald-500/15 border-emerald-400 text-white'
                                    : 'bg-[#15171E] border-white/[0.06] text-slate-300 hover:border-white/20'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: hex }}
                                  />
                                  <span className="truncate font-semibold">{tile.name}</span>
                                </span>
                                <span className="font-mono text-[11px] text-slate-400 shrink-0">
                                  {hasBuildings
                                    ? 'بها مبانٍ'
                                    : prop?.mortgaged
                                      ? 'مجمّد'
                                      : tile.price}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* What You Request */}
                  <div className="rounded-2xl bg-[#0F1117] border border-amber-400/20 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-sm text-amber-300">
                        ما تطلبه منه
                      </h3>
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                        رصيده: {targetCash}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="request-cash-input"
                        className="text-[11px] text-slate-400 flex items-center gap-1"
                      >
                        <Coins className="w-3.5 h-3.5 text-amber-400" />
                        <span>مبلغ نقدي تطلبه</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="request-cash-input"
                          name={`bank_request_cash_${targetId}`}
                          type="text"
                          inputMode="numeric"
                          dir="ltr"
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          aria-autocomplete="none"
                          data-form-type="other"
                          data-lpignore="true"
                          value={requestCash === 0 ? '' : String(requestCash)}
                          placeholder="0"
                          onChange={(e) => {
                            const digits = e.target.value
                              .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
                              .replace(/[^\d]/g, '');
                            setRequestCash(
                              Math.min(targetCash, Math.max(0, Number(digits) || 0)),
                            );
                          }}
                          className="w-full min-h-[38px] rounded-xl bg-[#15171E] border border-white/10 px-3 text-base font-mono text-white focus:outline-none focus:border-red-500"
                        />
                        {requestCash > 0 && (
                          <button
                            type="button"
                            onClick={() => setRequestCash(0)}
                            className="text-[11px] px-2.5 min-h-[38px] rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                          >
                            صفر
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[50, 100, 200].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            disabled={requestCash + amt > targetCash}
                            onClick={() =>
                              setRequestCash((c) => Math.min(targetCash, c + amt))
                            }
                            className="text-[11px] px-2 py-1 rounded-lg bg-[#15171E] border border-white/10 hover:border-amber-400/50 disabled:opacity-40 font-mono text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                          >
                            +{amt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Home className="w-3.5 h-3.5 text-amber-400" />
                        <span>عقاراته المتاحة للطلب</span>
                      </p>
                      {targetOwnedIndices.length === 0 ? (
                        <p className="text-xs text-slate-500">لا يملك عقارات حالياً.</p>
                      ) : (
                        <div className="space-y-1 max-h-40 overflow-y-auto pl-1">
                          {targetOwnedIndices.map((idx) => {
                            const tile = getBankTile(idx);
                            const prop = game.properties[String(idx)];
                            const tradable = canTradeTile(game, targetId, idx);
                            const hasBuildings = hasBuildingsInColorGroup(game, tile);
                            const checked = requestProps.includes(idx);
                            const hex = tile.colorGroup
                              ? BANK_GROUP_THEMES[tile.colorGroup].hex
                              : '#94A3B8';

                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={!tradable}
                                onClick={() => toggleRequestProp(idx)}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs transition-colors text-right cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                  checked
                                    ? 'bg-amber-400/15 border-amber-400 text-white'
                                    : 'bg-[#15171E] border-white/[0.06] text-slate-300 hover:border-white/20'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: hex }}
                                  />
                                  <span className="truncate font-semibold">{tile.name}</span>
                                </span>
                                <span className="font-mono text-[11px] text-slate-400 shrink-0">
                                  {hasBuildings
                                    ? 'بها مبانٍ'
                                    : prop?.mortgaged
                                      ? 'مجمّد'
                                      : tile.price}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Valuation Summary & Footer */}
                <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-4 tabular-nums">
                    <span className="text-slate-300">
                      قيمة عرضك:{' '}
                      <strong className="font-mono text-emerald-300">
                        {offerTotalValue}
                      </strong>
                    </span>
                    <span className="text-slate-500">مقابل</span>
                    <span className="text-slate-300">
                      قيمة طلبك:{' '}
                      <strong className="font-mono text-amber-300">
                        {requestTotalValue}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[42px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/10 text-slate-200 font-semibold cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      disabled={!hasValidOffer || submitting}
                      onClick={() => void handleSubmit()}
                      className="min-h-[42px] px-5 rounded-xl bg-[#C81E2B] hover:bg-[#DC2626] disabled:opacity-45 text-white font-display font-extrabold cursor-pointer disabled:cursor-not-allowed"
                    >
                      إرسال عرض الصفقة
                    </motion.button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
