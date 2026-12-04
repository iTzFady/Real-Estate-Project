import { useToken } from "@/context/TokenContext";
import { create } from "axios";
import { demoAdapter } from "@/preview/demo.cjs";
import { useMemo } from "react";
import { apiBaseURL, browserSession, browserIdentity } from "@/utility/apiConfig";

export const useApi = () => {
  const { token, removeToken } = useToken();
  return useMemo(() => {
    const api = create({
      baseURL: apiBaseURL,
      withCredentials: browserSession,
      timeout: 15000,
      ...(process.env.EXPO_PUBLIC_DEMO_MODE === "true" ? { adapter: demoAdapter } : {}),
      headers: browserSession ? { "X-Client-Platform": "web" } : token ? { Authorization: `Bearer ${token}` } : {},
    });
    api.interceptors.response.use(
      (res) => {
        if (browserSession && res.data?.token) throw new Error("Browser session service is unavailable");
        if (browserSession && res.data?.session === true) res.data.token = browserIdentity();
        return res;
      },
      (err) => {
        if (err.response?.status === 401 && !err.config?.url?.endsWith("/login")) {
          removeToken(token).catch(console.error);
        }
        return Promise.reject(err);
      },
    );
    return api;
  }, [token, removeToken]);
};
