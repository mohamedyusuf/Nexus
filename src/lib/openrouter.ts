export interface OpenRouterMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface OpenRouterChatOptions {
  model?: string;
  messages: OpenRouterMessage[];
  temperature?: number;
  maxTokens?: number;
  reasoning?: boolean;
}

export function isOpenRouterEnabled(): boolean {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  const enabled = process.env.OPENROUTER_ENABLED !== "false";
  return Boolean(key && enabled);
}

export function openRouterModel(): string {
  return process.env.OPENROUTER_MODEL?.trim() || "google/gemma-4-26b-a4b-it:free";
}

export async function openRouterChat(options: OpenRouterChatOptions): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set");

  const body: Record<string, unknown> = {
    model: options.model ?? openRouterModel(),
    messages: options.messages,
    temperature: options.temperature ?? 0.1,
    max_tokens: options.maxTokens ?? 1200,
  };

  const reasoning = options.reasoning ?? process.env.OPENROUTER_REASONING === "true";
  if (reasoning) body.reasoning = { enabled: true };

  const maxAttempts = 3;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);

    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
          "X-Title": "NEXUS TNA CV Extraction",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (response.status === 429 && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
        continue;
      }

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(`OpenRouter ${response.status}: ${detail.slice(0, 240)}`);
      }

      const data = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) throw new Error("OpenRouter returned empty content");
      return content;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt < maxAttempts && /429|abort|fetch failed/i.test(lastError.message)) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError ?? new Error("OpenRouter request failed");
}
