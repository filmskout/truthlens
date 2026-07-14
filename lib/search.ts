/**
 * DuckDuckGo HTML 搜索（无需 API key）。服务端抓取 https://html.duckduckgo.com/html/?q=...
 * 解析结果标题 + 摘要 + 链接，取前 3 条。失败时优雅降级为空数组。
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export interface SearchResult {
  title: string;
  snippet: string;
  url: string;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** DuckDuckGo 的结果链接经常是 //duckduckgo.com/l/?uddg=<encoded real url> 形式，需要解出真实 URL */
function resolveRealUrl(href: string): string {
  try {
    const full = href.startsWith("//") ? `https:${href}` : href;
    const u = new URL(full, "https://duckduckgo.com");
    const uddg = u.searchParams.get("uddg");
    if (uddg) return decodeURIComponent(uddg);
    return full;
  } catch {
    return href;
  }
}

export async function searchDuckDuckGo(
  query: string,
  limit = 3,
  timeoutMs = 8000,
): Promise<SearchResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
      {
        method: "POST",
        headers: {
          "User-Agent": UA,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: `q=${encodeURIComponent(query)}`,
        signal: controller.signal,
      },
    );
    if (!res.ok) return [];
    const html = await res.text();

    const results: SearchResult[] = [];
    const blockRe = /<div class="result[^"]*">([\s\S]*?)<\/div>\s*(?=<div class="result|$)/gi;
    const titleRe = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i;
    const snippetRe = /<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/i;

    let match: RegExpExecArray | null;
    while ((match = blockRe.exec(html)) !== null && results.length < limit) {
      const block = match[1];
      const titleMatch = block.match(titleRe);
      if (!titleMatch) continue;
      const snippetMatch = block.match(snippetRe);
      const url = resolveRealUrl(titleMatch[1]);
      const title = decodeEntities(titleMatch[2]);
      const snippet = snippetMatch ? decodeEntities(snippetMatch[1]) : "";
      if (!title || !url) continue;
      results.push({ title, snippet, url });
    }
    return results;
  } catch {
    // 网络失败/超时：优雅降级，返回空数组，由上层显示"未检索到证据"
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Wikipedia 搜索 API 兜底（无 key、对服务端友好）。DuckDuckGo HTML 端点会对
 * 数据中心 IP 返回 202 bot-challenge，导致证据永远为空 —— 因此先试 DDG，
 * 空结果时回退 Wikipedia。
 */
async function searchWikipedia(
  query: string,
  limit = 3,
  timeoutMs = 8000,
): Promise<SearchResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=${limit}`,
      { headers: { "User-Agent": UA }, signal: controller.signal },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      query?: { search?: { title: string; snippet: string }[] };
    };
    return (json.query?.search ?? []).map((r) => ({
      title: r.title,
      snippet: decodeEntities(r.snippet),
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, "_"))}`,
    }));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/** 证据检索入口：DDG 优先，空结果回退 Wikipedia。 */
export async function searchEvidence(
  query: string,
  limit = 3,
): Promise<SearchResult[]> {
  const ddg = await searchDuckDuckGo(query, limit);
  if (ddg.length > 0) return ddg;
  return searchWikipedia(query, limit);
}
