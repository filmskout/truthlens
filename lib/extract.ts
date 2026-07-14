/**
 * 极简 readability：服务端抓取 URL，去标签，取最长文本块作为正文。
 * Minimal server-side "readability": fetch URL, strip tags, keep the longest text block.
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export interface ExtractResult {
  text: string;
  title?: string;
  sourceUrl?: string;
}

/** 判断输入是否是一个可抓取的 URL */
export function looksLikeUrl(input: string): boolean {
  const s = input.trim();
  if (!/^https?:\/\//i.test(s)) return false;
  try {
    new URL(s);
    return true;
  } catch {
    return false;
  }
}

function stripTagsToBlocks(html: string): string[] {
  // 移除 script/style/noscript/svg 整块
  let cleaned = html.replace(
    /<(script|style|noscript|svg|iframe)[\s\S]*?<\/\1>/gi,
    " ",
  );
  // 把块级标签换成换行，制造分段
  cleaned = cleaned.replace(
    /<\/(p|div|li|br|h[1-6]|section|article|tr)>/gi,
    "\n",
  );
  // 去掉剩余所有标签
  cleaned = cleaned.replace(/<[^>]+>/g, " ");
  // 解码常见实体
  cleaned = cleaned
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  return cleaned
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0);
}

/** 从 HTML 中取"最长文本块"拼接正文（简单启发式，非真实 Readability 算法） */
function extractMainText(html: string): string {
  const lines = stripTagsToBlocks(html);
  // 按长度过滤掉太短的碎片（导航/按钮文案等），保留有实质内容的段落
  const meaningful = lines.filter((l) => l.length >= 20);
  if (meaningful.length === 0) return lines.join(" ").slice(0, 4000);
  // 取最长的若干段拼接，最多 8000 字符，保留原始顺序
  const sorted = [...meaningful].sort((a, b) => b.length - a.length);
  const topSet = new Set(sorted.slice(0, 30));
  const ordered = meaningful.filter((l) => topSet.has(l));
  return ordered.join("\n").slice(0, 8000);
}

function extractTitle(html: string): string | undefined {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? m[1].replace(/\s+/g, " ").trim() : undefined;
}

export async function extractFromUrl(
  url: string,
  timeoutMs = 10000,
): Promise<ExtractResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html,*/*" },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`抓取失败 Fetch failed: HTTP ${res.status}`);
    }
    const html = await res.text();
    const text = extractMainText(html);
    const title = extractTitle(html);
    if (!text || text.length < 20) {
      throw new Error("未能从该 URL 提取到有效正文 Could not extract meaningful text");
    }
    return { text, title, sourceUrl: url };
  } finally {
    clearTimeout(timer);
  }
}
