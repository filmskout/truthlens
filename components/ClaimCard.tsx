"use client";

import type { ClaimResult, ClaimVerdict } from "@/lib/types";

function scoreColor(score: number) {
  if (score >= 70) return "#22c55e";
  if (score >= 40) return "#eab308";
  return "#ef4444";
}

/** 属实/不实/证据不足 等结论 → 绿/红/黄 分类 pill 颜色 */
function verdictTone(verdict: string): { bg: string; fg: string; border: string } {
  if (/不实|虚假|false/i.test(verdict)) {
    return { bg: "rgba(239,68,68,0.12)", fg: "#f87171", border: "rgba(239,68,68,0.35)" };
  }
  if (/不足|存疑|uncertain|unclear/i.test(verdict)) {
    return { bg: "rgba(234,179,8,0.12)", fg: "#eab308", border: "rgba(234,179,8,0.35)" };
  }
  return { bg: "rgba(34,197,94,0.12)", fg: "#4ade80", border: "rgba(34,197,94,0.35)" };
}

/** 模型 badge 配色：Kimi = indigo, MiniMax = cyan */
const MODEL_STYLE: Record<string, { bg: string; fg: string; border: string }> = {
  Kimi: { bg: "rgba(99,102,241,0.14)", fg: "#a5b4fc", border: "rgba(99,102,241,0.4)" },
  MiniMax: { bg: "rgba(34,211,238,0.14)", fg: "#67e8f9", border: "rgba(34,211,238,0.4)" },
};

function ModelBadge({ name }: { name: "Kimi" | "MiniMax" }) {
  const s = MODEL_STYLE[name];
  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide"
      style={{ background: s.bg, color: s.fg, border: `1px solid ${s.border}` }}
    >
      {name}
    </span>
  );
}

function VerdictPill({ verdict }: { verdict: string }) {
  const tone = verdictTone(verdict);
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ background: tone.bg, color: tone.fg, border: `1px solid ${tone.border}` }}
    >
      {verdict}
    </span>
  );
}

function VerdictBlock({
  name,
  verdict,
}: {
  name: "Kimi" | "MiniMax";
  verdict: ClaimVerdict | null;
}) {
  const label = name === "Kimi" ? "Kimi 裁决" : "MiniMax 裁决";
  if (!verdict) {
    return (
      <div className="flex-1 rounded-lg border border-[#3b3b52] bg-[#14141f] p-3">
        <div className="flex items-center gap-2 mb-1">
          <ModelBadge name={name} />
          <span className="text-xs font-semibold text-[#9f9fb3]">{label}</span>
        </div>
        <div className="text-sm text-[#6b6b80]">无结果 No result</div>
      </div>
    );
  }
  const color = scoreColor(verdict.score);
  const clampedScore = Math.max(0, Math.min(100, verdict.score));
  return (
    <div className="flex-1 rounded-lg border border-[#3b3b52] bg-[#14141f] p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <ModelBadge name={name} />
          <span className="text-xs font-semibold text-[#9f9fb3]">{label}</span>
        </div>
        <div className="text-lg font-bold" style={{ color }}>
          {verdict.score}
        </div>
      </div>
      <div className="tl-mini-bar mb-2">
        <div
          className="tl-mini-bar__fill"
          style={{ width: `${clampedScore}%`, background: color }}
        />
      </div>
      <div className="mb-1.5">
        <VerdictPill verdict={verdict.verdict} />
      </div>
      <div className="text-xs text-[#c4c4d4] leading-relaxed">{verdict.reasoning}</div>
    </div>
  );
}

export function ClaimCard({ result }: { result: ClaimResult }) {
  return (
    <div className="rounded-xl border border-[#2a2a3d] bg-[#0f0f18] p-4 space-y-3">
      <div className="flex items-start gap-2">
        <span className="shrink-0 rounded-full bg-[#26263a] text-[#8ab4ff] text-xs font-bold px-2 py-1">
          #{result.id}
        </span>
        <p className="text-sm md:text-base font-medium leading-relaxed">{result.claim}</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <VerdictBlock name="Kimi" verdict={result.kimiVerdict} />
        <VerdictBlock name="MiniMax" verdict={result.minimaxVerdict} />
      </div>

      <div>
        <div className="text-xs font-semibold text-[#9f9fb3] mb-1">
          证据来源 Evidence Sources ({result.evidence.length})
        </div>
        {result.evidence.length === 0 ? (
          <div className="text-xs text-[#6b6b80]">未检索到相关证据 No evidence found</div>
        ) : (
          <ul className="space-y-1">
            {result.evidence.map((e, i) => (
              <li key={i} className="text-xs">
                <a
                  href={e.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-[#8ab4ff] hover:underline break-all"
                >
                  {e.title}
                </a>
                {e.snippet && (
                  <div className="text-[#8a8a9e] mt-0.5">{e.snippet}</div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
