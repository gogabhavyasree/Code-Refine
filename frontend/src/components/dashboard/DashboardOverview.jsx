import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Award,
  CalendarDays,
  Code2,
  History,
  Play,
  ScanSearch,
  Sparkles,
  Zap,
} from 'lucide-react';
import developerGirl3d from '../../assets/developer-girl-3d.png';

const TYPED_LINES = [
  'def refine_code(ast): return optimize(ast)',
  'const score = analyzeQuality(sourceCode);',
  'for item in lookupMap: result.append(item)',
];

function DeveloperTypingIllustration() {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);

  const activePhrase = TYPED_LINES[phraseIndex];

  useEffect(() => {
    const isComplete = charCount >= activePhrase.length;
    const timeout = window.setTimeout(
      () => {
        if (!isComplete) {
          setCharCount((c) => c + 1);
        } else {
          setCharCount(0);
          setPhraseIndex((idx) => (idx + 1) % TYPED_LINES.length);
        }
      },
      isComplete ? 1600 : 58
    );

    return () => window.clearTimeout(timeout);
  }, [charCount, activePhrase]);

  const typedText = activePhrase.slice(0, charCount);

  return (
    <div className="relative flex w-full max-w-[440px] flex-col items-center justify-center select-none">
      {/* Subtle Floating Symbols outside character edges */}
      <span
        aria-hidden="true"
        className="animate-float-symbol-alt absolute left-0 top-1 rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#087A55] shadow-xs"
      >
        &#123; &#125;
      </span>
      <span
        aria-hidden="true"
        className="animate-float-symbol absolute right-0 top-1 rounded-lg border border-[#C8E4D3] bg-[#DCEFE5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#173C30] shadow-xs"
      >
        fn()
      </span>

      {/* Exact 3D Cartoon Girl Developer Image */}
      <img
        src={developerGirl3d}
        alt="3D cartoon female developer typing code on a laptop"
        className="h-auto w-full max-w-[390px] rounded-2xl object-contain"
      />

      {/* Smooth Typing Bar + Blinking Cursor + "Typing..." Indicator */}
      <div className="mt-2 flex w-full items-center justify-between gap-2 rounded-xl border border-[#C8E4D3] bg-[#FFFFFF] px-3.5 py-2.5 shadow-xs">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 font-mono text-xs text-[#173C30]">
          <span className="shrink-0 font-bold text-[#087A55]">&gt;</span>
          <span className="truncate">{typedText}</span>
          <span
            aria-hidden="true"
            className="animate-blink-cursor inline-block h-4 w-[2px] shrink-0 bg-[#087A55]"
          />
        </div>
        <span className="shrink-0 rounded-full bg-[#DCEFE5] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#173C30]">
          Typing...
        </span>
      </div>
    </div>
  );
}

function parseEntryDate(entry) {
  const raw = entry?.created_at || entry?.timestamp || entry?.review_date;
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

export default function DashboardOverview({
  displayName,
  historyItems = [],
  optimizationItems = [],
  onStartReviewing,
  onNavigate,
}) {
  const totalReviews = historyItems.length;
  const totalOptimizations = optimizationItems.length;

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const allRecords = [...historyItems, ...optimizationItems];

  const thisWeekCount = allRecords.filter((item) => {
    const d = parseEntryDate(item);
    return d && d.getTime() >= sevenDaysAgo;
  }).length;

  const scoredValues = allRecords
    .map((item) => Number(item?.quality_score ?? item?.score))
    .filter((n) => Number.isFinite(n));

  const averageScore =
    scoredValues.length > 0
      ? Math.round(
          scoredValues.reduce((sum, val) => sum + val, 0) / scoredValues.length
        )
      : null;

  const metricCards = [
    {
      label: 'Total Reviews',
      value: totalReviews,
      helper: 'Saved code analyses',
      icon: ScanSearch,
    },
    {
      label: 'Optimizations',
      value: totalOptimizations,
      helper: 'Refactored submissions',
      icon: Sparkles,
    },
    {
      label: 'This Week',
      value: thisWeekCount,
      helper: 'Last 7 days activity',
      icon: CalendarDays,
    },
    {
      label: 'Average Score',
      value: averageScore !== null ? `${averageScore}%` : '—',
      helper:
        scoredValues.length > 0
          ? `Across ${scoredValues.length} scored runs`
          : 'No scored runs yet',
      icon: Award,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Enlarged Welcome Back Banner */}
      <section className="overflow-hidden rounded-2xl border border-[#C8E4D3] bg-[#FFFFFF] p-6 shadow-[0_8px_28px_-10px_rgba(6,75,60,0.12)] sm:p-9 lg:p-10">
        <div className="grid min-h-[290px] grid-cols-1 items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C8E4D3] bg-[#DCEFE5] px-3.5 py-1.5 text-xs font-semibold text-[#173C30]">
              <Sparkles className="h-3.5 w-3.5 text-[#087A55]" />
              <span>AI Code Intelligence Workspace</span>
            </div>

            <div className="space-y-3">
              <h2 className="text-3xl font-bold tracking-tight text-[#173C30] sm:text-4xl">
                Welcome Back, {displayName}!
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-[#668276] sm:text-base">
                Inspect bugs, measure code complexity, and refine your source code with
                CodeRefine AI. Ready to run your next analysis?
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onStartReviewing}
                className="inline-flex h-11 cursor-pointer items-center gap-2.5 rounded-xl bg-[#087A55] px-6 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#065E43]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Reviewing</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('optimize')}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#C8E4D3] bg-[#DCEFE5]/65 px-5 text-sm font-semibold text-[#173C30] transition-colors hover:bg-[#DCEFE5]"
              >
                <Zap className="h-4 w-4 text-[#087A55]" />
                <span>Optimize Code</span>
              </button>
            </div>
          </div>

          <div className="flex justify-center rounded-2xl border border-[#C8E4D3] bg-[#EAF5EF] p-5 sm:p-6">
            <DeveloperTypingIllustration />
          </div>
        </div>
      </section>

      {/* 2. Metric Cards: Total Reviews, Optimizations, This Week, Average Score */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map(({ label, value, helper, icon: Icon }) => (
          <div
            key={label}
            className="flex items-start justify-between gap-3 rounded-2xl border border-[#C8E4D3] bg-[#FFFFFF] p-5 shadow-[0_4px_14px_-6px_rgba(6,75,60,0.08)]"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#668276]">{label}</p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#173C30] tabular-nums">
                {value}
              </p>
              <p className="mt-1 text-[11px] text-[#668276]">{helper}</p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C8E4D3] bg-[#DCEFE5]">
              <Icon className="h-4 w-4 text-[#087A55]" />
            </div>
          </div>
        ))}
      </section>

      {/* 3. Quick Actions */}
      <section className="rounded-2xl border border-[#C8E4D3] bg-[#FFFFFF] p-5 shadow-[0_4px_18px_-6px_rgba(6,75,60,0.08)] space-y-4">
        <div className="flex items-center gap-2 border-b border-[#C8E4D3] pb-3">
          <Zap className="h-4 w-4 text-[#087A55]" />
          <h3 className="text-sm font-semibold text-[#173C30]">Quick Actions</h3>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={onStartReviewing}
            className="flex cursor-pointer items-center justify-between rounded-xl bg-[#087A55] px-4 py-3 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#065E43]"
          >
            <span className="flex items-center gap-2">
              <Code2 className="h-4 w-4" />
              Open Code Editor
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('optimize')}
            className="flex cursor-pointer items-center justify-between rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] px-4 py-3 text-xs font-semibold text-[#173C30] transition-colors hover:bg-[#DCEFE5]"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#087A55]" />
              Code Optimization
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[#668276]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('convert')}
            className="flex cursor-pointer items-center justify-between rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] px-4 py-3 text-xs font-semibold text-[#173C30] transition-colors hover:bg-[#DCEFE5]"
          >
            <span className="flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-[#087A55]" />
              Code Converter
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[#668276]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="flex cursor-pointer items-center justify-between rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] px-4 py-3 text-xs font-semibold text-[#173C30] transition-colors hover:bg-[#DCEFE5]"
          >
            <span className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#087A55]" />
              Review History
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[#668276]" />
          </button>
        </div>
      </section>
    </div>
  );
}
