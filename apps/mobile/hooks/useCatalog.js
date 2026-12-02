import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useApi } from "./useApi";
const pageSize = 20;
export function useCatalog(kind, query, filters = {}) {
  const filterKey = JSON.stringify(filters);
  const api = useApi();
  const [state, setState] = useState({ items: [], loading: true, more: true, error: null });
  const page = useRef(0),
    busy = useRef(false),
    active = useRef(null),
    generation = useRef(0);
  const load = useCallback(
    async (reset = false) => {
      if (busy.current && !reset) return;
      if (reset) {
        active.current?.abort();
        generation.current++;
        page.current = 0;
      }
      const version = generation.current;
      const controller = new AbortController();
      active.current = controller;
      busy.current = true;
      setState((s) => ({
        ...s,
        loading: true,
        error: null,
        ...(reset ? { items: [], more: true } : {}),
      }));
      try {
        const res = await api.get(`/api/${kind}/list`, {
          params: {
            ...JSON.parse(filterKey),
            summary: 1,
            page: page.current + 1,
            limit: pageSize,
            ...(query ? { q: query } : {}),
          },
          signal: controller.signal,
        });
        if (version !== generation.current || controller.signal.aborted) return;
        page.current++;
        setState((s) => ({
          ...s,
          items: reset
            ? res.data
            : [
                ...s.items,
                ...res.data.filter((item) => !s.items.some((old) => old._id === item._id)),
              ],
          more: res.data.length === pageSize,
          error: null,
        }));
      } catch (error) {
        if (!controller.signal.aborted)
          setState((s) => ({
            ...s,
            error:
              error.response?.data?.message || "We could not load the catalog. Please try again.",
          }));
      } finally {
        if (version === generation.current && !controller.signal.aborted) {
          busy.current = false;
          setState((s) => ({ ...s, loading: false }));
        }
      }
    },
    [api, kind, query, filterKey],
  );
  useFocusEffect(
    useCallback(() => {
      load(true);
      return () => {
        active.current?.abort();
        busy.current = false;
      };
    }, [load]),
  );
  const refresh = useCallback(() => load(true), [load]);
  const loadMore = useCallback(() => {
    if (state.more) load(false);
  }, [load, state.more]);
  return { ...state, refresh, loadMore };
}
