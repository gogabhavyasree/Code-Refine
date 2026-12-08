import { useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ListChecks,
  Loader2,
  ScanSearch,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ANALYSIS_OPTIONS } from '../../services/codeRefineApi';

export const SUPPORTED_LANGUAGES = ['Python', 'Java', 'C', 'C++', 'JavaScript'];

const FILE_EXTENSION_LANGUAGE = {
  py: 'Python',
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  cc: 'C++',
  cxx: 'C++',
  js: 'JavaScript',
  jsx: 'JavaScript',
};

export default function CodeEditorPanel({
  code,
  onChangeCode,
  language,
  onChangeLanguage,
  analysisOptions = [],
  onChangeAnalysisOptions,
  onReview,
  onOptimize,
  loadingAction,
  validationError,
  showLineNumbers = true,
  fontSize = 'sm',
  primaryMode = 'both',
  fullPage = false,
}) {
  const fileInputRef = useRef(null);
  const gutterRef = useRef(null);
  const [copied, setCopied] = useState(false);

  const lines = code ? code.split('\n') : [''];
  const lineCount = lines.length;
  const charCount = code.length;
  const isBusy = Boolean(loadingAction);

  const showAnalysisOptions =
    (primaryMode === 'both' || primaryMode === 'review') &&
    typeof onChangeAnalysisOptions === 'function';

  const allSelected =
    ANALYSIS_OPTIONS.length > 0 &&
    ANALYSIS_OPTIONS.every((opt) => analysisOptions.includes(opt.label));

  const handleToggleOption = (label) => {
    if (!onChangeAnalysisOptions || isBusy) return;
    if (analysisOptions.includes(label)) {
      onChangeAnalysisOptions(analysisOptions.filter((item) => item !== label));
    } else {
      onChangeAnalysisOptions([...analysisOptions, label]);
    }
  };

  const handleToggleAllOptions = () => {
    if (!onChangeAnalysisOptions || isBusy) return;
    if (allSelected) {
      onChangeAnalysisOptions([]);
    } else {
      onChangeAnalysisOptions(ANALYSIS_OPTIONS.map((opt) => opt.label));
    }
  };

  const handleCopy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext && FILE_EXTENSION_LANGUAGE[ext]) {
      onChangeLanguage(FILE_EXTENSION_LANGUAGE[ext]);
    }
    const text = await file.text();
    onChangeCode(text);
    e.target.value = '';
  };

  const handleEditorScroll = (e) => {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = e.target.scrollTop;
    }
  };

  const fontSizeClass =
    fontSize === 'xs'
      ? 'text-xs leading-5'
      : fontSize === 'base'
      ? 'text-[15px] leading-6'
      : 'text-[13px] leading-6';

  return (
    <section className="dash-surface flex flex-col rounded-xl overflow-hidden">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C8E4D3] bg-[#FFFFFF] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-[#C8E4D3] bg-[#DCEFE5]">
            <Code2 className="h-3.5 w-3.5 text-[#087A55]" />
          </div>
          <div>
            <h2 className="text-[13px] font-semibold text-[#173C30]">Code Editor</h2>
            <p className="text-[11px] text-[#668276]">
              Enter or paste source code for inspection
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label htmlFor="language-select" className="sr-only">
            Programming Language
          </label>
          <select
            id="language-select"
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value)}
            disabled={isBusy}
            className="h-8 cursor-pointer rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-2.5 text-xs font-medium text-[#173C30] outline-none transition-colors hover:border-[#B8DDC8] focus:border-[#087A55]"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>

          <input
            ref={fileInputRef}
            type="file"
            accept=".py,.java,.c,.cpp,.cc,.cxx,.js,.jsx"
            onChange={handleFileUpload}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-2.5 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5 text-[#668276]" />
            <span className="hidden sm:inline">Upload</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!code}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-2.5 text-xs font-medium text-[#173C30] transition-colors hover:bg-[#DCEFE5] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#087A55]" />
                <span className="text-[#087A55]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#668276]" />
                <span className="hidden sm:inline">Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeCode('')}
            disabled={!code || isBusy}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#C8E4D3] bg-[#EAF5EF] px-2.5 text-xs font-medium text-[#173C30] transition-colors hover:border-[#DC2626]/40 hover:bg-[#DC2626]/8 hover:text-[#DC2626] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </div>

      {/* Monospace Code Surface */}
      <div
        className={`relative flex bg-[#EAF5EF] ${
          fullPage ? 'min-h-[380px] h-[430px]' : 'h-[300px]'
        }`}
      >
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
          value={code}
          onChange={(e) => onChangeCode(e.target.value)}
          onScroll={handleEditorScroll}
          disabled={isBusy}
          spellCheck={false}
          aria-label="Code editor input"
          placeholder={`// Paste or enter your ${language} code here...`}
          className={`h-full w-full flex-1 resize-none overflow-auto bg-transparent px-4 py-3.5 font-mono text-[#173C30] placeholder-[#668276]/55 outline-none ${fontSizeClass}`}
        />
      </div>

      {/* Analysis Options Checkboxes */}
      {showAnalysisOptions && (
        <div className="border-t border-[#C8E4D3] bg-[#EAF5EF] px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListChecks className="h-3.5 w-3.5 text-[#087A55]" />
              <span className="text-xs font-semibold text-[#173C30]">
                Analysis Options
              </span>
              <span className="rounded border border-[#C8E4D3] bg-[#FFFFFF] px-1.5 py-0.5 text-[10px] font-medium text-[#668276]">
                {analysisOptions.length}/{ANALYSIS_OPTIONS.length}
              </span>
            </div>

            <button
              type="button"
              onClick={handleToggleAllOptions}
              disabled={isBusy}
              className="cursor-pointer text-[11px] font-medium text-[#087A55] transition-colors hover:text-[#065E43] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {allSelected ? 'Deselect All' : 'Select All'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ANALYSIS_OPTIONS.map((option) => {
              const checked = analysisOptions.includes(option.label);
              return (
                <label
                  key={option.id}
                  className={`group flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors select-none ${
                    checked
                      ? 'border-[#087A55]/60 bg-[#FFFFFF] text-[#173C30]'
                      : 'border-[#C8E4D3] bg-[#EAF5EF] text-[#668276] hover:border-[#087A55]/40 hover:text-[#173C30]'
                  } ${isBusy ? 'cursor-not-allowed opacity-60' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={isBusy}
                    onChange={() => handleToggleOption(option.label)}
                    className="sr-only"
                  />
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      checked
                        ? 'border-[#087A55] bg-[#087A55]'
                        : 'border-[#C8E4D3] bg-[#FFFFFF] group-hover:border-[#087A55]/60'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3 stroke-[3] text-white" />}
                  </span>
                  <span className="leading-snug">{option.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Validation Error */}
      {validationError && (
        <div className="border-t border-[#DC2626]/30 bg-[#DC2626]/8 px-4 py-2 text-xs text-[#991B1B]">
          {validationError}
        </div>
      )}

      {/* Editor Footer & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#C8E4D3] bg-[#FFFFFF] px-4 py-3">
        <div className="flex items-center gap-3 text-xs text-[#668276]">
          <span>
            Language: <strong className="font-semibold text-[#173C30]">{language}</strong>
          </span>
          <span className="h-3 w-px bg-[#C8E4D3]" />
          <span className="tabular-nums">{lineCount} lines</span>
          <span className="h-3 w-px bg-[#C8E4D3]" />
          <span className="tabular-nums">{charCount} chars</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(primaryMode === 'both' || primaryMode === 'review') && (
            <button
              type="button"
              onClick={onReview}
              disabled={isBusy}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#087A55] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-[#065E43] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loadingAction === 'review' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Reviewing Code...</span>
                </>
              ) : (
                <>
                  <ScanSearch className="h-3.5 w-3.5" />
                  <span>Review Code</span>
                </>
              )}
            </button>
          )}

          {(primaryMode === 'both' || primaryMode === 'optimize') && (
            <button
              type="button"
              onClick={onOptimize}
              disabled={isBusy}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
                primaryMode === 'optimize'
                  ? 'bg-[#087A55] text-white shadow-xs hover:bg-[#065E43]'
                  : 'border border-[#C8E4D3] bg-[#EAF5EF] text-[#173C30] hover:bg-[#DCEFE5]'
              }`}
            >
              {loadingAction === 'optimize' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Optimizing Code...</span>
                </>
              ) : (
                <>
                  <Sparkles
                    className={`h-3.5 w-3.5 ${
                      primaryMode === 'optimize' ? 'text-white' : 'text-[#087A55]'
                    }`}
                  />
                  <span>Optimize Code</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
