"use client";
/**
 * 管道步骤图标 Pipeline step icons — pure inline SVG, 1.5px stroke, no assets/deps.
 * Shared between the live progress banner and the reasoning timeline so the
 * four-stage identity (拆解/检索/裁决/仲裁) stays visually consistent everywhere.
 */

export type PipelineStepKey = "claims" | "evidence" | "verdict" | "arbitration";

export interface PipelineStepMeta {
  key: PipelineStepKey;
  label: string;
  color: string;
}

export const PIPELINE_STEPS: Record<PipelineStepKey, PipelineStepMeta> = {
  claims: { key: "claims", label: "主张拆解 Claim Decomposition", color: "#6366f1" },
  evidence: { key: "evidence", label: "证据检索 Evidence Retrieval", color: "#22d3ee" },
  verdict: { key: "verdict", label: "双模型裁决 Dual-Model Verdict", color: "#a78bfa" },
  arbitration: { key: "arbitration", label: "仲裁 Arbitration", color: "#22c55e" },
};

/** 依据 step/message 文本关键字判断所处管道阶段 — 不改动后端事件结构，仅前端展示推断 */
export function resolvePipelineStep(text: string): PipelineStepMeta {
  if (/拆解|extraction|claims?$/i.test(text)) return PIPELINE_STEPS.claims;
  if (/证据|evidence|search/i.test(text)) return PIPELINE_STEPS.evidence;
  if (/裁决|verdict/i.test(text)) return PIPELINE_STEPS.verdict;
  if (/仲裁|arbitration/i.test(text)) return PIPELINE_STEPS.arbitration;
  return PIPELINE_STEPS.claims;
}

function IconShell({
  color,
  children,
  size = 18,
}: {
  color: string;
  children: React.ReactNode;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** 主张拆解 — scissors / split icon */
export function ClaimsIcon({ color = PIPELINE_STEPS.claims.color, size }: { color?: string; size?: number }) {
  return (
    <IconShell color={color} size={size}>
      <circle cx="6" cy="6" r="2.5" />
      <circle cx="6" cy="18" r="2.5" />
      <path d="M8.5 7.5 20 18" />
      <path d="M8.5 16.5 20 6" />
    </IconShell>
  );
}

/** 证据检索 — magnifier icon */
export function EvidenceIcon({ color = PIPELINE_STEPS.evidence.color, size }: { color?: string; size?: number }) {
  return (
    <IconShell color={color} size={size}>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15 20.5 20.5" />
    </IconShell>
  );
}

/** 双模型裁决 — scales icon */
export function VerdictIcon({ color = PIPELINE_STEPS.verdict.color, size }: { color?: string; size?: number }) {
  return (
    <IconShell color={color} size={size}>
      <path d="M12 3v16" />
      <path d="M6 7h12" />
      <path d="M3 7 6 3l3 4-3 5.5a3 3 0 0 1-3-5.5Z" />
      <path d="M15 7l3-4 3 4-3 5.5a3 3 0 0 1-3-5.5Z" />
      <path d="M8.5 21h7" />
    </IconShell>
  );
}

/** 仲裁 — gavel icon */
export function ArbitrationIcon({ color = PIPELINE_STEPS.arbitration.color, size }: { color?: string; size?: number }) {
  return (
    <IconShell color={color} size={size}>
      <path d="m9 6 6 6" />
      <path d="m5.5 9.5 4-4 3.5 3.5-4 4Z" />
      <path d="M13.5 5.5 18 10" />
      <path d="m3 21 6-6" />
      <path d="M12.5 12.5 20 20" />
    </IconShell>
  );
}

export function PipelineStepIcon({ step, size }: { step: PipelineStepKey; color?: string; size?: number }) {
  const color = PIPELINE_STEPS[step].color;
  switch (step) {
    case "claims":
      return <ClaimsIcon color={color} size={size} />;
    case "evidence":
      return <EvidenceIcon color={color} size={size} />;
    case "verdict":
      return <VerdictIcon color={color} size={size} />;
    case "arbitration":
      return <ArbitrationIcon color={color} size={size} />;
  }
}
