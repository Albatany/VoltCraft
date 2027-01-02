const LAST = 'voltcraft:renewed';
/**
 * A safety net. Vercel goes on serving the files of older versions, but a host that takes them away with a deploy leaves
 * a page that was open by then without its other parts. That page loads itself again, at the address the visitor asked
 * for. Once a minute at most, and only when the site answers that the file is gone.
 */
export async function renew(file: string) {
  const to = location.href;
  try {
    if ((await fetch(file, { method: 'HEAD', cache: 'no-store' })).status !== 404 || Date.now() - Number(sessionStorage.getItem(LAST)) < 60_000) return;
    sessionStorage.setItem(LAST, String(Date.now()));
    location.replace(to);
  } catch { /* no connection, or no way to remember that this was tried */ }
}
