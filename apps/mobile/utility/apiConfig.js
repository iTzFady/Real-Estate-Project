import { Platform } from "react-native";
export const browserSession = Platform.OS === "web" && process.env.EXPO_PUBLIC_DEMO_MODE !== "true";
export const apiBaseURL = browserSession && process.env.EXPO_PUBLIC_WEB_API_PROXY === "true"
  ? ""
  : (process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000").replace(/\/$/, "");
let identity = 0;
// An in-memory UI revision, never an authentication credential.
export const browserIdentity = () => `browser-session-${++identity}`;
