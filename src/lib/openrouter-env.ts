/** Read OpenRouter API key at request/runtime (not build time). */
export function openRouterApiKey(): string {
  const raw = process.env.OPENROUTER_API_KEY ?? "";
  return raw.trim().replace(/^['"]|['"]$/g, "");
}

export function isOpenRouterConfigured(): boolean {
  if (process.env.OPENROUTER_ENABLED === "false" || process.env.PUTER_ENABLED === "false") {
    return false;
  }
  return openRouterApiKey().length > 0;
}
