import { useMemo, useState } from 'react';
import { Check, Code2, Copy } from 'lucide-react';

const LANGUAGE_KEYWORDS = {
  python: new Set([
    'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
    'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally',
    'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
    'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
  ]),
  javascript: new Set([
    'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
    'debugger', 'default', 'delete', 'do', 'else', 'export', 'extends', 'false',
    'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'let',
    'new', 'null', 'of', 'return', 'static', 'super', 'switch', 'this', 'throw',
    'true', 'try', 'typeof', 'undefined', 'var', 'void', 'while', 'yield',
  ]),
  java: new Set([
    'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char',
    'class', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum',
    'extends', 'false', 'final', 'finally', 'float', 'for', 'if', 'implements',
    'import', 'instanceof', 'int', 'interface', 'long', 'new', 'null', 'package',
    'private', 'protected', 'public', 'return', 'short', 'static', 'super',
    'switch', 'this', 'throw', 'throws', 'true', 'try', 'void', 'while',
  ]),
  c: new Set([
    'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do',
    'double', 'else', 'enum', 'extern', 'float', 'for', 'goto', 'if', 'inline',
    'int', 'long', 'register', 'restrict', 'return', 'short', 'signed', 'sizeof',
    'static', 'struct', 'switch', 'typedef', 'union', 'unsigned', 'void',
    'volatile', 'while', 'NULL', '#include', '#define',
  ]),
  'c++': new Set([
    'auto', 'bool', 'break', 'case', 'catch', 'char', 'class', 'const',
    'constexpr', 'continue', 'default', 'delete', 'do', 'double', 'else',
    'enum', 'explicit', 'false', 'float', 'for', 'friend', 'if', 'inline',
    'int', 'long', 'mutable', 'namespace', 'new', 'noexcept', 'nullptr',
    'operator', 'override', 'private', 'protected', 'public', 'return', 'short',
    'signed', 'sizeof', 'static', 'struct', 'switch', 'template', 'this',
    'throw', 'true', 'try', 'typedef', 'typename', 'unsigned', 'using',
    'virtual', 'void', 'volatile', 'while', 'std', '#include', '#define',
  ]),
};

const BUILTIN_TYPES = new Set([
  'str', 'int', 'float', 'bool', 'list', 'dict', 'set', 'tuple', 'len', 'range',
  'print', 'enumerate', 'zip', 'map', 'filter', 'sum', 'min', 'max', 'sorted',
  'Counter', 'defaultdict', 'String', 'Integer', 'List', 'Map', 'Set',
  'HashMap', 'HashSet', 'ArrayList', 'StringBuilder', 'System', 'Math',
  'Console', 'console', 'Array', 'Object', 'Promise', 'Number', 'vector',
  'string', 'unordered_map', 'unordered_set', 'unique_ptr', 'shared_ptr',
  'size_t', 'printf', 'fprintf', 'malloc', 'calloc', 'free', 'snprintf',
]);

function tokenizeLine(line, language) {
  const langKey = (language || 'python').toLowerCase();
  const keywords = LANGUAGE_KEYWORDS[langKey] || LANGUAGE_KEYWORDS.python;
  const isPython = langKey === 'python';

  const tokens = [];
  let i = 0;

  while (i < line.length) {
    const rest = line.slice(i);

    if ((isPython && rest.startsWith('#')) || (!isPython && rest.startsWith('//'))) {
      tokens.push({ text: rest, cls: 'text-[#668276] italic' });
      break;
    }

    if (!isPython && rest.startsWith('/*')) {
      const endIdx = rest.indexOf('*/', 2);
      const commentEnd = endIdx === -1 ? rest.length : endIdx + 2;
      tokens.push({ text: rest.slice(0, commentEnd), cls: 'text-[#668276] italic' });
      i += commentEnd;
      continue;
    }

    if ((rest.startsWith('@') || rest.startsWith('#')) && /^[@#][A-Za-z_]\w*/.test(rest)) {
      const match = rest.match(/^[@#][A-Za-z_]\w*/);
      const word = match[0];
      tokens.push({
        text: word,
        cls: keywords.has(word) ? 'text-[#087A55] font-medium' : 'text-[#176B50]',
      });
      i += word.length;
      continue;
    }

    if (rest[0] === '"' || rest[0] === "'" || rest[0] === '`') {
      const quote = rest[0];
      let j = 1;
      while (j < rest.length) {
        if (rest[j] === '\\') {
          j += 2;
          continue;
        }
        if (rest[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      tokens.push({ text: rest.slice(0, j), cls: 'text-[#176B50]' });
      i += j;
      continue;
    }

    const numMatch = rest.match(/^(0x[0-9a-fA-F]+|\d+(\.\d+)?)\b/);
    if (numMatch && (i === 0 || !/[A-Za-z0-9_]/.test(line[i - 1]))) {
      tokens.push({ text: numMatch[0], cls: 'text-[#176B50]' });
      i += numMatch[0].length;
      continue;
    }

    const idMatch = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (idMatch) {
      const word = idMatch[0];
      const nextChar = rest[word.length];
      let cls = 'text-[#173C30]';
      if (keywords.has(word)) {
        cls = 'text-[#087A55] font-medium';
      } else if (BUILTIN_TYPES.has(word)) {
        cls = 'text-[#32A879]';
      } else if (nextChar === '(') {
        cls = 'text-[#176B50] font-medium';
      }
      tokens.push({ text: word, cls });
      i += word.length;
      continue;
    }

    const plainMatch = rest.match(/^(\s+|[^\sA-Za-z0-9_"'`#@/]+|.)/);
    const chunk = plainMatch ? plainMatch[0] : rest[0];
    tokens.push({ text: chunk, cls: 'text-[#668276]' });
    i += chunk.length;
  }

  return tokens;
}

export default function OptimizedCodeBlock({
  code,
  language,
  onApplyOptimizedCode,
}) {
  const [copied, setCopied] = useState(false);

  const normalizedCode = useMemo(
    () => (code || '').replace(/\r\n/g, '\n'),
    [code]
  );

  const lines = useMemo(
    () => normalizedCode.split('\n'),
    [normalizedCode]
  );

  const tokenizedLines = useMemo(
    () => lines.map((line) => tokenizeLine(line, language)),
    [lines, language]
  );

  const handleCopy = async () => {
    if (!normalizedCode) return;
    try {
      await navigator.clipboard.writeText(normalizedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-xl border border-[#C8E4D3] bg-[#EAF5EF]">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C8E4D3] bg-[#DCEFE5] px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-[11px] text-[#668276]">
          <Code2 className="h-3.5 w-3.5 text-[#087A55]" />
          <span className="font-semibold text-[#173C30]">
            {language || 'Source'}
          </span>
          <span className="h-3 w-px bg-[#C8E4D3]" />
          <span className="tabular-nums">{lines.length} lines</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onApplyOptimizedCode && (
            <button
              type="button"
              onClick={() => onApplyOptimizedCode(normalizedCode)}
              className="cursor-pointer rounded-lg border border-[#C8E4D3] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#173C30] transition-colors hover:bg-[#EAF5EF]"
            >
              Load into Editor
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#087A55] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#065E43]"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Dynamic-height multiline scrollable code viewport (max 400px) */}
      <div className="max-h-[400px] w-full overflow-x-auto overflow-y-auto bg-[#EAF5EF]">
        <pre
          style={{ whiteSpace: 'pre' }}
          className="m-0 min-w-full w-max py-3.5 font-mono text-[12.5px] leading-6 text-[#173C30]"
        >
          <code className="block">
            {tokenizedLines.map((lineTokens, idx) => (
              <div
                key={idx}
                className="flex items-start px-3 hover:bg-[#DCEFE5]/60"
              >
                <span
                  aria-hidden="true"
                  className="mr-4 inline-block w-7 shrink-0 select-none text-right text-[11px] text-[#668276]/70 tabular-nums"
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="flex-1">
                  {lineTokens.length > 0
                    ? lineTokens.map((tok, tokIdx) => (
                        <span key={tokIdx} className={tok.cls}>
                          {tok.text}
                        </span>
                      ))
                    : ' '}
                </span>
              </div>
            ))}
          </code>
        </pre>
      </div>
    </div>
  );
}
