import { useResource } from "@/hooks/useResource";
import { createContext, useContext } from "react";
const UserContext = createContext(null);
export function UserProvider({ children }) {
  const { data: user, error, reload } = useResource("/api/users/profile");
  return <UserContext.Provider value={{ user, error, reload }}>{children}</UserContext.Provider>;
}
export function GuestUserProvider({ children }) {
  return <UserContext.Provider value={{ user: null }}>{children}</UserContext.Provider>;
}
export function useUser() {
  return useContext(UserContext);
}
