import { z } from "zod";

const ENDPOINT = "https://api.upstage.ai/v1/chat/completions";
const PRIMARY_MODEL = process.env.UPSTAGE_MODEL || "solar-pro4";
// solar-pro4는 json_schema 모드에서 가끔 공백만 반복하다 잘리는 출력을 낸다(2026-09-15 실측).
// 검증 실패 시 structured output이 안정적인 solar-pro2로 한 번 더 시도한다.
const FALLBACK_MODEL = "solar-pro2";

async function callOnce<T>(
  model: string,
  schema: z.ZodType<T>,
  system: string,
  prompt: string,
  temperature: number,
): Promise<{ object: T; model: string }> {
  const apiKey = process.env.UPSTAGE_API_KEY;
  if (!apiKey) throw new Error("UPSTAGE_API_KEY environment variable is required");

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: 4096,
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "analysis",
          strict: true,
          schema: z.toJSONSchema(schema, { target: "draft-7" }),
        },
      },
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!res.ok) {
    throw new Error(`Upstage ${model} HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const data = await res.json();
  const content: string = data?.choices?.[0]?.message?.content ?? "";
  const json = content.trim().replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error(`Upstage ${model} returned non-JSON (len ${content.length})`);
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`Upstage ${model} schema mismatch: ${result.error.message.slice(0, 300)}`);
  }
  return { object: result.data, model: data?.model ?? model };
}

export async function generateStructured<T>(args: {
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
  temperature?: number;
}): Promise<{ object: T; model: string }> {
  const { schema, system, prompt, temperature = 0.3 } = args;
  try {
    return await callOnce(PRIMARY_MODEL, schema, system, prompt, temperature);
  } catch (err) {
    if (PRIMARY_MODEL === FALLBACK_MODEL) throw err;
    console.warn(`[upstage] ${PRIMARY_MODEL} failed, retrying with ${FALLBACK_MODEL}:`, err);
    return callOnce(FALLBACK_MODEL, schema, system, prompt, temperature);
  }
}
