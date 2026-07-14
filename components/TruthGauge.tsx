"use client";

/** 真相分数仪表盘：0-100，颜色随分数变化 */
export function TruthGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const color =
    clamped >= 70 ? "#22c55e" : clamped >= 40 ? "#eab308" : "#ef4444";
  const label =
    clamped >= 70 ? "较为可信 Likely True" : clamped >= 40 ? "存疑 Uncertain" : "可能不实 Likely False";

  const radius = 80;
  const circumference = Math.PI * radius; // 半圆周长
  const offset = circumference * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width="200" height="110" viewBox="0 0 200 110">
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
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.6s ease, stroke 0.6s ease" }}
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
