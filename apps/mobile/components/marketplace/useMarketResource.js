import { useCallback, useRef } from "react";
import { useFocusEffect } from "expo-router";
import { useResource } from "@/hooks/useResource";

export function queryPath(path, params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== "" && value !== undefined && value !== null)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  return `${path}${query ? `?${query}` : ""}`;
}
export function useMarketResource(path) {
  const resource = useResource(path);
  const focused = useRef(false);
  const { reload } = resource;
  useFocusEffect(
    useCallback(() => {
      if (focused.current) reload();
      focused.current = true;
    }, [reload]),
  );
  return resource;
}
