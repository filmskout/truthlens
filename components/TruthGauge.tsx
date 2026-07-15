"use client";

import { useEffect, useState } from "react";

/** 真相分数仪表盘：0-100，颜色随分数在 红→黄→绿 间插值，弧线动画渐入 */

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** score 0-100 → 红(#ef4444) → 黄(#eab308) → 绿(#22c55e) 插值 */
function interpolateColor(score: number) {
  const clamped = Math.max(0, Math.min(100, score));
  const red = { r: 239, g: 68, b: 68 };
  const amber = { r: 234, g: 179, b: 8 };
  const green = { r: 34, g: 197, b: 94 };
  const [from, to, t] =
    clamped <= 50
      ? [red, amber, clamped / 50]
      : [amber, green, (clamped - 50) / 50];
  const r = Math.round(lerp(from.r, to.r, t));
  const g = Math.round(lerp(from.g, to.g, t));
  const b = Math.round(lerp(from.b, to.b, t));
  return `rgb(${r}, ${g}, ${b})`;
}

export function TruthGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const color = interpolateColor(clamped);
  const label =
    clamped >= 70 ? "较为可信 Likely True" : clamped >= 40 ? "存疑 Uncertain" : "可能不实 Likely False";

  const radius = 80;
  const circumference = Math.PI * radius; // 半圆周长

  // 从 0 动画渐入到当前分数对应的 offset，score 变化时同步过渡
  const [animatedOffset, setAnimatedOffset] = useState(circumference);
  useEffect(() => {
    const targetOffset = circumference * (1 - clamped / 100);
    const raf = requestAnimationFrame(() => setAnimatedOffset(targetOffset));
    return () => cancelAnimationFrame(raf);
  }, [clamped, circumference]);

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width="200" height="110" viewBox="0 0 200 110" className="tl-gauge-arc">
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke="#26263a"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke={color}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={animatedOffset}
          style={{
            transition: "stroke-dashoffset 1s cubic-bezier(0.16, 1, 0.3, 1), stroke 0.6s ease",
            filter: `drop-shadow(0 0 6px ${color}66)`,
          }}
        />
        <text
          x="100"
          y="85"
          textAnchor="middle"
          fontSize="36"
          fontWeight="bold"
          fill={color}
        >
          {clamped}
        </text>
      </svg>
      <div className="text-sm text-[#9f9fb3]">
        真相分数 Truth Score · <span style={{ color }}>{label}</span>
      </div>
    </div>
  );
}
