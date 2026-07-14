import { NextRequest } from "next/server";
import { gonkaCall, MODELS } from "@/lib/gonka";
import { extractFromUrl, looksLikeUrl } from "@/lib/extract";
import { searchEvidence } from "@/lib/search";
import { parseModelJson } from "@/lib/parseJson";
import type {
  ClaimResult,
  ClaimVerdict,
  RequestLogEntry,
  StreamEvent,
  VerifyReport,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_CLAIMS = 5;

function summarize(s: string, n = 120): string {
  const clean = s.replace(/\s+/g, " ").trim();
  return clean.length > n ? clean.slice(0, n) + "…" : clean;
}

function sseWriter(controller: ReadableStreamDefaultController) {
  const encoder = new TextEncoder();
  return (event: StreamEvent) => {
    controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
  };
}

export async function POST(req: NextRequest) {
  if (!process.env.GONKA_API_KEY) {
    return new Response(
      JSON.stringify({
        type: "error",
        message:
          "GONKA_API_KEY 未配置 GONKA_API_KEY is not set on the server. 请在 .env.local 中设置后重启服务。",
      } satisfies StreamEvent) + "\n",
      { status: 500, headers: { "content-type": "application/x-ndjson" } },
    );
  }

  let body: { text?: string; hasImage?: boolean };
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ type: "error", message: "无效的请求体 Invalid request body" }) + "\n",
      { status: 400, headers: { "content-type": "application/x-ndjson" } },
    );
  }

  const rawInput = (body.text ?? "").trim();
  if (!rawInput && !body.hasImage) {
    return new Response(
      JSON.stringify({ type: "error", message: "请输入文本或链接 Please provide text or a URL" }) + "\n",
      { status: 400, headers: { "content-type": "application/x-ndjson" } },
    );
  }

  const stream = new ReadableStream({
    async start(controller) {
      const emit = sseWriter(controller);
      const requestLog: RequestLogEntry[] = [];

      const logCall = (
        step: string,
        model: string,
        requestId: string,
        inputSummary: string,
        outputSummary: string,
      ) => {
        const entry: RequestLogEntry = {
          step,
          model,
          requestId,
          inputSummary: summarize(inputSummary),
          outputSummary: summarize(outputSummary),
        };
        requestLog.push(entry);
        emit({ type: "log", entry });
      };

      try {
        // ---- 输入准备 Input preparation ----
        let sourceText = rawInput;
        let sourceTitle: string | undefined;
        let sourceUrl: string | undefined;

        if (body.hasImage && !rawInput) {
          emit({
            type: "error",
            message:
              "OCR 暂不可用，请粘贴文字内容 OCR not available yet — please paste the text instead.",
          });
          controller.close();
          return;
        }

        if (looksLikeUrl(rawInput)) {
          emit({ type: "progress", step: "input", message: "正在抓取链接内容 Fetching URL…" });
          try {
            const extracted = await extractFromUrl(rawInput);
            sourceText = extracted.text;
            sourceTitle = extracted.title;
            sourceUrl = extracted.sourceUrl;
          } catch (err) {
            emit({
              type: "error",
              message: `链接抓取失败 Failed to fetch URL: ${
                err instanceof Error ? err.message : String(err)
              }`,
            });
            controller.close();
            return;
          }
        }

        // ---- Step 1: 主张拆解 Claim Extraction (Kimi) ----
        emit({ type: "progress", step: "claims", message: "Kimi 正在拆解可验证主张…" });
        const claimPrompt = `你是事实核查助手。请从以下文本中提取最多 ${MAX_CLAIMS} 条独立的、可验证的事实性主张（claims）。
忽略主观意见、感叹、修辞性语句，只保留可以用证据核实真假的陈述。
仅输出 JSON 数组，不要任何解释文字，格式：
[{"claim": "主张内容"}, ...]

文本：
"""
${sourceText.slice(0, 6000)}
"""`;

        let claims: { id: number; claim: string }[] = [];
        try {
          const claimRes = await gonkaCall(MODELS.KIMI, [
            { role: "user", content: claimPrompt },
          ]);
          logCall(
            "主张拆解 Claim Extraction",
            claimRes.model,
            claimRes.requestId,
            summarize(sourceText, 200),
            claimRes.output,
          );
          const parsed = parseModelJson<{ claim: string }[]>(claimRes.output);
          claims = parsed
            .slice(0, MAX_CLAIMS)
            .map((c, i) => ({ id: i + 1, claim: String(c.claim ?? "").trim() }))
            .filter((c) => c.claim.length > 0);
        } catch (err) {
          emit({
            type: "error",
            message: `主张拆解失败 Claim extraction failed: ${
              err instanceof Error ? err.message : String(err)
            }`,
          });
          controller.close();
          return;
        }

        if (claims.length === 0) {
          emit({
            type: "error",
            message: "未能从输入中提取到可验证主张 No verifiable claims found in the input",
          });
          controller.close();
          return;
        }

        emit({ type: "claims", claims });

        // ---- Step 2 + 3: 逐条主张 证据检索 + 双模型裁决 ----
        const claimResults: ClaimResult[] = [];

        for (const c of claims) {
          emit({
            type: "progress",
            step: "evidence",
            message: `正在检索证据 Searching evidence for claim #${c.id}…`,
          });

          const evidence = await searchEvidence(c.claim, 3);

          const evidenceText =
            evidence.length > 0
              ? evidence
                  .map((e, i) => `[${i + 1}] ${e.title}\n${e.snippet}\n来源: ${e.url}`)
                  .join("\n\n")
              : "（未检索到相关证据 No evidence found）";

          const judgePrompt = `你是严谨的事实核查员。请基于以下检索到的证据，判断该主张的真实性。
主张 Claim: "${c.claim}"

证据 Evidence:
${evidenceText}

请仅输出 JSON，不要任何额外文字，格式：
{"score": 0到100之间的整数（真实性置信度，0=完全不实，100=完全属实）, "verdict": "简短结论（如：属实/大致属实/证据不足/存疑/不实）", "reasoning": "简要理由，2-3句话，引用证据编号"}`;

          const [kimiRes, minimaxRes] = await Promise.allSettled([
            gonkaCall(MODELS.KIMI, [{ role: "user", content: judgePrompt }]),
            gonkaCall(MODELS.MINIMAX, [{ role: "user", content: judgePrompt }]),
          ]);

          let kimiVerdict: ClaimVerdict | null = null;
          let minimaxVerdict: ClaimVerdict | null = null;

          if (kimiRes.status === "fulfilled") {
            try {
              kimiVerdict = parseModelJson<ClaimVerdict>(kimiRes.value.output);
              logCall(
                `裁决 Verdict (claim #${c.id})`,
                kimiRes.value.model,
                kimiRes.value.requestId,
                c.claim,
                kimiRes.value.output,
              );
            } catch {
              logCall(
                `裁决 Verdict (claim #${c.id}, parse failed)`,
                kimiRes.value.model,
                kimiRes.value.requestId,
                c.claim,
                kimiRes.value.output,
              );
            }
          }
          if (minimaxRes.status === "fulfilled") {
            try {
              minimaxVerdict = parseModelJson<ClaimVerdict>(minimaxRes.value.output);
              logCall(
                `裁决 Verdict (claim #${c.id})`,
                minimaxRes.value.model,
                minimaxRes.value.requestId,
                c.claim,
                minimaxRes.value.output,
              );
            } catch {
              logCall(
                `裁决 Verdict (claim #${c.id}, parse failed)`,
                minimaxRes.value.model,
                minimaxRes.value.requestId,
                c.claim,
                minimaxRes.value.output,
              );
            }
          }

          const claimResult: ClaimResult = {
            id: c.id,
            claim: c.claim,
            evidence,
            kimiVerdict,
            minimaxVerdict,
          };
          claimResults.push(claimResult);
          emit({ type: "claim_update", claim: claimResult });
        }

        // ---- Step 4: 仲裁 Arbitration (MiniMax) ----
        emit({ type: "progress", step: "arbitration", message: "MiniMax 正在综合仲裁总分…" });

        const arbitrationInput = claimResults
          .map(
            (r, i) =>
              `${i + 1}. ${r.claim}\n   Kimi: ${
                r.kimiVerdict ? `${r.kimiVerdict.score}分 ${r.kimiVerdict.verdict}` : "无结果"
              }\n   MiniMax: ${
                r.minimaxVerdict
                  ? `${r.minimaxVerdict.score}分 ${r.minimaxVerdict.verdict}`
                  : "无结果"
              }`,
          )
          .join("\n");

        const arbitrationPrompt = `你是最终仲裁员。以下是若干条主张及两个独立模型给出的真实性评分（0-100，越高越真实）：

${arbitrationInput}

请综合以上信息，给出：
1. 一个整体真实度分数 truthScore（0-100 整数），代表全文的总体可信度
2. 一段简短总结 summary（3-5句话，中文，概括核查结论和主要问题点）

仅输出 JSON，不要任何额外文字，格式：
{"truthScore": 0到100的整数, "summary": "总结文字"}`;

        let truthScore = 50;
        let summaryText = "仲裁失败，无法生成总结。Arbitration failed.";
        try {
          const arbRes = await gonkaCall(MODELS.MINIMAX, [
            { role: "user", content: arbitrationPrompt },
          ]);
          logCall(
            "仲裁 Arbitration",
            arbRes.model,
            arbRes.requestId,
            summarize(arbitrationInput, 200),
            arbRes.output,
          );
          const parsed = parseModelJson<{ truthScore: number; summary: string }>(
            arbRes.output,
          );
          truthScore = Math.max(0, Math.min(100, Math.round(Number(parsed.truthScore))));
          summaryText = String(parsed.summary ?? summaryText);
        } catch (err) {
          // 保底：用两模型平均分兜底
          const scores = claimResults.flatMap((r) =>
            [r.kimiVerdict?.score, r.minimaxVerdict?.score].filter(
              (n): n is number => typeof n === "number",
            ),
          );
          truthScore =
            scores.length > 0
              ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
              : 50;
          summaryText = `仲裁调用失败，已按各主张平均分兜底计算总分。Arbitration call failed, fell back to averaging claim scores. (${
            err instanceof Error ? err.message : String(err)
          })`;
        }

        const report: VerifyReport = {
          claims: claimResults,
          truthScore,
          summary: summaryText,
          requestLog,
          sourceTitle,
          sourceUrl,
        };

        emit({ type: "done", report });
        controller.close();
      } catch (err) {
        emit({
          type: "error",
          message: `内部错误 Internal error: ${
            err instanceof Error ? err.message : String(err)
          }`,
        });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-cache",
    },
  });
}
