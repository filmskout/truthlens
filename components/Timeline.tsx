"use client";

import type { RequestLogEntry } from "@/lib/types";
import { PipelineStepIcon, resolvePipelineStep } from "@/components/PipelineIcon";

export function Timeline({ entries }: { entries: RequestLogEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <div className="space-y-2">
      {entries.map((e, i) => {
        const meta = resolvePipelineStep(e.step);
        return (
          <div
            key={i}
            className="rounded-lg border border-[#2a2a3d] bg-[#0f0f18] p-3 text-xs"
          >
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span
                className="flex items-center gap-1.5 rounded px-2 py-0.5 font-semibold"
                style={{ background: "#26263a", color: meta.color }}
              >
                <PipelineStepIcon step={meta.key} size={13} />
                {e.step}
              </span>
              <span className="text-[#9f9fb3]">{e.model}</span>
              <span className="text-[#6b6b80] font-mono break-all">
                req: {e.requestId}
              </span>
            </div>
            <div className="text-[#8a8a9e]">
              <span className="text-[#6b6b80]">输入 In:</span> {e.inputSummary}
            </div>
            <div className="text-[#8a8a9e]">
              <span className="text-[#6b6b80]">输出 Out:</span> {e.outputSummary}
            </div>
          </div>
        );
      })}
    </div>
  );
}
