import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const ROOT = process.env.AUTORAG_ROOT ?? resolve(".");
export const AUTORAG_DIR = `${ROOT}/.autorag`;
const OUTPUT_FILE = process.env.AUTORAG_CONFIG_OUT ?? `${resolve(".autorag")}/config.json`;
const CORPUS_DIR = `${ROOT}/corpus`;
const QWEN_CHAT_MODEL = process.env.AUTORAG_QWEN_MODEL ?? "qwen3.8-flash";
const EMBEDDING_DIMENSION = 1024;

const baseUrl = process.env.QWEN_BASE_URL;
if (!baseUrl) throw new Error('QWEN_BASE_URL is missing — run "source scripts/keys.zsh" first');

const qwenModel = (id: string) => ({ provider: "qwen", id, api: "openai-completions", baseUrl, apiKeyEnv: "QWEN_API_KEY" });

const config = {
  searchPaths: [CORPUS_DIR],
  workspacePath: `${AUTORAG_DIR}/work`,
  memoryPath: `${AUTORAG_DIR}/memory.json`,
  languages: ["ko"],
  model: qwenModel(QWEN_CHAT_MODEL),
  minSync: {
    enabled: true,
    autoInstall: true,
    embedder: {
      id: "openai:text-embedding-v4",
      baseUrl: baseUrl.replace(/\/v1\/?$/, ""),
      apiKeyEnv: "QWEN_API_KEY",
      dimension: EMBEDDING_DIMENSION,
      batchSize: 10,
    },
  },
  jev: { backend: "sllm", sllm: { model: qwenModel(QWEN_CHAT_MODEL) } },
  queryDecomposition: { model: qwenModel(QWEN_CHAT_MODEL) },
  webSearch: { enabled: false, fetch: false },
  visualParse: false,
  audioParse: false,
  imageGeneration: false,
  permissionMode: "readonly",
};

await mkdir(resolve(OUTPUT_FILE, ".."), { recursive: true });
await Bun.write(OUTPUT_FILE, JSON.stringify(config, null, 2));
console.log(`wrote ${OUTPUT_FILE} (model ${QWEN_CHAT_MODEL}, corpus ${CORPUS_DIR})`);
