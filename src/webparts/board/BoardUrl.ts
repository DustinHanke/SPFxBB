// Only accept a page inside the current SharePoint web, with no URL credentials,
// query or fragment. The web part never uses this URL as a data endpoint.
export function boardPage(value: string, web: string): string | undefined {
  try {
    const base = new URL(web);
    const raw = value.trim();
    if (!raw || !/^(https:\/\/|\/(?!\/))/i.test(raw) || /\\|%2f|%5c|%25|%00/i.test(raw)) return;
    const url = new URL(raw, base);
    const root = decodeURIComponent(base.pathname).replace(/\/$/, "") + "/SitePages/";
    const path = decodeURIComponent(url.pathname);
    if (url.protocol !== "https:" || url.origin !== base.origin ||
      url.username || url.password || url.search || url.hash ||
      !path.toLowerCase().startsWith(root.toLowerCase()) ||
      !/^[^/]+\.aspx$/i.test(path.slice(root.length))) return;
    return url.href;
  } catch { return; }
}
