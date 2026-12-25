// Fetches a recipe page. Browsers block this (CORS), so it works in the installed app only.
export const canFetch = '__TAURI_INTERNALS__' in window;

export const isLink = (text: string) => /^https?:\/\/\S+$/.test(text.trim());

export async function fetchPage(url: string): Promise<string> {
  const { fetch } = await import('@tauri-apps/plugin-http');
  const res = await fetch(url.trim().replace(/^http:/, 'https:'), { headers: { Accept: 'text/html' }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`The site answered ${res.status}.`);
  return res.text();
}
