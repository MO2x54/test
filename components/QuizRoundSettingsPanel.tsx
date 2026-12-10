import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, Clock, Flame, Layers, Minus, Plus, Zap } from 'lucide-react';
import {
  AUTO_ADVANCE_OPTIONS,
  formatAutoAdvanceSummary,
  normalizeAutoAdvanceSec,
} from '../lib/autoAdvance';
import {
  getQuizDifficultyLabel,
  normalizeQuizDifficulty,
  QUIZ_DIFFICULTY_OPTIONS,
} from '../lib/quizDifficulty';
import { sound } from '../lib/sound';
import type { QuizDifficulty } from '../types/game';

interface SliderControlRowProps {
  id: string;
  label: string;
  icon: 'rounds' | 'time';
  value: number;
  min: number;
  max: number;
  step: number;
  unitLabel: string;
  shortUnit: string;
  isHost: boolean;
  onChange: (nextValue: number) => void;
}

function clampToStep(val: number, min: number, max: number, step: number): number {
  const clamped = Math.max(min, Math.min(max, val));
  const steps = Math.round((clamped - min) / step);
  return Math.max(min, Math.min(max, min + steps * step));
}

function SliderControlRow({
  id,
  label,
  icon,
  value,
  min,
  max,
  step,
  unitLabel,
  shortUnit: _shortUnit,
  isHost,
  onChange,
}: SliderControlRowProps) {
  const safeValue = clampToStep(value, min, max, step);
  const [draft, setDraft] = useState<number>(safeValue);
  const lastEmitAtRef = useRef<number>(0);
  const pendingTimerRef = useRef<number | null>(null);
  const latestDraftRef = useRef<number>(safeValue);

  useEffect(() => {
    setDraft(safeValue);
    latestDraftRef.current = safeValue;
  }, [safeValue]);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
      }
    };
  }, []);

  const commitImmediate = (next: number) => {
    const clean = clampToStep(next, min, max, step);
    setDraft(clean);
    latestDraftRef.current = clean;
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    lastEmitAtRef.current = Date.now();
    if (clean !== safeValue) {
      onChange(clean);
    }
  };

  const handleSliderInput = (next: number) => {
    const clean = clampToStep(next, min, max, step);
    setDraft(clean);
    latestDraftRef.current = clean;

    const now = Date.now();
    const elapsed = now - lastEmitAtRef.current;
    if (elapsed >= 120) {
      lastEmitAtRef.current = now;
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      onChange(clean);
    } else if (pendingTimerRef.current === null) {
      pendingTimerRef.current = window.setTimeout(() => {
        pendingTimerRef.current = null;
        lastEmitAtRef.current = Date.now();
        onChange(latestDraftRef.current);
      }, 120 - elapsed);
    }
  };

  const handleStep = (delta: number) => {
    if (!isHost) return;
    const next = clampToStep(draft + delta, min, max, step);
    if (next === draft) return;
    sound.click();
    commitImmediate(next);
  };

  const Icon = icon === 'rounds' ? Layers : Clock;
  const pct = max > min ? Math.round(((draft - min) / (max - min)) * 100) : 0;
  const quickPresets = (() => {
    const candidates =
      icon === 'rounds'
        ? [3, 5, 7, 8, 10, 12, 15, 20, 30]
        : [10, 15, 20, 30, 45, 60, 90];
    const valid = candidates.filter(
      (n) => n >= min && n <= max && (n - min) % step === 0,
    );
    if (valid.length >= 2) {
      if (valid.length <= 4) return valid;
      return [
        valid[0],
        valid[Math.floor(valid.length / 3)],
        valid[Math.floor((valid.length * 2) / 3)],
        valid[valid.length - 1],
      ].filter((v, idx, arr) => arr.indexOf(v) === idx);
    }
    const mid = clampToStep(Math.round((min + max) / 2), min, max, step);
    return [min, mid, max].filter((v, idx, arr) => arr.indexOf(v) === idx);
  })();

  return (
    <div className="w-full min-w-0 rounded-2xl bg-[#0F1117] border border-white/[0.08] p-3.5 sm:p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2.5 min-w-0">
        <label
          htmlFor={id}
          className="flex items-center gap-2 text-xs sm:text-[13px] font-bold text-zinc-100 min-w-0"
        >
          <Icon className="w-4 h-4 text-red-400 shrink-0" />
          <span className="truncate">{label}</span>
        </label>

        <div className="flex items-baseline gap-1 font-display font-extrabold text-red-300 tabular-nums whitespace-nowrap shrink-0">
          <span className="text-base sm:text-lg leading-none">{draft}</span>
          <span className="text-[11px] sm:text-xs font-semibold text-red-300/85">
            {unitLabel}
          </span>
        </div>
      </div>

      {isHost ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleStep(-step)}
              disabled={draft <= min}
              aria-label={`تقليل ${label}`}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#15171E] hover:bg-white/[0.1] disabled:opacity-35 disabled:hover:bg-[#15171E] border border-white/[0.1] text-zinc-100 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <div className="flex-1 min-w-0 flex items-center py-0.5">
              <input
                id={id}
                type="range"
                min={min}
                max={max}
                step={step}
                value={draft}
                onChange={(e) => handleSliderInput(Number(e.target.value))}
                onPointerUp={() => commitImmediate(latestDraftRef.current)}
                onTouchEnd={() => commitImmediate(latestDraftRef.current)}
                onKeyUp={() => commitImmediate(latestDraftRef.current)}
                aria-label={label}
                aria-valuemin={min}
                aria-valuemax={max}
                aria-valuenow={draft}
                aria-valuetext={`${draft} ${unitLabel}`}
                style={{ '--slider-pct': `${pct}%` } as CSSProperties}
                className="lammetna-slider"
              />
            </div>

            <button
              type="button"
              onClick={() => handleStep(step)}
              disabled={draft >= max}
              aria-label={`زيادة ${label}`}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#15171E] hover:bg-white/[0.1] disabled:opacity-35 disabled:hover:bg-[#15171E] border border-white/[0.1] text-zinc-100 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {quickPresets.length > 1 && (
            <div
              className={`grid gap-2 pt-0.5 ${
                quickPresets.length === 3
                  ? 'grid-cols-3'
                  : 'grid-cols-2 min-[380px]:grid-cols-4'
              }`}
            >
              {quickPresets.map((preset) => {
                const active = draft === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      sound.click();
                      commitImmediate(preset);
                    }}
                    className={`w-full min-w-0 min-h-[34px] px-2 rounded-xl text-[11px] sm:text-xs font-mono font-bold tabular-nums border inline-flex items-center justify-center whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                      active
                        ? 'bg-[#C81E2B]/20 border-[#E12D39] text-red-200'
                        : 'bg-[#15171E] border-white/[0.08] text-zinc-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {preset}
                    {_shortUnit ? ` ${_shortUnit}` : ''}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-zinc-400">
          تم ضبطها على{' '}
          <span className="text-zinc-200 font-semibold tabular-nums">
            {safeValue} {unitLabel}
          </span>
        </p>
      )}
    </div>
  );
}

export interface QuizRoundSettingsPanelProps {
  idPrefix: string;
  isHost: boolean;
  /** Number of questions / rounds */
  rounds: number;
  minRounds?: number;
  maxRounds?: number;
  roundsStep?: number;
  roundsLabel?: string;
  roundsUnit?: string;
  roundsShortUnit?: string;
  onRoundsChange: (nextRounds: number) => void;
  /** Time per question / round in seconds */
  durationSec: number;
  minDurationSec?: number;
  maxDurationSec?: number;
  durationStep?: number;
  durationLabel?: string;
  durationUnit?: string;
  durationShortUnit?: string;
  onDurationChange: (nextDurationSec: number) => void;
  /** Optional secondary timer (e.g. bluff writing duration in Ikhdaahom) */
  secondaryDuration?: {
    value: number;
    min: number;
    max: number;
    step: number;
    label: string;
    onChange: (nextSec: number) => void;
  };
  /** Speed bonus toggle switch */
  speedBonus?: boolean;
  speedBonusLabel?: string;
  speedBonusDescription?: string;
  onSpeedBonusChange?: (enabled: boolean) => void;
  hideSpeedBonus?: boolean;
  /** Auto-advance to next question/round selector */
  autoAdvance?: {
    value?: number;
    label?: string;
    onChange: (nextSec: number) => void;
  };
  /** Optional difficulty filter selector for quiz games */
  difficulty?: {
    value?: QuizDifficulty;
    label?: string;
    onChange: (nextDifficulty: QuizDifficulty) => void;
  };
}

export function QuizRoundSettingsPanel({
  idPrefix,
  isHost,
  rounds,
  minRounds = 5,
  maxRounds = 50,
  roundsStep = 1,
  roundsLabel = 'عدد الأسئلة',
  roundsUnit = 'سؤال',
  roundsShortUnit = 'سؤال',
  onRoundsChange,
  durationSec,
  minDurationSec = 10,
  maxDurationSec = 60,
  durationStep = 5,
  durationLabel = 'وقت كل سؤال',
  durationUnit = 'ثانية',
  durationShortUnit = 'ث',
  onDurationChange,
  secondaryDuration,
  speedBonus = false,
  speedBonusLabel = 'نقاط إضافية للأسرع',
  speedBonusDescription = 'نقاط أعلى للإجابات الأسرع',
  onSpeedBonusChange,
  hideSpeedBonus = false,
  autoAdvance,
  difficulty,
}: QuizRoundSettingsPanelProps) {
  const handleToggleSpeedBonus = () => {
    if (!isHost || !onSpeedBonusChange) return;
    sound.click();
    onSpeedBonusChange(!speedBonus);
  };

  return (
    <div className="flex flex-col gap-3 pt-3 border-t border-white/[0.08] min-w-0">
      {/* Numeric Controls: Stacked vertically for spacious sliders and preset pills */}
      <div className="grid grid-cols-1 gap-3 min-w-0">
        <SliderControlRow
          id={`${idPrefix}-rounds-slider`}
          label={roundsLabel}
          icon="rounds"
          value={rounds}
          min={minRounds}
          max={maxRounds}
          step={roundsStep}
          unitLabel={roundsUnit}
          shortUnit={roundsShortUnit}
          isHost={isHost}
          onChange={onRoundsChange}
        />

        <SliderControlRow
          id={`${idPrefix}-duration-slider`}
          label={durationLabel}
          icon="time"
          value={durationSec}
          min={minDurationSec}
          max={maxDurationSec}
          step={durationStep}
          unitLabel={durationUnit}
          shortUnit={durationShortUnit}
          isHost={isHost}
          onChange={onDurationChange}
        />

        {secondaryDuration && (
          <SliderControlRow
            id={`${idPrefix}-secondary-duration-slider`}
            label={secondaryDuration.label}
            icon="time"
            value={secondaryDuration.value}
            min={secondaryDuration.min}
            max={secondaryDuration.max}
            step={secondaryDuration.step}
            unitLabel="ثانية"
            shortUnit="ث"
            isHost={isHost}
            onChange={secondaryDuration.onChange}
          />
        )}
      </div>

      {/* Quiz Difficulty Selector Card */}
      {difficulty && (
        <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-100">
              <Flame className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span>{difficulty.label ?? 'مستوى الصعوبة'}</span>
            </div>
            <span className="text-xs text-red-300 font-semibold whitespace-nowrap">
              {getQuizDifficultyLabel(difficulty.value)}
            </span>
          </div>

          {isHost && (
            <div
              className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
              role="radiogroup"
              aria-label={difficulty.label ?? 'مستوى صعوبة الأسئلة'}
            >
              {QUIZ_DIFFICULTY_OPTIONS.map((opt) => {
                const current = normalizeQuizDifficulty(difficulty.value);
                const active = current === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      sound.click();
                      difficulty.onChange(opt.id);
                    }}
                    className={`w-full min-w-0 min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                      active
                        ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold'
                        : 'bg-[#15171E] border border-white/[0.08] text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {active && <Check className="w-3 h-3 text-red-300 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Speed Bonus Toggle Row */}
      {!hideSpeedBonus && onSpeedBonusChange && (
        <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] px-3.5 py-3 flex items-center justify-between gap-3.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-xl bg-[#C81E2B]/14 border border-[#E12D39]/25 flex items-center justify-center shrink-0">
              <Zap
                className={`w-4 h-4 transition-colors ${
                  speedBonus ? 'text-red-400' : 'text-zinc-500'
                }`}
              />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-bold text-white leading-snug">{speedBonusLabel}</p>
              <p className="text-[11px] text-zinc-400 leading-snug">{speedBonusDescription}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`text-[11px] font-bold whitespace-nowrap ${
                speedBonus ? 'text-red-300' : 'text-zinc-400'
              }`}
            >
              {speedBonus ? 'مفعّل' : 'مغلق'}
            </span>

            {isHost && (
              <button
                type="button"
                role="switch"
                aria-checked={speedBonus}
                aria-label={speedBonusLabel}
                onClick={handleToggleSpeedBonus}
                dir="ltr"
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                  speedBonus
                    ? 'bg-[#C81E2B] border-[#E12D39]'
                    : 'bg-zinc-700/80 border-white/[0.12]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                    speedBonus ? 'translate-x-5.5' : 'translate-x-1'
                  }`}
                />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Auto Advance Selector Card */}
      {autoAdvance && (
        <div className="rounded-2xl bg-[#0F1117] border border-white/[0.08] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-100">
              <Clock className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span>{autoAdvance.label ?? 'الانتقال للتالي'}</span>
            </div>
            {!isHost && (
              <span className="text-xs text-red-300 font-semibold whitespace-nowrap">
                {formatAutoAdvanceSummary(autoAdvance.value)}
              </span>
            )}
          </div>

          {isHost && (
            <div
              className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2"
              role="radiogroup"
              aria-label={autoAdvance.label ?? 'طريقة الانتقال للسؤال التالي'}
            >
              {AUTO_ADVANCE_OPTIONS.map((opt) => {
                const current = normalizeAutoAdvanceSec(autoAdvance.value);
                const active = current === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      sound.click();
                      autoAdvance.onChange(opt.value);
                    }}
                    className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-between gap-2 text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                      active
                        ? 'bg-[#C81E2B]/20 border border-[#E12D39] text-red-200 font-bold'
                        : 'bg-[#15171E] border border-white/[0.08] text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    <span className="leading-snug min-w-0 truncate">{opt.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-red-300 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
