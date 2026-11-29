/**
 * Server-side Claude route. Runs as Vite dev/preview middleware and inside `npm start`.
 * The API key stays on the server; the browser only ever calls /api/ai/:feature.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { FEATURES, type FeatureName } from "./prompts.ts";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
let client: Anthropic | null = null;
const getClient = () => {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  client ??= new Anthropic();
  return client;
};

const cache = new Map<string, unknown>();
const MAX_CACHE = 500;

interface FeatureDef {
  system: string;
  schema: z.ZodType;
  input: z.ZodType;
  user: (i: never) => string;
}

export async function runFeature(name: string, body: unknown): Promise<{ status: number; json: unknown }> {
  const def = (FEATURES as Record<string, FeatureDef>)[name];
  if (!def) return { status: 404, json: { error: "unknown feature" } };
  const parsedInput = def.input.safeParse(body);
  if (!parsedInput.success) return { status: 400, json: { error: "bad input" } };
  const anthropic = getClient();
  if (!anthropic) return { status: 503, json: { error: "ANTHROPIC_API_KEY not set; client will use static fallback" } };

  const key = `${name}:${JSON.stringify(parsedInput.data)}`;
  if (cache.has(key) && name !== "storyLine" && name !== "twist") return { status: 200, json: cache.get(key) };

  try {
    const response = await anthropic.messages.parse(
      {
        model: MODEL,
        max_tokens: 2000,
        system: def.system,
        output_config: { effort: "low", format: zodOutputFormat(def.schema) },
        messages: [{ role: "user", content: (def.user as (i: unknown) => string)(parsedInput.data) }],
      },
      { timeout: 15_000, maxRetries: 1 },
    );
    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return { status: 502, json: { error: "no usable output" } };
    }
    if (cache.size > MAX_CACHE) cache.clear();
    cache.set(key, response.parsed_output);
    return { status: 200, json: response.parsed_output };
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return { status: 429, json: { error: "rate limited" } };
    if (error instanceof Anthropic.AuthenticationError) return { status: 503, json: { error: "invalid API key" } };
    if (error instanceof Anthropic.APIError) return { status: 502, json: { error: `upstream ${error.status}` } };
    return { status: 502, json: { error: "AI unavailable" } };
  }
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => {
      data += c;
      if (data.length > 50_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve(null);
      }
    });
  });
}

/** Connect-style middleware mounted at /api. */
export async function apiMiddleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const url = req.url ?? "";
  const send = (status: number, json: unknown) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(json));
  };
  if (url.startsWith("/health")) return send(200, { ai: !!process.env.ANTHROPIC_API_KEY, model: MODEL });
  const m = url.match(/^\/ai\/([a-zA-Z]+)/);
  if (!m || req.method !== "POST") return next();
  const body = await readBody(req);
  const { status, json } = await runFeature(m[1] as FeatureName, body);
  send(status, json);
}
