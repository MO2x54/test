import { useState, type FormEvent } from 'react';
import { Check, PlusCircle } from 'lucide-react';
import type { WyrQuestion } from '../../types/game';

interface WyrCustomQuestionFormProps {
  customQuestions: WyrQuestion[];
  onAddQuestion: (optionA: string, optionB: string) => Promise<boolean>;
  compact?: boolean;
}

export function WyrCustomQuestionForm({
  customQuestions,
  onAddQuestion,
  compact = false,
}: WyrCustomQuestionFormProps) {
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const canSubmit = optionA.trim().length >= 3 && optionB.trim().length >= 3 && !isSubmitting;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setIsSubmitting(true);
    try {
      const ok = await onAddQuestion(optionA.trim(), optionB.trim());
      if (ok) {
        setOptionA('');
        setOptionB('');
        setJustAdded(true);
        window.setTimeout(() => setJustAdded(false), 2400);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={compact ? 'space-y-3' : 'space-y-3.5'}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <PlusCircle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>أضف سؤال «لو خُيّرت» من تأليفك</span>
        </div>
        {customQuestions.length > 0 && (
          <span className="text-xs text-amber-300 font-medium tabular-nums">
            {customQuestions.length}{' '}
            {customQuestions.length === 1 ? 'سؤال مضاف' : 'أسئلة مضافة'}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={optionA}
            onChange={(e) => setOptionA(e.target.value)}
            maxLength={110}
            placeholder="الخيار أ (مثال: تسافر القمر مجاناً...)"
            aria-label="الخيار أ للسؤال المخصص"
            className="w-full min-h-[46px] px-3.5 rounded-2xl bg-[#0F1117] border border-white/10 focus:border-red-500 focus:outline-none text-base text-white placeholder:text-slate-500 transition-colors"
          />
          <input
            type="text"
            value={optionB}
            onChange={(e) => setOptionB(e.target.value)}
            maxLength={110}
            placeholder="الخيار ب (مثال: تاخد ٥ مليون جنيه...)"
            aria-label="الخيار ب للسؤال المخصص"
            className="w-full min-h-[46px] px-3.5 rounded-2xl bg-[#0F1117] border border-white/10 focus:border-sky-400 focus:outline-none text-base text-white placeholder:text-slate-500 transition-colors"
          />
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="text-xs text-slate-400">
            {justAdded ? (
              <span className="text-emerald-300 font-semibold inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <span>تمت إضافة سؤالك لقائمة الأسئلة!</span>
              </span>
            ) : (
              'يمكن لأي لاعب في الغرفة إضافة أسئلة تظهر للجميع في الجولات.'
            )}
          </span>

          <button
            type="submit"
            disabled={!canSubmit}
            className="min-h-[42px] px-4 rounded-xl bg-amber-400/15 border border-amber-400/40 hover:bg-amber-400/25 disabled:opacity-45 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>إضافة السؤال</span>
          </button>
        </div>
      </form>

      {!compact && customQuestions.length > 0 && (
        <ul className="space-y-1.5 pt-2 border-t border-white/[0.06] max-h-36 overflow-y-auto">
          {customQuestions.slice(-5).map((q) => (
            <li
              key={q.id}
              className="text-xs text-slate-300 flex items-baseline justify-between gap-2 bg-[#0F1117] rounded-xl px-3 py-2"
            >
              <span className="truncate">
                <strong className="text-amber-300">أ:</strong> {q.optionA}{' '}
                <span className="text-slate-500">أو</span>{' '}
                <strong className="text-sky-300">ب:</strong> {q.optionB}
              </span>
              {q.authorName && (
                <span className="text-slate-500 shrink-0">· {q.authorName}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
