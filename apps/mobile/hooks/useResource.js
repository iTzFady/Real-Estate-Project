import { useCallback, useEffect, useState } from "react";
import { useApi } from "./useApi";
export function useResource(path) {
  const api = useApi();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(null);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get(path, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted)
          setState({ data: res.data, error: null, api, path, attempt });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({
            data: null,
            error:
              error.response?.data?.message ||
              "Unable to load data. Check your connection and retry.",
            api,
            path,
            attempt,
          });
      });
    return () => controller.abort();
  }, [api, path, attempt]);
  const loading = state?.api !== api || state?.path !== path || state?.attempt !== attempt;
  return {
    data: loading ? null : state.data,
    error: loading ? null : state.error,
    loading,
    reload,
  };
}
