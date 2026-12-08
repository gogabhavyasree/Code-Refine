import {
  AlertCircle,
  ArrowLeft,
  Code2,
  Gauge,
  Lightbulb,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import OptimizedCodeBlock from './OptimizedCodeBlock';

export default function OptimizationPanel({
  result,
  loading,
  error,
  isRateLimit = false,
  hasEditorCode,
  onRunOptimize,
  onOpenEditor,
  onApplyOptimizedCode,
}) {

  const complexity = result?.complexityAnalysis;
  const isComplexityObj =
    complexity && typeof complexity === 'object' && !Array.isArray(complexity);
  const timeComplexity = isComplexityObj
    ? complexity.time_complexity || complexity.time
    : null;
  const spaceComplexity = isComplexityObj
    ? complexity.space_complexity || complexity.space
    : null;
  const complexityNotes = isComplexityObj
    ? complexity.explanation || complexity.notes || complexity.summary
    : null;

  const suggestions = [
    ...(result?.explanations || []),
    ...(result?.qualityIssues || []),
  ];

  return (
    <div className="space-y-5">
      {/* Main Code Optimization Card */}
      <section className="dash-surface flex flex-col rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C8E4D3] bg-[#FFFFFF] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-[#C8E4D3] bg-[#DCEFE5]">
              <Sparkles className="h-3.5 w-3.5 text-[#087A55]" />
            </div>
            <div>
              <h2 className="text-[13px] font-semibold text-[#173C30]">
                Code Optimization
              </h2>
              <p className="text-[11px] text-[#668276]">
                Original code, optimized code, complexity analysis &amp; optimization suggestions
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

            {hasEditorCode && onRunOptimize && (
              <button
                type="button"
                onClick={onRunOptimize}
                disabled={loading}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#087A55] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#065E43] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Sparkles className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>{loading ? 'Optimizing...' : 'Optimize Current Code'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="p-5">
          {loading ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#087A55]" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#173C30]">
                  Optimizing your code with CodeRefine AI...
                </p>
                <p className="text-xs text-[#668276]">
                  Waiting for AI response &amp; generating complexity analysis (automatic retry enabled if busy).
                </p>
              </div>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/8 p-6 text-center"
            >
              <AlertCircle className="h-6 w-6 text-[#DC2626]" />
              <div className="space-y-1 max-w-md">
                <h3 className="text-xs font-semibold text-[#173C30]">
                  {isRateLimit
                    ? 'AI Service Temporarily Busy'
                    : 'Unable to Optimize Code'}
                </h3>
                <p className="text-xs leading-relaxed text-[#991B1B]">{error}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {hasEditorCode && onRunOptimize && (
                  <button
                    type="button"
                    onClick={onRunOptimize}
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
            <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#C8E4D3] bg-[#EAF5EF] p-6 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#C8E4D3] bg-[#FFFFFF]">
                <Sparkles className="h-5 w-5 text-[#087A55]" />
              </div>
              <div className="space-y-1 max-w-md">
                <h3 className="text-sm font-semibold text-[#173C30]">
                  No Optimization Result Selected
                </h3>
                <p className="text-xs leading-relaxed text-[#668276]">
                  Paste your code in the{' '}
                  <strong className="font-semibold text-[#173C30]">Dashboard</strong>{' '}
                  Code Editor and click{' '}
                  <strong className="font-semibold text-[#173C30]">Optimize Code</strong>,
                  or open a saved optimization record below.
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
            <div className="space-y-5">
              {/* Side-by-Side Original Code & Optimized Code */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <h3 className="flex items-center gap-2 text-xs font-semibold text-[#173C30]">
                    <Code2 className="h-3.5 w-3.5 text-[#668276]" />
                    <span>Original Code ({result.language || 'Source'})</span>
                  </h3>
                  {result.originalCode ? (
                    <OptimizedCodeBlock
                      code={result.originalCode}
                      language={result.language}
                    />
                  ) : (
                    <div className="rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-3 text-xs text-[#668276]">
                      Original source code unavailable for this record.
                    </div>
                  )}
                </div>

                <div className="min-w-0 space-y-2">
                  <h3 className="flex items-center gap-2 text-xs font-semibold text-[#173C30]">
                    <Sparkles className="h-3.5 w-3.5 text-[#087A55]" />
                    <span>Optimized Code ({result.language || 'Source'})</span>
                  </h3>
                  {result.optimizedCode ? (
                    <OptimizedCodeBlock
                      code={result.optimizedCode}
                      language={result.language}
                      onApplyOptimizedCode={onApplyOptimizedCode}
                    />
                  ) : (
                    <div className="rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-3 text-xs text-[#668276]">
                      No optimized code returned.
                    </div>
                  )}
                </div>
              </div>

              {/* Complexity Analysis */}
              {complexity && (
                <div className="space-y-2">
                  <h3 className="flex items-center gap-2 text-xs font-semibold text-[#173C30]">
                    <Gauge className="h-3.5 w-3.5 text-[#087A55]" />
                    <span>Complexity Analysis</span>
                  </h3>

                  {isComplexityObj ? (
                    <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#C8E4D3] bg-[#FFFFFF] p-3.5 md:grid-cols-[200px_1fr] md:items-stretch">
                      <div className="flex flex-col justify-center gap-2">
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 py-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#668276]">
                            T.C
                          </span>
                          <span className="font-mono text-xs font-bold text-[#173C30]">
                            {timeComplexity || 'N/A'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 py-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#668276]">
                            S.C
                          </span>
                          <span className="font-mono text-xs font-bold text-[#173C30]">
                            {spaceComplexity || 'N/A'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-2.5">
                        <p className="text-xs leading-relaxed text-[#173C30] break-words">
                          {complexityNotes || 'No extra explanation needed.'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-2.5 text-xs text-[#668276]">
                      {String(complexity)}
                    </p>
                  )}
                </div>
              )}

              {/* Optimization Suggestions */}
              <div className="space-y-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold text-[#173C30]">
                  <Lightbulb className="h-3.5 w-3.5 text-[#087A55]" />
                  <span>Optimization Suggestions</span>
                </h3>

                {suggestions.length > 0 ? (
                  <ul className="space-y-2">
                    {suggestions.map((item, idx) => (
                      <li
                        key={idx}
                        className="rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-2.5 text-xs leading-relaxed text-[#173C30]"
                      >
                        {typeof item === 'string' ? (
                          item
                        ) : (
                          <div>
                            <p className="font-semibold text-[#173C30]">
                              {item.title || item.issue || `Suggestion #${idx + 1}`}
                            </p>
                            {(item.description || item.suggestion) && (
                              <p className="mt-0.5 text-[#668276]">
                                {item.description || item.suggestion}
                              </p>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-2.5 text-xs text-[#668276]">
                    No additional optimization suggestions returned.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
