/**
 * Push notification to the admin's phone through ntfy (https://ntfy.sh).
 * Set NTFY_TOPIC in the environment to a long, hard-to-guess topic name and subscribe to it in the
 * ntfy app. NTFY_SERVER can point at a self-hosted server. Without NTFY_TOPIC nothing is sent.
 */
export async function notifyAdmin(title: string, message: string, clickUrl?: string) {
  const topic = process.env.NTFY_TOPIC;
  if (!topic) return;
  const server = (process.env.NTFY_SERVER || 'https://ntfy.sh').replace(/\/$/, '');
  try {
    const headers: Record<string, string> = { Title: title, Tags: 'scroll', Priority: 'high' };
    if (clickUrl) headers.Click = clickUrl;
    await fetch(`${server}/${encodeURIComponent(topic)}`, {
      method: 'POST',
      body: message,
      headers,
      signal: AbortSignal.timeout(4000),
    });
  } catch (error) {
    // A missed alert must never block registration; the request still shows in the admin panel.
    console.error('ntfy notification failed', error);
  }
}

export function siteUrl(path = '') {
  const base =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '') ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');
  return base ? `${base.replace(/\/$/, '')}${path}` : undefined;
}
