import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useApi } from "@/hooks/useApi";
import { useResource } from "@/hooks/useResource";
import { useToken } from "@/context/TokenContext";
import { useUser } from "@/context/UserContext";
import MotionPressable from "@/components/MotionPressable";
import s from "@/theme/marketplaceStyles";
import { SessionAction, SessionFeedback, failureMessage, offlineDemo, roleDestination } from "./Ui";

function SessionControls() {
  const api = useApi(),
    router = useRouter();
  const { token, setToken, removeToken } = useToken();
  const resource = useResource("/api/showcase/session");
  const running = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [confirm, setConfirm] = useState(null),
    [open, setOpen] = useState(false);
  const run = async (operation) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await operation();
    } catch (failure) {
      setError(failureMessage(failure));
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  const swap = (role) =>
    run(async () => {
      const result = await api.post("/api/showcase/role", { userId: role.id });
      if (!result.data.token) throw new Error("Missing session token");
      await setToken(result.data.token);
      router.replace(roleDestination(role));
    });
  const end = () =>
    run(async () => {
      await api.delete("/api/showcase/session");
      await removeToken(token);
      router.replace("/welcome");
    });
  const reset = () =>
    run(async () => {
      await api.delete("/api/showcase/session");
      // Clear protected navigation before the new token can refetch an old listing.
      await removeToken(token);
      try {
        const result = await api.post("/api/showcase/sessions");
        if (!result.data.token) throw new Error("Missing session token");
        await setToken(result.data.token);
        router.replace("/marketplace");
      } catch {
        await removeToken(token);
        router.replace("/welcome?resetFailed=1");
      }
    });
  const session = resource.data;
  useEffect(() => {
    const expires = Date.parse(session?.expiresAt);
    if (!Number.isFinite(expires)) return;
    const timer = setTimeout(
      () => {
        removeToken(token).catch(() => {});
        router.replace("/welcome");
      },
      Math.max(0, expires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [session?.expiresAt, token, removeToken, router]);
  const expiry = session?.expiresAt ? new Date(session.expiresAt) : null;
  const currentRole = session?.roles?.find((role) => role.id === session.currentRoleId);
  return (
    <View style={[s.card, { padding: 12, gap: 8 }]}>
      <View style={s.row}>
        <View style={{ flex: 1, minWidth: 120, gap: 4 }}>
          <Text style={s.label}>{currentRole?.label || "Account and workspace"}</Text>
          {expiry && Number.isFinite(expiry.getTime()) ? (
            <Text style={s.small}>Guest access ends at {expiry.toLocaleTimeString()}.</Text>
          ) : null}
        </View>
        <SessionAction
          secondary
          disabled={busy}
          expanded={open}
          onPress={() => setOpen((value) => !value)}
        >
          Switch workspace
        </SessionAction>
      </View>
      {open ? (
        <>
          {resource.loading ? <Text style={s.small}>Loading workspaces…</Text> : null}
          <SessionFeedback error={error || resource.error} />
          {resource.error ? (
            <SessionAction secondary disabled={busy} onPress={resource.reload}>
              Try again
            </SessionAction>
          ) : null}
          {session ? (
            <View style={s.field}>
              <Text style={s.label}>Choose a workspace role</Text>
              <View style={s.choices}>
                {session.roles?.map((role) => (
                  <MotionPressable
                    key={role.id}
                    accessibilityRole="radio"
                    accessibilityLabel={`Workspace role: ${role.label}`}
                    accessibilityState={{
                      checked: role.id === session.currentRoleId,
                      disabled: busy || role.id === session.currentRoleId,
                    }}
                    disabled={busy || role.id === session.currentRoleId}
                    onPress={() => swap(role)}
                    style={[
                      s.choice,
                      role.id === session.currentRoleId && s.selected,
                      busy && s.disabled,
                    ]}
                  >
                    <Text style={[s.label, role.id === session.currentRoleId && s.selectedText]}>
                      {role.label}
                    </Text>
                  </MotionPressable>
                ))}
              </View>
            </View>
          ) : null}
          {confirm ? (
            <View style={s.notice}>
              <Text style={s.body}>
                {confirm === "reset"
                  ? "Reset this guest workspace? Changes made with guest access will be removed and a fresh workspace will open."
                  : "Sign out of guest access? Changes in this guest workspace will be removed."}
              </Text>
              <View style={s.row}>
                <SessionAction secondary disabled={busy} onPress={() => setConfirm(null)}>
                  Keep working
                </SessionAction>
                <SessionAction danger busy={busy} onPress={confirm === "reset" ? reset : end}>
                  {confirm === "reset" ? "Confirm workspace reset" : "Confirm sign out"}
                </SessionAction>
              </View>
            </View>
          ) : (
            <View style={s.row}>
              <SessionAction secondary disabled={busy} onPress={() => setConfirm("reset")}>
                Reset workspace
              </SessionAction>
              <SessionAction secondary disabled={busy} onPress={() => setConfirm("end")}>
                Sign out
              </SessionAction>
            </View>
          )}
        </>
      ) : null}
    </View>
  );
}
export default function ShowcaseBar() {
  const { user } = useUser();
  return user?.isShowcase && !offlineDemo ? <SessionControls /> : null;
}
