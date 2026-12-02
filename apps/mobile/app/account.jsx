import { useMemo, useState, useSyncExternalStore } from "react";
import { Platform, Text, View } from "react-native";
import * as Linking from "expo-linking";
import { useApi } from "@/hooks/useApi";
import { useToken } from "@/context/TokenContext";
import {
  Action,
  Field,
  Feedback,
  Screen,
  demoMode,
  errorMessage,
} from "@/components/marketplace/Primitives";
import s from "@/theme/marketplaceStyles";

function subscribeUrl(listener) {
  if (Platform.OS !== "web" || typeof window === "undefined") return () => {};
  window.addEventListener("hashchange", listener);
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener("hashchange", listener);
    window.removeEventListener("popstate", listener);
  };
}
const currentUrl = () =>
  Platform.OS !== "web" || typeof window === "undefined" ? "" : window.location.href;
export default function AccountScreen() {
  const api = useApi(),
    { token, removeToken } = useToken();
  const nativeUrl = Linking.useURL();
  const browserUrl = useSyncExternalStore(subscribeUrl, currentUrl, () => "");
  const url = Platform.OS === "web" ? browserUrl : nativeUrl;
  const [usedToken, setUsedToken] = useState(null);
  const parsed = useMemo(() => {
    const hash = url?.split("#")[1];
    if (!hash) return null;
    const values = new URLSearchParams(hash);
    const action = values.get("action"),
      secret = values.get("token");
    return ["reset", "verify"].includes(action) && /^[a-f0-9]{64}$/.test(secret || "")
      ? { action, token: secret }
      : null;
  }, [url]);
  const link = parsed?.token === usedToken ? null : parsed;
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  async function submit(action) {
    if (busy || demoMode) return;
    setError("");
    setSuccess("");
    if (action === "reset" && (password.length < 8 || password !== confirm)) {
      setError("Use at least 8 characters and matching passwords.");
      return;
    }
    setBusy(true);
    try {
      const endpoint =
        action === "reset"
          ? "reset-password"
          : action === "verify"
            ? "verify-email"
            : action === "request"
              ? "request-verification"
              : "forgot-password";
      const body =
        action === "reset"
          ? { token: link.token, password }
          : action === "verify"
            ? { token: link.token }
            : action === "request"
              ? {}
              : { email: email.trim() };
      const response = await api.post(`/api/users/${endpoint}`, body);
      setSuccess(response.data.message);
      if (action === "reset") {
        setPassword("");
        setConfirm("");
        if (token) await removeToken(token);
      }
      if (["reset", "verify"].includes(action)) {
        setUsedToken(link.token);
        if (typeof window !== "undefined" && window.history)
          window.history.replaceState(null, "", window.location.pathname);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen title="Account security" subtitle="Recover access or confirm your email address.">
      <View style={s.card}>
        {link?.action === "reset" ? (
          <>
            <Text style={s.heading}>Choose a new password</Text>
            <Field
              label="New password"
              value={password}
              onChange={setPassword}
              secureTextEntry
              autoComplete="new-password"
            />
            <Field
              label="Confirm new password"
              value={confirm}
              onChange={setConfirm}
              secureTextEntry
              autoComplete="new-password"
            />
            <Action busy={busy} onPress={() => submit("reset")}>
              Update password
            </Action>
          </>
        ) : link?.action === "verify" ? (
          <>
            <Text style={s.heading}>Confirm your email address</Text>
            <Text style={s.body}>Confirm to finish verifying the address on your account.</Text>
            <Action busy={busy} onPress={() => submit("verify")}>
              Verify email
            </Action>
          </>
        ) : (
          <>
            <Text style={s.heading}>Forgot your password?</Text>
            <Field
              label="Account email address"
              value={email}
              onChange={setEmail}
              keyboardType="email-address"
              autoComplete="email"
            />
            <Action busy={busy} onPress={() => submit("forgot")}>
              Send a recovery link
            </Action>
            {token ? (
              <Action busy={busy} secondary onPress={() => submit("request")}>
                Send email verification
              </Action>
            ) : null}
          </>
        )}
        <Feedback error={error} success={success} />
      </View>
    </Screen>
  );
}
