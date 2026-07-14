/** TruthLens 管道共享类型 / shared pipeline types */

export interface RequestLogEntry {
  step: string; // e.g. "主张拆解 Claim Extraction"
  model: string;
  requestId: string;
  inputSummary: string;
  outputSummary: string;
}

export interface EvidenceItem {
  title: string;
  snippet: string;
  url: string;
}

export interface ClaimVerdict {
  score: number; // 0-100
  verdict: string; // e.g. "大致属实" / "存疑" / "不实"
  reasoning: string;
}

export interface ClaimResult {
  id: number;
  claim: string;
  evidence: EvidenceItem[];
  kimiVerdict: ClaimVerdict | null;
  minimaxVerdict: ClaimVerdict | null;
}

export interface VerifyReport {
  claims: ClaimResult[];
  truthScore: number;
  summary: string;
  requestLog: RequestLogEntry[];
  sourceTitle?: string;
  sourceUrl?: string;
}

/** NDJSON 流事件：每行一个 JSON 对象，供前端逐步渲染进度 */
export type StreamEvent =
  | { type: "progress"; step: string; message: string }
  | { type: "log"; entry: RequestLogEntry }
  | { type: "claims"; claims: { id: number; claim: string }[] }
  | { type: "claim_update"; claim: ClaimResult }
  | { type: "done"; report: VerifyReport }
  | { type: "error"; message: string };
