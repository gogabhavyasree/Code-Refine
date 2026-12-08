import {
  AlertCircle,
  ArrowLeft,
  Bug,
  CheckCircle2,
  FileCode2,
  Gauge,
  Loader2,
  MessageSquareText,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import QualityScoreGauge from './QualityScoreGauge';

function renderIssueItem(item, index) {
  if (typeof item === 'string') {
    return (
      <li
        key={index}
        className="rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 py-2 text-xs leading-relaxed text-[#173C30] break-words"
      >
        {item}
      </li>
    );
  }

  const title =
    item.title || item.type || item.issue || item.message || `Finding #${index + 1}`;
  const description = item.description || item.details || item.suggestion || '';
  const line = item.line ?? item.line_number;
  const severity = item.severity;

  return (
    <li
      key={index}
      className="space-y-1 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 py-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#173C30] break-words">
          {title}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          {line !== undefined && line !== null && (
            <span className="rounded border border-[#C8E4D3] bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-[11px] text-[#668276]">
              L{line}
            </span>
          )}
          {severity && (
            <span className="rounded border border-[#DC2626]/30 bg-[#DC2626]/8 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#DC2626]">
              {severity}
            </span>
          )}
        </div>
      </div>
      {description && description !== title && (
        <p className="text-xs leading-relaxed text-[#668276] break-words">
          {description}
        </p>
      )}
    </li>
  );
}

function ReviewFindingCard({ icon: Icon, iconColor, title, items, emptyMessage }) {
  const safeItems = Array.isArray(items) ? items : [];

  return (
    <div className="min-w-0 rounded-xl border border-[#C8E4D3] bg-[#FFFFFF] p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold text-[#173C30]">
          <Icon className={`h-3.5 w-3.5 shrink-0 ${iconColor}`} />
          <span>{title}</span>
        </h3>
        <span className="rounded border border-[#C8E4D3] bg-[#EAF5EF] px-1.5 py-0.5 text-[11px] font-medium text-[#668276] tabular-nums">
          {safeItems.length}
        </span>
      </div>

      {safeItems.length === 0 ? (
        <div className="flex items-center gap-2 rounded-lg border border-[#087A55]/25 bg-[#087A55]/8 px-3 py-2 text-xs text-[#176B50]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#087A55]" />
          <span>{emptyMessage}</span>
        </div>
      ) : (
        <ul className="space-y-2">{safeItems.map(renderIssueItem)}</ul>
      )}
    </div>
  );
}

function formatShortComplexity(value) {
  if (!value) return 'N/A';
  const raw = String(value).trim();
  if (!raw) return 'N/A';
  if (raw.length <= 18) return raw;
  const bigOMatch = raw.match(/^(O\([^)]+\)|Θ\([^)]+\)|Ω\([^)]+\))/i);
  if (bigOMatch) return bigOMatch[1];
  return raw;
}

function deduplicateFindings(items) {
  const unique = [];
  const seen = new Set();
  for (const item of items) {
    if (!item) continue;
    const key =
      typeof item === 'string'
        ? item.trim().toLowerCase()
        : `${item.line ?? item.line_number ?? ''}::${String(
            item.title || item.type || item.issue || item.message || ''
          )
            .trim()
            .toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }
  return unique;
}

function ComplexitySection({ complexity }) {
  const isObject =
    complexity !== null &&
    complexity !== undefined &&
    typeof complexity === 'object' &&
    !Array.isArray(complexity);

  const rawTime = isObject ? complexity.time_complexity || complexity.time : null;
  const rawSpace = isObject ? complexity.space_complexity || complexity.space : null;
  const notes = isObject
    ? complexity.explanation || complexity.notes || complexity.summary
    : null;

  const hasContent = Boolean(
    (isObject && (rawTime || rawSpace || notes)) ||
      (Array.isArray(complexity) && complexity.length > 0) ||
      (typeof complexity === 'string' && complexity.trim())
  );

  return (
    <div className="min-w-0 rounded-xl border border-[#C8E4D3] bg-[#FFFFFF] p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold text-[#173C30]">
          <Gauge className="h-3.5 w-3.5 shrink-0 text-[#087A55]" />
          <span>Time &amp; Space Complexity Analysis</span>
        </h3>
      </div>

      {!hasContent ? (
        <div className="flex items-center gap-2 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 py-2 text-xs text-[#668276]">
          <span>No complexity analysis details reported.</span>
        </div>
      ) : isObject ? (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-[200px_1fr] md:items-stretch">
          {/* Left Side: T.C & S.C */}
          <div className="flex flex-col justify-center gap-2">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#668276]">
                T.C
              </span>
              <span className="font-mono text-xs font-bold text-[#173C30]">
                {formatShortComplexity(rawTime)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#668276]">
                S.C
              </span>
              <span className="font-mono text-xs font-bold text-[#173C30]">
                {formatShortComplexity(rawSpace)}
              </span>
            </div>
          </div>

          {/* Right Side: Simple Explanation */}
          <div className="flex items-center rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-2.5">
            <p className="text-xs leading-relaxed text-[#173C30] break-words">
              {notes || 'No extra explanation needed.'}
            </p>
          </div>
        </div>
      ) : Array.isArray(complexity) ? (
        <ul className="space-y-2">{complexity.map(renderIssueItem)}</ul>
      ) : (
        <p className="rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 py-2 text-xs leading-relaxed text-[#668276] break-words">
          {String(complexity)}
        </p>
      )}
    </div>
  );
}

export default function ResultsPanel({
  result,
  loading,
  error,
  isRateLimit = false,
  hasEditorCode = false,
  onRunReview,
  onOpenEditor,
}) {
  const bugFindings = result
    ? deduplicateFindings([
        ...(result.syntaxLogicalErrors || []),
        ...(result.bugs || []),
        ...(result.errors || []),
      ])
    : [];

  const qualityFindings = result?.qualityIssues || [];
  const explanations = result?.explanations || [];

  return (
    <section className="dash-surface flex min-w-0 flex-col overflow-hidden rounded-xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C8E4D3] bg-[#FFFFFF] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-[#C8E4D3] bg-[#DCEFE5]">
            <Sparkles className="h-3.5 w-3.5 text-[#087A55]" />
          </div>
          <div>
            <h2 className="text-[13px] font-semibold text-[#173C30]">
              Code Review Results
            </h2>
            <p className="text-[11px] text-[#668276]">
              Detected bugs, syntax/logical errors, code quality issues &amp; AI explanations
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenEditor && (
            <button
              type="button"
              onClick={onOpenEditor}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Code Editor</span>
            </button>
          )}

          {hasEditorCode && onRunReview && (
            <button
              type="button"
              onClick={onRunReview}
              disabled={loading}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#087A55] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#065E43] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Reviewing...' : 'Re-run Review'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Body States */}
      <div className="flex-1 p-3.5 sm:p-4">
        {loading ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#087A55]" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#173C30]">
                Reviewing code with CodeRefine AI...
              </p>
              <p className="text-xs text-[#668276]">
                Running static checks, RAG retrieval &amp; Groq analysis (
                <code className="font-mono text-[#173C30]">POST /api/review</code>)
              </p>
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/8 p-5 text-center"
          >
            <AlertCircle className="h-6 w-6 text-[#DC2626]" />
            <div className="max-w-md space-y-1">
              <h3 className="text-xs font-semibold text-[#173C30]">
                {isRateLimit
                  ? 'AI Service Temporarily Busy'
                  : 'Code Review Failed'}
              </h3>
              <p className="text-xs leading-relaxed text-[#991B1B]">{error}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {hasEditorCode && onRunReview && (
                <button
                  type="button"
                  onClick={onRunReview}
                  disabled={loading}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#087A55] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#065E43] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              )}
              {onOpenEditor && (
                <button
                  type="button"
                  onClick={onOpenEditor}
                  className="cursor-pointer rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5]"
                >
                  Back to Code Editor
                </button>
              )}
            </div>
          </div>
        ) : !result ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#C8E4D3] bg-[#EAF5EF] p-5 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#C8E4D3] bg-[#FFFFFF]">
              <FileCode2 className="h-5 w-5 text-[#087A55]" />
            </div>
            <div className="max-w-md space-y-1">
              <h3 className="text-sm font-semibold text-[#173C30]">
                No Code Review Results Yet
              </h3>
              <p className="text-xs leading-relaxed text-[#668276]">
                Enter or paste your code in the{' '}
                <strong className="font-semibold text-[#173C30]">Dashboard</strong>{' '}
                Code Editor and click{' '}
                <strong className="font-semibold text-[#173C30]">Review Code</strong>, or
                open a previous review from{' '}
                <strong className="font-semibold text-[#173C30]">Review History</strong>.
              </p>
            </div>
            {onOpenEditor && (
              <button
                type="button"
                onClick={onOpenEditor}
                className="cursor-pointer rounded-lg bg-[#087A55] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#065E43]"
              >
                Open Code Editor
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* 1. Circular Quality Score + Analysis Results Summary */}
            <div className="grid grid-cols-1 items-center gap-3.5 rounded-xl border border-[#C8E4D3] bg-[#EAF5EF] p-3.5 sm:grid-cols-[auto_1fr]">
              {result.score !== null && result.score !== undefined && (
                <div className="flex justify-center">
                  <QualityScoreGauge
                    score={result.score}
                    animationKey={`${result.timestamp}-${result.score}`}
                  />
                </div>
              )}

              <div className="min-w-0 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#173C30]">
                    Analysis Results
                  </h3>
                  {result.language && (
                    <span className="rounded border border-[#C8E4D3] bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-medium text-[#173C30]">
                      {result.language}
                    </span>
                  )}
                </div>

                {/* Bugs Found, Optimization Tips & Good Practices */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#668276]">
                      Bugs Found
                    </p>
                    <p
                      className={`mt-0.5 text-base font-bold tabular-nums ${
                        bugFindings.length > 0 ? 'text-[#DC2626]' : 'text-[#087A55]'
                      }`}
                    >
                      {bugFindings.length}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#668276]">
                      Quality Issues
                    </p>
                    <p
                      className={`mt-0.5 text-base font-bold tabular-nums ${
                        qualityFindings.length > 0 ? 'text-[#173C30]' : 'text-[#087A55]'
                      }`}
                    >
                      {qualityFindings.length}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#668276]">
                      Good Practices
                    </p>
                    <p className="mt-0.5 text-base font-bold text-[#087A55] tabular-nums">
                      {explanations.length}
                    </p>
                  </div>
                </div>

                {result.requestedOptions?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-0.5 text-[11px] text-[#668276]">Scope:</span>
                    {result.requestedOptions.map((opt) => (
                      <span
                        key={opt}
                        className="rounded border border-[#C8E4D3] bg-[#FFFFFF] px-2 py-0.5 text-[10.5px] text-[#173C30]"
                      >
                        {opt}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 2. Fixed 2-Column Grid: Detected Bugs & Errors + Code Quality Issues */}
            <div className="grid grid-cols-1 items-start gap-3.5 md:grid-cols-2">
              <ReviewFindingCard
                icon={Bug}
                iconColor="text-[#DC2626]"
                title="Detected Bugs & Errors"
                items={bugFindings}
                emptyMessage="No issues detected."
              />

              <ReviewFindingCard
                icon={ShieldAlert}
                iconColor="text-[#087A55]"
                title="Code Quality Issues"
                items={qualityFindings}
                emptyMessage="No code quality issues detected."
              />
            </div>

            {/* 3. Designated Position: Time & Space Complexity Analysis */}
            <ComplexitySection complexity={result.complexityAnalysis} />

            {/* 4. Designated Position: AI Explanations */}
            <div className="min-w-0 rounded-xl border border-[#C8E4D3] bg-[#FFFFFF] p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold text-[#173C30]">
                  <MessageSquareText className="h-3.5 w-3.5 shrink-0 text-[#087A55]" />
                  <span>AI Explanations</span>
                </h3>
                <span className="rounded border border-[#C8E4D3] bg-[#EAF5EF] px-1.5 py-0.5 text-[11px] font-medium text-[#668276] tabular-nums">
                  {explanations.length}
                </span>
              </div>

              {explanations.length > 0 ? (
                <ul className="space-y-2">
                  {explanations.map((item, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 py-2 text-xs leading-relaxed text-[#173C30] break-words"
                    >
                      {typeof item === 'string'
                        ? item
                        : item.explanation || item.text || item.summary || JSON.stringify(item)}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 py-2 text-xs text-[#668276]">
                  <span>No explanation text detected.</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
