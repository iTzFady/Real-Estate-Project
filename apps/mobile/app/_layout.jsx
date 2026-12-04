import { TokenProvider, useToken } from "@/context/TokenContext";
import { GuestUserProvider, UserProvider } from "@/context/UserContext";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { useFonts } from "expo-font";
import NetInfo from "@react-native-community/netinfo";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useReducedMotion } from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, View, Text, Pressable, useWindowDimensions } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import RecoveryScreen from "@/components/RecoveryScreen";
export { default as ErrorBoundary } from "@/components/AppErrorBoundary";
SplashScreen.preventAutoHideAsync();

function AppProviders() {
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const demo = process.env.EXPO_PUBLIC_DEMO_MODE === "true";
  const { loading, token, error: sessionError, retry: retrySession } = useToken();
  const [isOffline, setOfflineStatus] = useState(false);

  const [loaded, error] = useFonts({
    Inter_700Bold,
    Inter_400Regular,
    Inter_500Medium,
  });

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  useEffect(() => {
    if (demo) return;
    const unsub = NetInfo.addEventListener((state) => {
      const offline = state.isConnected === false || state.isInternetReachable === false;
      setOfflineStatus(offline);
    });

    return () => unsub();
  }, [demo]);

  if ((!loaded && !error) || loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="blue" />
      </View>
    );
  }

  if (sessionError) return (
    <RecoveryScreen code="Connection" title="We couldn’t check your session."
      message="Check your connection and try again to return to the app."
      action="Try again" onAction={retrySession} />
  );
  const ProfileProvider = token ? UserProvider : GuestUserProvider;
  return (
    <ProfileProvider key={token || "guest"}>
      <SafeAreaProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: reduceMotion ? "none" : "slide_from_right",
            animationDuration: 230,
            contentStyle: { backgroundColor: "#F6F7F8" },
          }}
        >
          <Stack.Protected guard={!!token}>
            <Stack.Screen name="home" />
            <Stack.Screen name="marketplace" />
            <Stack.Screen name="listings/[id]" />
            <Stack.Screen name="workspace" />
            <Stack.Screen name="manageListing" />

            <Stack.Screen name="units/[id]" />
            <Stack.Screen name="projects" />
            <Stack.Screen name="projects/[id]" />
            <Stack.Screen name="zones" />
            <Stack.Screen name="zones/[id]" />
            <Stack.Screen name="developers" />
            <Stack.Screen name="developers/[id]" />
            <Stack.Screen name="nearbyUnits" />
            <Stack.Screen name="newUnit" />
            <Stack.Screen name="newProject" />
            <Stack.Screen name="newDeveloper" />
            <Stack.Screen name="newZone" />
          </Stack.Protected>
          <Stack.Protected guard={!token}>
            <Stack.Screen name="login" />
            <Stack.Screen name="register" />
          </Stack.Protected>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="account" />
          <Stack.Screen name="index" />
        </Stack>
        {isOffline && !demo ? (
          <View
            style={{
              position: "absolute",
              bottom: 24,
              left: 20,
              right: 20,
              padding: 14,
              backgroundColor: "#172D46",
              borderRadius: 14,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Text style={{ color: "white", fontSize: 12, flex: 1 }}>
              You’re offline. Reconnect to refresh the catalog.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                NetInfo.refresh()
                  .then((state) =>
                    setOfflineStatus(
                      state.isConnected === false || state.isInternetReachable === false,
                    ),
                  )
                  .catch(console.error)
              }
            >
              <Text style={{ color: "white", fontWeight: "bold", padding: 8 }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        <Toast
          config={Object.fromEntries(
            ["success", "error", "info"].map((type) => [
              type,
              ({ text1, text2 }) => (
                <View
                  style={{
                    width: Math.min(width - 32, 400),
                    padding: 16,
                    backgroundColor: "white",
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: "#E4E9F0",
                    borderLeftWidth: 4,
                    borderLeftColor: type === "error" ? "#BA3F4B" : "#1565D8",
                  }}
                >
                  <Text style={{ fontWeight: "bold", color: "#172D46", fontSize: 14 }}>
                    {text1}
                  </Text>
                  {text2 ? (
                    <Text style={{ fontSize: 12, color: "#657489", marginTop: 5 }}>{text2}</Text>
                  ) : null}
                </View>
              ),
            ]),
          )}
        />
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </ProfileProvider>
  );
}

export default function RootLayout() {
  return (
    <TokenProvider>
      <AppProviders />
    </TokenProvider>
  );
}
