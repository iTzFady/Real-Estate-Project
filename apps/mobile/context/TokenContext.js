import * as storage from "@/utility/storage";
import { createSessionStore } from "@/utility/session.cjs";
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
const TokenContext = createContext();
export function TokenProvider({ children }) {
  const [store] = useState(() =>
    createSessionStore(storage, process.env.EXPO_PUBLIC_DEMO_MODE === "true"),
  );
  const { token, loading } = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  useEffect(() => {
    store.initialize().catch(console.error);
  }, [store]);
  return (
    <TokenContext.Provider
      value={{ token, loading, setToken: store.save, removeToken: store.clear }}
    >
      {children}
    </TokenContext.Provider>
  );
}
export const useToken = () => useContext(TokenContext);
