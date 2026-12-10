const QWEN_BASE_URL = requireEnv("QWEN_BASE_URL");
const QWEN_API_KEY = requireEnv("QWEN_API_KEY");

export const MODELS = {
  vision: "qwen3-vl-plus",
  asr: "qwen3.8-omni-flash",
  text: "qwen3.8-flash",
} as const;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing — run `source scripts/keys.zsh` first`);
  return value;
}

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
  | { type: "input_audio"; input_audio: { data: string; format?: string } };

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string | ContentPart[] };

export async function chat(model: string, messages: ChatMessage[], extra: Record<string, unknown> = {}): Promise<string> {
  const response = await fetch(`${QWEN_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${QWEN_API_KEY}` },
    body: JSON.stringify({ model, messages, ...extra }),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Qwen ${model} HTTP ${response.status}: ${body.slice(0, 300)}`);
  const parsed = JSON.parse(body);
  return parsed.choices?.[0]?.message?.content ?? "";
}

export function toDataUrl(bytes: Uint8Array, mime: string): string {
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

export async function chatStream(model: string, messages: ChatMessage[], extra: Record<string, unknown> = {}): Promise<string> {
  const response = await fetch(`${QWEN_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${QWEN_API_KEY}` },
    body: JSON.stringify({ model, messages, stream: true, ...extra }),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Qwen ${model} HTTP ${response.status}: ${body.slice(0, 300)}`);
  let text = "";
  for (const line of body.split("\n")) {
    if (!line.startsWith("data: ") || line.includes("[DONE]")) continue;
    text += JSON.parse(line.slice(6)).choices?.[0]?.delta?.content ?? "";
  }
  return text;
}
