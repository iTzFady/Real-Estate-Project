export function mediaUrl(path) {
  if (!path || typeof path !== "string") return undefined;
  if (/^https:\/\//i.test(path)) {
    try {
      const url = new URL(path);
      return url.username || url.password ? undefined : url.href;
    } catch {
      return undefined;
    }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//")) return undefined;
  return `${(process.env.EXPO_PUBLIC_API_URL || "").replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
