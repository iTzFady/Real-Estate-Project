import { useToken } from "@/context/TokenContext";
import { create } from "axios";
import { demoAdapter } from "@/preview/demo.cjs";
import { useMemo } from "react";

export const useApi = () => {
  const { token, removeToken } = useToken();
  return useMemo(() => {
    const api = create({
      baseURL: process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000/",
      timeout: 15000,
      ...(process.env.EXPO_PUBLIC_DEMO_MODE === "true" ? { adapter: demoAdapter } : {}),
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    api.interceptors.response.use(
      (res) => res,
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
