/**
 * 稳健解析模型输出中的 JSON：模型经常把 JSON 包在 ```json ... ``` 代码块里，
 * 或前后夹带解释性文字。这里做尽力而为的提取 + 解析。
 */
export function parseModelJson<T = unknown>(raw: string): T {
  let s = raw.trim();

  // 去掉 markdown 代码围栏 ```json ... ``` 或 ``` ... ```
  const fenceMatch = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    s = fenceMatch[1].trim();
  }

  // 尝试直接解析
  try {
    return JSON.parse(s) as T;
  } catch {
    // 退而求其次：截取第一个 { 或 [ 到最后一个匹配的 } 或 ] 之间的内容
  }

  const firstObj = s.indexOf("{");
  const firstArr = s.indexOf("[");
  let start = -1;
  let closeCh = "}";
  if (firstObj === -1 && firstArr === -1) {
    throw new Error("模型输出中未找到 JSON Could not locate JSON in model output");
  }
  if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
    start = firstArr;
    closeCh = "]";
  } else {
    start = firstObj;
  }
  const end = s.lastIndexOf(closeCh);
  if (end === -1 || end <= start) {
    throw new Error("模型输出 JSON 不完整 Malformed JSON in model output");
  }
  const candidate = s.slice(start, end + 1);
  return JSON.parse(candidate) as T;
}
