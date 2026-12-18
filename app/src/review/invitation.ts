// The invitation only belongs in the fragment. Keep it out of app routes,
// saved positions, API metadata, exported notes and the HTTP request URL.
export function splitInvitation(path: string) {
  const query = path.indexOf("?");
  if (query < 0) return { path, token: undefined };
  const params = path.slice(query + 1).split("&");
  const invite = params.find(part => part.startsWith("review="));
  if (!invite) return { path, token: undefined };
  const rest = params.filter(part => !part.startsWith("review=")).join("&");
  const token = invite.slice("review=".length);
  return {
    path: path.slice(0, query) + (rest ? "?" + rest : ""),
    token: /^[a-f0-9]{48}$/.test(token) ? token : undefined,
  };
}

export function reviewHash(path: string, token: string) {
  return "#" + path + (path.includes("?") ? "&" : "?") + "review=" + token;
}

// Migrate tabs that opened the previous build, which removed the fragment.
export function previousInvitation() {
  try {
    const token = sessionStorage.getItem("club89-review-session");
    if (token && /^[a-f0-9]{48}$/.test(token)) return token;
  } catch { /* A direct invitation works without session storage. */ }
}
