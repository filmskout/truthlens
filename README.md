# TruthLens 真相透镜

**Decentralized fact-checking, powered by Gonka.**
去中心化事实核查应用 — 由 [Gonka](https://gonka.ai) 去中心化推理网络驱动（Kimi K2.6 + MiniMax M2.7 双模型交叉验证）。

Built for the **AI³ Hackathon — Gonka Track**.

---

## English

### What it does

Paste a piece of text (news, a tweet, a claim) or a URL. TruthLens:

1. **Claim extraction** — Kimi (`moonshotai/Kimi-K2.6`) breaks the input into up to 5 independent, verifiable factual claims.
2. **Evidence retrieval** — for each claim, TruthLens queries DuckDuckGo's HTML search endpoint (no API key required) and extracts the top 3 result titles, snippets, and URLs.
3. **Dual-model verdict** — Kimi **and** MiniMax (`MiniMaxAI/MiniMax-M2.7`) independently score each claim (0–100) given the retrieved evidence, with a short verdict and reasoning. Running two different models on the same evidence is a simple cross-verification signal — if they disagree sharply, that's itself informative.
4. **Arbitration** — MiniMax synthesizes all per-claim scores into one overall **Truth Score (0–100)** plus a summary.

Every single Gonka API call's **Request ID** is captured, labeled with its pipeline step, and shown in:
- the fixed bottom-right **Gonka badge** (accumulates across the whole session, with a "copy all" button), and
- an in-page **reasoning timeline** (step, model, request ID, input/output summary for each call).

Results include: a color-coded Truth Score gauge, per-claim cards showing both models' scores/reasoning side by side, clickable evidence source links, and a **"Copy Audit JSON"** button that exports the entire verification report (claims, evidence, verdicts, request IDs) as a single JSON blob — a portable audit trail.

Image upload is accepted in the UI but OCR is **not implemented** — the app honestly tells the user to paste the text instead, rather than pretending to process the image. This keeps the MVP scope realistic for a one-day hackathon build.

### Features (hackathon core requirements)

- [x] Text or URL input (server-side fetch + minimal readability extraction for URLs)
- [x] Image upload with honest "OCR not available" fallback
- [x] Claim extraction (Kimi)
- [x] Evidence retrieval (DuckDuckGo HTML search, no key needed, graceful failure)
- [x] Dual-model verdict (Kimi + MiniMax independently)
- [x] Arbitration / overall Truth Score (MiniMax)
- [x] Every Gonka call's Request ID captured and surfaced (badge + timeline)
- [x] Truth Score gauge, per-claim cards, evidence links, reasoning timeline
- [x] Copy full audit trail as JSON
- [x] Stateless (no database)
- [x] Robust JSON parsing (strips markdown code fences from model output)
- [x] Clear error if `GONKA_API_KEY` missing

### Install & run

```bash
npm install
cp .env.example .env.local
# edit .env.local and set GONKA_API_KEY=<your key>  (never commit real keys)
npm run dev
```

Open http://localhost:3000.

```bash
npm run build   # production build check
npm run start   # run the production build
```

### Architecture

```
app/
  page.tsx                 client UI: input form, streaming progress, results
  api/verify/route.ts       the 4-step pipeline, streams NDJSON (one JSON object per line)
lib/
  gonka.ts                  shared Gonka OpenAI-compatible client (gonkaCall, MODELS)
  extract.ts                URL fetch + minimal "readability": strip tags, keep longest text blocks
  search.ts                 DuckDuckGo HTML search scraper (no API key)
  parseJson.ts               robust JSON extraction from model output (handles ```json fences)
  types.ts                  shared pipeline/report types + streaming event union
components/
  GonkaBadge.tsx             fixed bottom-right Request ID badge (hackathon requirement)
  TruthGauge.tsx             SVG semicircle gauge, color-coded by score
  ClaimCard.tsx               per-claim card: both models' verdicts + evidence list
  Timeline.tsx                reasoning timeline: step / model / request ID / in-out summary
```

The `/api/verify` route streams progress as newline-delimited JSON (NDJSON) — the simplest reliable
streaming approach that works with a plain `fetch()` + `ReadableStream` reader on the client, no
SSE library or WebSocket needed. Each line is one `StreamEvent` (`progress`, `log`, `claims`,
`claim_update`, `done`, or `error`), so the UI can render claim cards and the request-ID timeline
incrementally as the pipeline runs.

### Gonka integration

- Base URL: `https://api.gonkarouter.io/v1` (OpenAI-compatible `/chat/completions`)
- Models: `moonshotai/Kimi-K2.6` (claim extraction + one of the two judges), `MiniMaxAI/MiniMax-M2.7` (the other judge + final arbitration)
- Every response's `id` field is the **Request ID** — captured after every single call (claim extraction, both per-claim judges, arbitration) and surfaced to the user for auditability.
- Retries with backoff on 429/5xx; fails fast on other 4xx.
- If `GONKA_API_KEY` is not set, the API route returns a clear JSON error instead of a cryptic crash.

### Iteration plan (post-hackathon)

- **Browser extension** — right-click "Verify with TruthLens" on any selected text or page, popup shows the same pipeline results inline.
- **WeChat entry** — 微信小程序 / 公众号菜单入口，方便中文用户在朋友圈/群聊场景直接核查转发内容.
- **Multi-language** — full i18n (not just bilingual labels), auto-detect input language, localized evidence search queries.
- **Better OCR** — real image-to-text (e.g. a vision-capable Gonka model) instead of the honest fallback.
- **Persistent audit trail** — optional opt-in storage so verification reports can be shared via a permalink instead of only copy-paste JSON.
- **More search backends** — combine DuckDuckGo with additional sources for evidence diversity.

---

## 中文摘要

**TruthLens 真相透镜** 是一个去中心化事实核查 Web 应用，为 **AI³ 黑客松 Gonka 赛道**打造。

### 功能

粘贴一段文本（新闻、推文、任意陈述）或一个链接，TruthLens 会：

1. **主张拆解**：Kimi 模型从输入中提取最多 5 条独立的、可验证的事实性主张。
2. **证据检索**：对每条主张，调用 DuckDuckGo HTML 搜索（无需 API key），提取前 3 条结果的标题、摘要和链接。
3. **双模型裁决**：Kimi 与 MiniMax 两个独立模型分别基于检索到的证据，给出 0-100 分的真实性评分、结论和理由——两个模型独立打分本身就是一种简单的交叉验证信号。
4. **仲裁**：MiniMax 综合所有主张的评分，给出整体 **真相分数（0-100）** 与总结。

每一次 Gonka API 调用的 **Request ID** 都会被记录、标注所属步骤，并展示在：右下角固定的 Gonka 徽章（累计整个会话的所有请求，支持一键复制），以及页面内的**推理时间线**（每步显示模型、Request ID、输入输出摘要）。

结果页展示：颜色编码的真相分数仪表盘、每条主张的双模型对比卡片、可点击的证据来源链接，以及"复制审计包"按钮，可一键导出完整核查报告（主张、证据、裁决、所有 Request ID）为 JSON，形成可追溯的审计记录。

图片上传功能保留在界面上，但 OCR 尚未实现——应用会诚实地提示用户改为粘贴文字，而不是假装处理了图片。这是为一天内完成的黑客松 MVP 做的合理取舍。

### 安装运行

```bash
npm install
cp .env.example .env.local
# 编辑 .env.local，填入 GONKA_API_KEY=<你的key>（切勿提交真实 key）
npm run dev
```

访问 http://localhost:3000。

### 后续迭代计划

- **浏览器插件**：选中任意文字右键"用 TruthLens 核查"，弹窗内展示同一套核查结果。
- **微信入口**：微信小程序/公众号菜单入口，方便中文用户在朋友圈/群聊场景直接核查转发内容。
- **多语言支持**：完整 i18n（不止是双语标签），自动检测输入语言，本地化证据检索查询。
- **更好的 OCR**：接入具备视觉能力的模型做真正的图片文字识别，替代当前的诚实兜底提示。
- **可持久化审计记录**：可选的存储方案，让核查报告可通过链接分享，而不仅限于复制 JSON。
- **更多证据来源**：结合 DuckDuckGo 与其他搜索源，提升证据多样性。

---

*所有判断由 AI 模型生成，仅供参考，请自行核实重要信息。*
*All verdicts are AI-generated for reference only — please verify important information independently.*
