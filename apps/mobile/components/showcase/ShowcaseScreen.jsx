import { useRef, useState } from "react";
import { ScrollView, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import Animated, { FadeInDown, ReduceMotion, useReducedMotion } from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useApi } from "@/hooks/useApi";
import { useToken } from "@/context/TokenContext";
import { useUser } from "@/context/UserContext";
import s from "@/theme/marketplaceStyles";
import h from "./styles";
import { SessionAction, SessionFeedback, failureMessage, offlineDemo } from "./Ui";

function SessionEntry({
  token,
  user,
  profileError,
  reloadProfile,
  resetFailed,
  busy,
  error,
  start,
  router,
}) {
  if (offlineDemo)
    return (
      <View style={h.action}>
        <Text style={h.promiseText}>Browse properties offline.</Text>
        <SessionAction onPress={() => router.replace("/home")}>Explore properties</SessionAction>
        <Text style={h.quiet}>Connect to access agency workspaces and inquiries.</Text>
      </View>
    );
  return (
    <View style={h.action}>
      {resetFailed ? (
        <Text accessibilityRole="alert" style={h.quiet}>
          Your previous workspace closed. A new one could not be opened; try again below.
        </Text>
      ) : null}
      <SessionFeedback error={error} />
      {token && !user ? (
        <>
          <Text style={h.quiet}>Checking your account…</Text>
          <SessionFeedback error={profileError} />
          {profileError ? (
            <SessionAction secondary onPress={reloadProfile}>
              Try again
            </SessionAction>
          ) : null}
        </>
      ) : token && user?.isShowcase ? (
        <SessionAction onPress={() => router.replace("/marketplace")}>
          Continue to properties
        </SessionAction>
      ) : (
        <SessionAction busy={busy} onPress={start}>
          {error ? "Try again" : "Explore properties"}
        </SessionAction>
      )}
      <Text style={h.quiet}>
        {token && user?.isShowcase
          ? "Open properties, or switch your workspace from the account controls."
          : "Start browsing properties and connect with an agency when you find the right place."}
      </Text>
    </View>
  );
}
const steps = [
  [
    "01",
    "Find a home",
    "Browse properties for sale and rent by country, with clear prices and property details.",
  ],
  [
    "02",
    "Manage properties",
    "Organize listings, add photos, and keep agency inquiries moving from one workspace.",
  ],
  [
    "03",
    "Connect with agencies",
    "Send an inquiry, arrange a viewing, and follow up on your next move.",
  ],
];
export default function ShowcaseScreen() {
  const api = useApi(),
    router = useRouter(),
    { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion(),
    wide = width >= 960;
  const { token, setToken } = useToken();
  const { user, error: profileError, reload: reloadProfile } = useUser();
  const { resetFailed } = useLocalSearchParams();
  const running = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const start = async () => {
    if (running.current || offlineDemo) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await api.post("/api/showcase/sessions");
      if (!result.data.token) throw new Error("Missing session token");
      await setToken(result.data.token);
      router.replace("/marketplace");
    } catch (failure) {
      setError(failureMessage(failure));
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={h.page}>
        <View style={h.navigation}>
          <Text style={h.wordmark}>Real Estate.</Text>
          <Text style={h.navCaption}>Real estate, connected.</Text>
        </View>
        <Animated.View
          entering={FadeInDown.duration(320).reduceMotion(ReduceMotion.System)}
          style={[h.hero, wide && h.wide]}
        >
          <View style={[h.copy, wide && h.columnWide]}>
            <Text style={h.eyebrow}>Properties for sale and rent</Text>
            <Text accessibilityRole="header" style={[h.title, wide && h.titleWide]}>
              Find a place for your next chapter.
            </Text>
            <Text style={h.description}>
              Explore properties for sale and rent, connect with agencies, and keep your next move
              in one place.
            </Text>
            <SessionEntry
              {...{
                token,
                user,
                profileError,
                reloadProfile,
                resetFailed,
                busy,
                error,
                start,
                router,
              }}
            />
          </View>
          <View style={[h.visual, wide && h.columnWide]}>
            <Image
              source={require("@/assets/images/preview-image.jpg")}
              style={[h.image, wide && h.imageWide]}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={reduceMotion ? 0 : 200}
              accessibilityLabel="Home with a terrace and pool"
            />
            <View style={h.imageCaption}>
              <Text style={h.captionTitle}>Space for what comes next.</Text>
              <Text style={h.quiet}>Explore homes and neighborhoods.</Text>
            </View>
          </View>
        </Animated.View>
        <View style={h.guide}>
          <Text accessibilityRole="header" style={h.guideTitle}>
            Your next move, all in one place.
          </Text>
          <View style={[h.steps, width >= 768 && h.stepsWide]}>
            {steps.map(([number, title, copy]) => (
              <View key={number} style={[h.step, width >= 768 && h.columnWide]}>
                <Text style={h.stepNumber}>{number}</Text>
                <Text style={h.stepTitle}>{title}</Text>
                <Text style={h.stepBody}>{copy}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
