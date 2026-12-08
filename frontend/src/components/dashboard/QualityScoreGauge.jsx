import { useEffect, useState } from 'react';

export default function QualityScoreGauge({ score, animationKey }) {
  const numericScore = Number(score);
  const hasValidScore = Number.isFinite(numericScore);
  const clampedTarget = hasValidScore
    ? Math.max(0, Math.min(100, Math.round(numericScore)))
    : 0;

  const [displayScore, setDisplayScore] = useState(0);

  useEffect(() => {
    if (!hasValidScore) {
      setDisplayScore(0);
      return undefined;
    }

    let frameId;
    const durationMs = 750;
    const startTime = performance.now();
    setDisplayScore(0);

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(eased * clampedTarget));
      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [clampedTarget, hasValidScore, animationKey]);

  if (!hasValidScore) return null;

  const size = 148;
  const strokeWidth = 10;
  const center = size / 2;
  const radius = center - strokeWidth;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (displayScore / 100) * circumference;

  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-[#C8E4D3] bg-[#FFFFFF] p-4 shadow-xs"
      aria-label={`Code Quality Score: ${clampedTarget}%`}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-hidden="true"
        >
          {/* Light mint background track */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#C8E4D3"
            strokeWidth={strokeWidth}
          />
          {/* Green circular progress arc */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#087A55"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
          <span className="text-3xl font-bold tracking-tight text-[#173C30] tabular-nums">
            {displayScore}%
          </span>
          <span className="mt-1 text-[10.5px] font-medium leading-tight text-[#668276]">
            Code Quality Score
          </span>
        </div>
      </div>
    </div>
  );
}
