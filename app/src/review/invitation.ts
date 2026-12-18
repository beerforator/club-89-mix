// The fragment stays out of HTTP requests, referrers and Render request logs.
// Keep access scoped to the review tab. Opening the normal URL in a new tab
// should leave the public prototype untouched.
export function invitation() {
  if (!import.meta.env.DEV && location.hostname !== "club-89-mix.onrender.com") return;
  const [path, search] = location.hash.split("?");
  const params = new URLSearchParams(search);
  const token = params.get("review");
  const key = "club89-review-session";
  if (token) {
    params.delete("review");
    history.replaceState(history.state, "", path + (params.size ? "?" + params : ""));
    if (!/^[0-9a-f]{48}$/.test(token)) return;
    try { sessionStorage.setItem(key, token); } catch { /* In-memory invite only */ }
    return token;
  }
  try { return sessionStorage.getItem(key); } catch { return null; }
}
