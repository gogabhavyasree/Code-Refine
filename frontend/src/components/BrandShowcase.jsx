import { ScanSearch, Sparkles, Zap } from 'lucide-react';
import FemaleDeveloperIllustration from './FemaleDeveloperIllustration';

const FEATURES = [
  {
    icon: ScanSearch,
    title: 'Smart Code Analysis',
    description: 'Deep AST inspection to pinpoint bugs and edge cases early.',
  },
  {
    icon: Zap,
    title: 'AI Code Optimization',
    description: 'Refactor slow loops and memory leaks into clean logic.',
  },
  {
    icon: Sparkles,
    title: 'Intelligent Code Suggestions',
    description: 'Context-aware patches tailored to your architecture.',
  },
];

export default function BrandShowcase() {
  return (
    <section className="flex flex-col justify-between gap-5 lg:pr-4">
      {/* Brand Header & Hero Title */}
      <div className="space-y-4">
        <div className="inline-flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C8E4D3] bg-[#FFFFFF] shadow-xs">
            <svg
              viewBox="0 0 28 28"
              className="h-5 w-5"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M10 8L4.5 14L10 20"
                stroke="#087A55"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M18 8L23.5 14L18 20"
                stroke="#087A55"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M15.5 6.5L12.5 21.5"
                stroke="#173C30"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-[#173C30]">
                Code<span className="text-[#087A55]">Refine</span>
              </span>
              <span className="rounded-full border border-[#C8E4D3] bg-[#DCEFE5] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#173C30]">
                Code Platform
              </span>
            </div>
            <p className="text-[11px] text-[#668276]">
              AI-Powered Code Review &amp; Optimization Engine
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <h1 className="text-3xl font-extrabold leading-[1.13] tracking-tight text-[#173C30] sm:text-4xl">
            Write Better Code.{' '}
            <span className="text-[#087A55]">Build Smarter.</span>
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-[#668276]">
            Detect bugs, improve code quality, and generate optimized code with
            the power of Generative AI.
          </p>
        </div>
      </div>

      {/* Centered 3D Girl Typing Illustration (Replacing Code Editor Preview) */}
      <FemaleDeveloperIllustration />

      {/* Three Feature Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, description }) => (
          <div
            key={title}
            className="glass-card rounded-xl p-3.5 transition-all duration-150"
          >
            <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#C8E4D3] bg-[#DCEFE5] text-[#087A55]">
              <Icon className="h-4 w-4" />
            </div>
            <h3 className="text-xs font-semibold text-[#173C30] sm:text-[13px]">
              {title}
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-[#668276]">
              {description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
