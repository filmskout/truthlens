"use client";

import { useRef, useState } from "react";
import { GonkaBadge, type GonkaRequestEntry } from "@/components/GonkaBadge";
import { TruthGauge } from "@/components/TruthGauge";
import { ClaimCard } from "@/components/ClaimCard";
import { Timeline } from "@/components/Timeline";
import {
  ArbitrationIcon,
  ClaimsIcon,
  PipelineStepIcon,
  VerdictIcon,
  resolvePipelineStep,
} from "@/components/PipelineIcon";
import type { ClaimResult, RequestLogEntry, StreamEvent, VerifyReport } from "@/lib/types";

type Phase = "idle" | "running" | "done" | "error";

const EXAMPLE_CLAIMS = [
  "长城太空肉眼可见",
  "The Eiffel Tower was completed in 1889",
  "2026年某国际车展上，一款量产电动车宣称充电5分钟续航1000公里",
];

export default function Home() {
  const [input, setInput] = useState("");
  const [hasImage, setHasImage] = useState(false);
  const [imageName, setImageName] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progressMsg, setProgressMsg] = useState("");
  const [claims, setClaims] = useState<ClaimResult[]>([]);
  const [requestLog, setRequestLog] = useState<RequestLogEntry[]>([]);
  const [report, setReport] = useState<VerifyReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const badgeEntries: GonkaRequestEntry[] = requestLog.map((e) => ({
    requestId: e.requestId,
    model: e.model,
    step: e.step,
  }));

  const reset = () => {
    setPhase("idle");
    setProgressMsg("");
    setClaims([]);
    setRequestLog([]);
    setReport(null);
    setErrorMsg(null);
    setCopied(false);
  };

  const handleFile = (f: File | null) => {
    if (!f) {
      setHasImage(false);
      setImageName(null);
      return;
    }
    setHasImage(true);
    setImageName(f.name);
  };

  const runVerify = async () => {
    if (!input.trim() && !hasImage) return;
    reset();
    setPhase("running");

    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: input, hasImage }),
      });

      if (!res.body) throw new Error("无响应流 No response stream");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          let event: StreamEvent;
          try {
            event = JSON.parse(line);
          } catch {
            continue;
          }
          handleEvent(event);
        }
      }
      if (buffer.trim()) {
        try {
          handleEvent(JSON.parse(buffer));
        } catch {
          /* ignore trailing partial line */
        }
      }
    } catch (err) {
      setPhase("error");
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  function handleEvent(event: StreamEvent) {
    switch (event.type) {
      case "progress":
        setProgressMsg(event.message);
        break;
      case "log":
        setRequestLog((prev) => [...prev, event.entry]);
        break;
      case "claims":
        setClaims(
          event.claims.map((c) => ({
            id: c.id,
            claim: c.claim,
            evidence: [],
            kimiVerdict: null,
            minimaxVerdict: null,
          })),
        );
        break;
      case "claim_update":
        setClaims((prev) =>
          prev.map((c) => (c.id === event.claim.id ? event.claim : c)),
        );
        break;
      case "done":
        setReport(event.report);
        setClaims(event.report.claims);
        setPhase("done");
        setProgressMsg("");
        break;
      case "error":
        setPhase("error");
        setErrorMsg(event.message);
        break;
    }
  }

  const copyAudit = async () => {
    if (!report) return;
    await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex-1 flex flex-col">
      <header className="border-b border-[#2a2a3d] px-6 py-8">
        <div className="max-w-4xl mx-auto flex items-center gap-4">
          <div className="tl-scan">
            <span className="tl-scan__ring" />
            <span className="tl-scan__ring tl-scan__ring--delay" />
            <span className="tl-scan__sweep" />
            <span className="tl-scan__core" />
          </div>
          <div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
              <span className="tl-title-gradient">TruthLens</span>{" "}
              <span className="text-[#8ab4ff]">真相透镜</span>
            </h1>
            <p className="text-sm text-[#9f9fb3] mt-1.5">
              去中心化事实核查 · Decentralized Fact-Checking
              <span className="text-[#6b6b80]"> · powered by Gonka (Kimi + MiniMax)</span>
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-8 space-y-8">
        {/* 输入区 Input */}
        <section className="space-y-3">
          <label className="block text-sm font-semibold text-[#c4c4d4]">
            粘贴文本或链接 Paste text or a URL
          </label>
          <div className="tl-glow-card">
            <div className="tl-glow-card__inner p-3 space-y-3">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="粘贴一段新闻/推文/文章文本，或直接粘贴一个 URL 链接…&#10;Paste a news article, tweet, or a URL…"
                rows={6}
                className="w-full rounded-lg border border-[#3b3b52] bg-[#0f0f18] p-3 text-sm text-[#e6e6f0] placeholder:text-[#6b6b80] focus:outline-none focus:border-[#6366f1] resize-y"
                disabled={phase === "running"}
              />

              <div className="flex flex-wrap items-center gap-3">
                <label className="text-sm text-[#9f9fb3] flex items-center gap-2">
                  <span>图片上传 Image upload (可选 optional):</span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
                    disabled={phase === "running"}
                    className="text-xs text-[#9f9fb3] file:mr-2 file:rounded file:border-0 file:bg-[#26263a] file:text-[#d7d7e0] file:px-3 file:py-1 file:text-xs"
                  />
                </label>
                {imageName && (
                  <span className="text-xs text-[#eab308]">
                    已选择 {imageName} — OCR 暂不可用，请粘贴文字内容 OCR not available, please paste text
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={runVerify}
            disabled={phase === "running" || (!input.trim() && !hasImage)}
            className="rounded-lg bg-[#6366f1] hover:bg-[#5153d8] disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-5 py-2.5 text-sm transition"
          >
            {phase === "running" ? "核查中… Verifying…" : "开始核查 Verify"}
          </button>
        </section>

        {/* 空状态 Empty state: 示例 + 流程说明 */}
        {phase === "idle" && claims.length === 0 && !report && (
          <section className="space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#9f9fb3]">
                试试这些示例 Try an example claim
              </div>
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_CLAIMS.map((ex, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setInput(ex)}
                    className="rounded-full border border-[#3b3b52] bg-[#14141f] hover:bg-[#1c1c2c] hover:border-[#6366f1] text-xs text-[#c4c4d4] px-3 py-1.5 transition text-left max-w-full"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#2a2a3d] bg-[#0f0f18] p-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 text-center">
                <div className="flex flex-col items-center gap-1.5 flex-1">
                  <ClaimsIcon size={22} />
                  <span className="text-xs text-[#c4c4d4]">提取 Extract</span>
                </div>
                <span className="text-[#3b3b52] hidden sm:block">→</span>
                <div className="flex flex-col items-center gap-1.5 flex-1">
                  <VerdictIcon size={22} />
                  <span className="text-xs text-[#c4c4d4]">核验 Verify</span>
                </div>
                <span className="text-[#3b3b52] hidden sm:block">→</span>
                <div className="flex flex-col items-center gap-1.5 flex-1">
                  <ArbitrationIcon size={22} />
                  <span className="text-xs text-[#c4c4d4]">仲裁 Arbitrate</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 进度 Progress */}
        {phase === "running" && (
          <section className="rounded-lg border border-[#3b3b52] bg-[#0f0f18] p-4 text-sm text-[#8ab4ff] flex items-center gap-2.5">
            <span className="animate-pulse flex items-center gap-2.5">
              <PipelineStepIcon step={resolvePipelineStep(progressMsg).key} size={18} />
              {progressMsg || "处理中… Processing…"}
            </span>
          </section>
        )}

        {/* 错误 Error */}
        {phase === "error" && errorMsg && (
          <section className="rounded-lg border border-red-500/50 bg-red-500/10 p-4 text-sm text-red-300">
            {errorMsg}
          </section>
        )}

        {/* 结果 Results */}
        {(claims.length > 0 || report) && (
          <section className="space-y-6">
            {report && (
              <div className="flex flex-col md:flex-row md:items-center gap-6 rounded-xl border border-[#2a2a3d] bg-[#0f0f18] p-6">
                <TruthGauge score={report.truthScore} />
                <div className="flex-1 space-y-2">
                  <h2 className="text-lg font-bold">核查总结 Summary</h2>
                  <p className="text-sm text-[#c4c4d4] leading-relaxed">{report.summary}</p>
                  {report.sourceUrl && (
                    <p className="text-xs text-[#6b6b80] break-all">
                      来源 Source: {report.sourceTitle ?? report.sourceUrl} —{" "}
                      <a
                        href={report.sourceUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="text-[#8ab4ff] hover:underline"
                      >
                        {report.sourceUrl}
                      </a>
                    </p>
                  )}
                  <button
                    onClick={copyAudit}
                    className="mt-2 rounded-md bg-[#26263a] hover:bg-[#31314a] border border-[#3b3b52] text-xs font-semibold px-3 py-1.5 transition"
                  >
                    {copied ? "已复制 ✓ Copied" : "复制审计包 Copy Audit JSON"}
                  </button>
                </div>
              </div>
            )}

            <div>
              <h2 className="text-lg font-bold mb-3">
                主张核查详情 Claim Details ({claims.length})
              </h2>
              <div className="space-y-4">
                {claims.map((c) => (
                  <ClaimCard key={c.id} result={c} />
                ))}
              </div>
            </div>

            {requestLog.length > 0 && (
              <div>
                <h2 className="text-lg font-bold mb-3">
                  推理时间线 Reasoning Timeline ({requestLog.length})
                </h2>
                <Timeline entries={requestLog} />
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-[#2a2a3d] px-6 py-4 text-center text-xs text-[#6b6b80]">
        TruthLens · AI³ Hackathon Gonka Track · 所有判断由 AI 模型生成，仅供参考，请自行核实重要信息。
        <br />
        All verdicts are AI-generated for reference only — please verify important information independently.
      </footer>

      <GonkaBadge entries={badgeEntries} />
    </div>
  );
}
