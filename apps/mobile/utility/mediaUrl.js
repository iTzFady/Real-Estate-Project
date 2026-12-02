export function mediaUrl(path) {
  if (!path) return undefined;
  return `${(process.env.EXPO_PUBLIC_API_URL || "").replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
