import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { apiBaseURL, browserIdentity } from "./apiConfig";
const isWeb = Platform.OS === "web";
const removeLegacyWebCredential = () => AsyncStorage.removeItem("userToken").catch(() => {});
export const setToken = async (token) => {
  if (isWeb) await removeLegacyWebCredential();
  else await SecureStore.setItemAsync("userToken", token);
};
export const getToken = async () => {
  if (!isWeb) return SecureStore.getItemAsync("userToken");
  await removeLegacyWebCredential();
  let response;
  try {
    response = await fetch(`${apiBaseURL}/api/users/session`, {
      credentials: "include",
      headers: { "X-Client-Platform": "web" },
      signal: AbortSignal.timeout(15000),
    });
  } catch { throw new Error("Session check unavailable"); }
  if (!response.ok) throw new Error("Session check unavailable");
  const state = await response.json();
  if (state.authenticated === false) return null;
  if (state.authenticated !== true) throw new Error("Session check unavailable");
  return browserIdentity();
};
export const removeToken = async () => {
  if (isWeb) await removeLegacyWebCredential();
  else await SecureStore.deleteItemAsync("userToken");
};
