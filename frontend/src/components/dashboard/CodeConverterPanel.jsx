import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  FileCode2,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { convertCode } from '../../services/codeRefineApi';
import { SUPPORTED_LANGUAGES } from './CodeEditorPanel';
import OptimizedCodeBlock from './OptimizedCodeBlock';

export default function CodeConverterPanel({
  initialResult = null,
  onConversionSuccess,
  showLineNumbers = true,
  fontSize = 'sm',
}) {
  const gutterRef = useRef(null);
  const convertInFlightRef = useRef(false);

  const [sourceCode, setSourceCode] = useState(
    initialResult?.originalCode || ''
  );
  const [sourceLanguage, setSourceLanguage] = useState(
    initialResult?.sourceLanguage || 'Python'
  );
  const [targetLanguage, setTargetLanguage] = useState(
    initialResult?.targetLanguage || 'JavaScript'
  );

  const [validationError, setValidationError] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [result, setResult] = useState(initialResult);
  const [copiedSource, setCopiedSource] = useState(false);

  const lines = sourceCode ? sourceCode.split('\n') : [''];
  const fontSizeClass =
    fontSize === 'xs'
      ? 'text-xs leading-5'
      : fontSize === 'base'
      ? 'text-[15px] leading-6'
      : 'text-[13px] leading-6';

  const handleEditorScroll = (e) => {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = e.target.scrollTop;
    }
  };

  const handleSwapLanguages = () => {
    if (loading) return;
    const prevSource = sourceLanguage;
    const prevTarget = targetLanguage;
    setSourceLanguage(prevTarget);
    setTargetLanguage(prevSource);
    setValidationError('');
    setApiError('');
    if (result?.convertedCode) {
      setSourceCode(result.convertedCode);
      setResult(null);
    }
  };

  const handleCopySource = async () => {
    if (!sourceCode) return;
    try {
      await navigator.clipboard.writeText(sourceCode);
      setCopiedSource(true);
      setTimeout(() => setCopiedSource(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleConvert = async () => {
    if (convertInFlightRef.current) return;
    setValidationError('');
    setApiError('');

    if (!sourceCode.trim()) {
      setValidationError(
        `Please enter or paste ${sourceLanguage} source code to convert.`
      );
      return;
    }

    if (sourceLanguage === targetLanguage) {
      setValidationError(
        'Please select two different languages for Source and Target.'
      );
      return;
    }

    convertInFlightRef.current = true;
    setLoading(true);
    try {
      const converted = await convertCode({
        code: sourceCode,
        sourceLanguage,
        targetLanguage,
      });
      setResult(converted);
      if (onConversionSuccess) {
        onConversionSuccess();
      }
    } catch (err) {
      setApiError(err.message || 'Unable to convert code. Please try again.');
    } finally {
      convertInFlightRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Converter Control Bar */}
      <section className="dash-surface rounded-xl p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <div className="space-y-1.5">
              <label
                htmlFor="converter-source-lang"
                className="block text-xs font-semibold text-[#173C30]"
              >
                Source Language
              </label>
              <select
                id="converter-source-lang"
                value={sourceLanguage}
                disabled={loading}
                onChange={(e) => {
                  setSourceLanguage(e.target.value);
                  setValidationError('');
                }}
                className="h-9 w-full cursor-pointer rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 text-xs font-medium text-[#173C30] outline-none focus:border-[#087A55]"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleSwapLanguages}
                disabled={loading}
                title="Swap source and target languages"
                aria-label="Swap source and target languages"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#C8E4D3] bg-[#DCEFE5] text-[#173C30] transition-colors hover:border-[#087A55] hover:text-[#087A55] disabled:opacity-50"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="converter-target-lang"
                className="block text-xs font-semibold text-[#173C30]"
              >
                Target Language
              </label>
              <select
                id="converter-target-lang"
                value={targetLanguage}
                disabled={loading}
                onChange={(e) => {
                  setTargetLanguage(e.target.value);
                  setValidationError('');
                }}
                className="h-9 w-full cursor-pointer rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3 text-xs font-medium text-[#173C30] outline-none focus:border-[#087A55]"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleConvert}
            disabled={loading}
            className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#087A55] px-5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#065E43] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Converting Code...</span>
              </>
            ) : (
              <>
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Convert Code</span>
              </>
            )}
          </button>
        </div>

        {validationError && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/8 px-3 py-2 text-xs text-[#991B1B]"
          >
            {validationError}
          </p>
        )}
      </section>

      {/* Side-by-Side Original & Converted Code */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Original Source Code Editor */}
        <section className="dash-surface flex min-w-0 flex-col rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C8E4D3] bg-[#FFFFFF] px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-md border border-[#C8E4D3] bg-[#DCEFE5]">
                <Code2 className="h-3.5 w-3.5 text-[#087A55]" />
              </div>
              <div>
                <h2 className="text-[13px] font-semibold text-[#173C30]">
                  Original Code ({sourceLanguage})
                </h2>
                <p className="text-[11px] text-[#668276]">
                  Enter or paste source code to translate
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopySource}
                disabled={!sourceCode}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-2.5 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {copiedSource ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#087A55]" />
                    <span className="text-[#087A55]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#668276]" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setSourceCode('');
                  setValidationError('');
                }}
                disabled={!sourceCode || loading}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-2.5 text-xs font-medium text-[#173C30] transition-colors hover:border-[#DC2626]/40 hover:bg-[#DC2626]/8 hover:text-[#DC2626] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          <div className="relative flex h-[380px] bg-[#EAF5EF]">
            {showLineNumbers && (
              <div
                ref={gutterRef}
                aria-hidden="true"
                className={`h-full overflow-hidden select-none border-r border-[#C8E4D3] bg-[#DCEFE5] px-3 py-3.5 text-right font-mono text-[#668276]/75 ${fontSizeClass}`}
              >
                {lines.map((_, idx) => (
                  <div key={idx}>{String(idx + 1).padStart(2, '0')}</div>
                ))}
              </div>
            )}

            <textarea
              value={sourceCode}
              onChange={(e) => {
                setSourceCode(e.target.value);
                if (validationError) setValidationError('');
              }}
              onScroll={handleEditorScroll}
              disabled={loading}
              spellCheck={false}
              aria-label="Original source code input"
              placeholder={`// Enter or paste your ${sourceLanguage} code here...`}
              className={`h-full w-full flex-1 resize-none overflow-auto bg-transparent px-4 py-3.5 font-mono text-[#173C30] placeholder-[#668276]/55 outline-none ${fontSizeClass}`}
            />
          </div>

          <div className="flex items-center justify-between border-t border-[#C8E4D3] bg-[#FFFFFF] px-4 py-2.5 text-xs text-[#668276]">
            <span>
              Source: <strong className="font-semibold text-[#173C30]">{sourceLanguage}</strong>
            </span>
            <span className="tabular-nums">{lines.length} lines</span>
          </div>
        </section>

        {/* Converted Code Panel */}
        <section className="dash-surface flex min-w-0 flex-col rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C8E4D3] bg-[#FFFFFF] px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-md border border-[#C8E4D3] bg-[#DCEFE5]">
                <ArrowLeftRight className="h-3.5 w-3.5 text-[#087A55]" />
              </div>
              <div>
                <h2 className="text-[13px] font-semibold text-[#173C30]">
                  Converted Code ({result?.targetLanguage || targetLanguage})
                </h2>
                <p className="text-[11px] text-[#668276]">
                  Translated output with preserved structure
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 p-4">
            {loading ? (
              <div className="flex min-h-[340px] flex-col items-center justify-center gap-3 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-[#087A55]" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#173C30]">
                    Converting {sourceLanguage} to {targetLanguage}...
                  </p>
                  <p className="text-xs text-[#668276]">
                    Translating via FastAPI &amp; Groq AI (<code className="font-mono text-[#173C30]">POST /api/convert</code>)
                  </p>
                </div>
              </div>
            ) : apiError ? (
              <div
                role="alert"
                className="flex min-h-[340px] flex-col items-center justify-center gap-2.5 rounded-xl border border-[#DC2626]/30 bg-[#DC2626]/8 p-6 text-center"
              >
                <AlertCircle className="h-6 w-6 text-[#DC2626]" />
                <div className="space-y-1 max-w-md">
                  <h3 className="text-xs font-semibold text-[#173C30]">
                    {apiError.toLowerCase().includes('rate limit')
                      ? 'AI Service Temporarily Busy'
                      : 'Conversion Failed'}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#991B1B]">{apiError}</p>
                </div>
                <button
                  type="button"
                  onClick={handleConvert}
                  disabled={loading}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#087A55] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#065E43] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            ) : !result?.convertedCode ? (
              <div className="flex min-h-[340px] flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-[#C8E4D3] bg-[#EAF5EF] p-6 text-center">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#C8E4D3] bg-[#FFFFFF]">
                  <FileCode2 className="h-4 w-4 text-[#087A55]" />
                </div>
                <div className="space-y-1 max-w-sm">
                  <h3 className="text-xs font-semibold text-[#173C30]">
                    Ready to Convert
                  </h3>
                  <p className="text-xs leading-relaxed text-[#668276]">
                    Select source and target languages, enter your code on the left,
                    and click <strong className="font-semibold text-[#173C30]">Convert Code</strong>.
                  </p>
                </div>
              </div>
            ) : (
              <OptimizedCodeBlock
                code={result.convertedCode}
                language={result.targetLanguage || targetLanguage}
              />
            )}
          </div>
        </section>
      </div>

      {/* Simple Language Explanation */}
      {result && !loading && !apiError && (
        <section className="dash-surface rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-[#C8E4D3] pb-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-[#C8E4D3] bg-[#DCEFE5]">
              <BookOpen className="h-3.5 w-3.5 text-[#087A55]" />
            </div>
            <div>
              <h2 className="text-[13px] font-semibold text-[#173C30]">
                Simple Explanation of Converted Code
              </h2>
              <p className="text-[11px] text-[#668276]">
                How the {result.sourceLanguage} logic maps to {result.targetLanguage}
              </p>
            </div>
          </div>

          {result.explanation?.length > 0 ? (
            <ul className="space-y-2">
              {result.explanation.map((point, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-2.5 text-xs leading-relaxed text-[#173C30]"
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#DCEFE5] text-[10px] font-semibold text-[#173C30]">
                    {idx + 1}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-2.5 text-xs text-[#668276]">
              Conversion completed.
            </p>
          )}

          {result.keyDifferences?.length > 0 && (
            <div className="space-y-2 pt-1">
              <h3 className="text-xs font-semibold text-[#173C30]">
                Key Language Differences
              </h3>
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {result.keyDifferences.map((diff, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-3.5 py-2.5 text-xs leading-relaxed text-[#668276]"
                  >
                    {diff}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
