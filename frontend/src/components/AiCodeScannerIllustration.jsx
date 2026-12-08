import { CheckCircle2, Cpu, Sparkles } from 'lucide-react';

const CODE_LINES = [
  {
    num: '01',
    tokens: [
      { text: 'def ', cls: 'text-[#087A55] font-medium' },
      { text: 'analyze_dependencies', cls: 'text-[#173C30] font-medium' },
      { text: '(modules, graph):', cls: 'text-[#668276]' },
    ],
  },
  {
    num: '02',
    tokens: [
      { text: '    visited = ', cls: 'text-[#173C30]' },
      { text: 'set', cls: 'text-[#32A879]' },
      { text: '()', cls: 'text-[#668276]' },
    ],
  },
  {
    num: '03',
    status: 'warn',
    tokens: [
      { text: '    for item in modules: ', cls: 'text-[#668276] line-through decoration-[#DC2626]/70' },
      { text: '# O(n²) scan', cls: 'text-[#DC2626] italic' },
    ],
  },
  {
    num: '04',
    status: 'optimized',
    tokens: [
      { text: '+   lookup = ', cls: 'text-[#087A55] font-medium' },
      { text: '{m.id: m for m in modules}', cls: 'text-[#173C30]' },
    ],
  },
  {
    num: '05',
    tokens: [
      { text: '    return ', cls: 'text-[#087A55] font-medium' },
      { text: 'refine_ast', cls: 'text-[#173C30] font-medium' },
      { text: '(lookup, graph)', cls: 'text-[#668276]' },
    ],
  },
];

export default function AiCodeScannerIllustration() {
  return (
    <div className="w-full select-none">
      {/* Clean Warm White Code Inspection Window */}
      <div className="glass-panel overflow-hidden rounded-2xl">
        {/* Top Window Chrome */}
        <div className="flex items-center justify-between border-b border-[#C8E4D3] bg-[#DCEFE5]/70 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#B8DDC8]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#087A55]/80" />
          </div>
        </div>

        {/* Clean Warm Code Viewport */}
        <div className="bg-[#EAF5EF] px-4 py-3 font-mono text-[12px] leading-5 sm:text-[12.5px]">
          <div className="space-y-1">
            {CODE_LINES.map((line) => (
              <div
                key={line.num}
                className={`flex items-center rounded-md px-2 py-0.5 ${
                  line.status === 'warn'
                    ? 'border-l-2 border-[#DC2626] bg-[#DC2626]/8'
                    : line.status === 'optimized'
                    ? 'border-l-2 border-[#087A55] bg-[#087A55]/8'
                    : ''
                }`}
              >
                <span className="w-7 shrink-0 text-[11px] text-[#668276]/70 select-none">
                  {line.num}
                </span>
                <div className="truncate">
                  {line.tokens.map((tok, i) => (
                    <span key={i} className={tok.cls}>
                      {tok.text}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Telemetry Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#C8E4D3] bg-[#FFFFFF] px-4 py-2 text-[11px]">
          <div className="flex items-center gap-3 text-[#668276]">
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-[#087A55]" />
              <span>
                Quality Score: <strong className="text-[#173C30]">98.6%</strong>
              </span>
            </span>
            <span className="hidden h-3 w-px bg-[#C8E4D3] sm:inline-block" />
            <span className="hidden items-center gap-1 text-[#087A55] sm:inline-flex">
              <CheckCircle2 className="h-3.5 w-3.5" />
              O(1) Lookup Applied
            </span>
          </div>

          <span className="inline-flex items-center gap-1 rounded-md border border-[#C8E4D3] bg-[#DCEFE5] px-2 py-0.5 font-medium text-[#173C30]">
            <Sparkles className="h-3 w-3 text-[#087A55]" />
            -68% Latency
          </span>
        </div>
      </div>
    </div>
  );
}
