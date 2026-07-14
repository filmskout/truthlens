"use client";

import type { ClaimResult, ClaimVerdict } from "@/lib/types";

function scoreColor(score: number) {
  if (score >= 70) return "#22c55e";
  if (score >= 40) return "#eab308";
  return "#ef4444";
}

function VerdictBlock({
  name,
  verdict,
}: {
  name: string;
  verdict: ClaimVerdict | null;
}) {
  if (!verdict) {
    return (
      <div className="flex-1 rounded-lg border border-[#3b3b52] bg-[#14141f] p-3">
        <div className="text-xs font-semibold text-[#9f9fb3] mb-1">{name}</div>
        <div className="text-sm text-[#6b6b80]">无结果 No result</div>
      </div>
    );
  }
  const color = scoreColor(verdict.score);
  return (
    <div className="flex-1 rounded-lg border border-[#3b3b52] bg-[#14141f] p-3">
      <div className="flex items-center justify-between mb-1">
        <div className="text-xs font-semibold text-[#9f9fb3]">{name}</div>
        <div className="text-lg font-bold" style={{ color }}>
          {verdict.score}
        </div>
      </div>
      <div className="text-sm font-medium mb-1" style={{ color }}>
        {verdict.verdict}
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
        <VerdictBlock name="Kimi 裁决" verdict={result.kimiVerdict} />
        <VerdictBlock name="MiniMax 裁决" verdict={result.minimaxVerdict} />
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
