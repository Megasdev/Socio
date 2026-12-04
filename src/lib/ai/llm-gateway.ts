import { cfg } from "@/lib/config";
import { z } from "zod";

export interface LLMCallOptions<T> {
  agente: string;
  systemPrompt: string;
  userPrompt: string;
  schema?: z.ZodType<T>;
  fallback: () => T | Promise<T>;
  temperatura?: number;
}

export interface LLMCallResult<T> {
  dados: T;
  provedor: "openai" | "gemini" | "openrouter" | "motor_especialista_local";
  custoEstimadoBrl: number;
}

/**
 * Roteador Multi-Modelo para os Agentes do Sócio Comercial.
 * Usa provedor de LLM em nuvem quando chaves de API estão configuradas no ambiente
 * (OPENAI_API_KEY, OPENROUTER_API_KEY ou GEMINI_API_KEY) com validação Zod estrita,
 * e opera com fallback determinístico de alta precisão em PT-BR quando offline/local.
 */
export async function executarAgenteLLM<T>(
  opts: LLMCallOptions<T>
): Promise<LLMCallResult<T>> {
  const openaiKey = cfg("OPENAI_API_KEY");
  const openrouterKey = cfg("OPENROUTER_API_KEY");
  const geminiKey = cfg("GEMINI_API_KEY");

  try {
    if (openaiKey || openrouterKey) {
      const endpoint = openrouterKey
        ? "https://openrouter.ai/api/v1/chat/completions"
        : "https://api.openai.com/v1/chat/completions";
      const apiKey = openrouterKey || openaiKey!;
      const model =
        cfg("SOCIO_LLM_MODEL") ||
        (openrouterKey ? "openai/gpt-4o-mini" : "gpt-4o-mini");

      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: opts.temperatura ?? 0.3,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: opts.systemPrompt },
            { role: "user", content: opts.userPrompt },
          ],
        }),
      });

      if (resp.ok) {
        const json = (await resp.json()) as {
          choices?: { message?: { content?: string } }[];
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        const rawText = json.choices?.[0]?.message?.content;
        if (rawText) {
          const parsed = JSON.parse(rawText);
          const validado = opts.schema ? opts.schema.parse(parsed) : (parsed as T);
          const tokens =
            (json.usage?.prompt_tokens ?? 450) + (json.usage?.completion_tokens ?? 350);
          return {
            dados: validado,
            provedor: openrouterKey ? "openrouter" : "openai",
            custoEstimadoBrl: Number(((tokens / 1000) * 0.015).toFixed(4)),
          };
        }
      }
    } else if (geminiKey) {
      const model = cfg("SOCIO_GEMINI_MODEL") || "gemini-2.5-flash";
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: opts.systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: opts.userPrompt }] }],
            generationConfig: {
              temperature: opts.temperatura ?? 0.3,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (resp.ok) {
        const json = (await resp.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText);
          const validado = opts.schema ? opts.schema.parse(parsed) : (parsed as T);
          return {
            dados: validado,
            provedor: "gemini",
            custoEstimadoBrl: 0.012,
          };
        }
      }
    }
  } catch {
    // Em caso de falha de rede ou validação de schema, cai com segurança para o motor determinístico.
  }

  const dados = await opts.fallback();
  return {
    dados,
    provedor: "motor_especialista_local",
    custoEstimadoBrl: 0.0,
  };
}
