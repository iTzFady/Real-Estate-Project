import { NoInternetModal } from "@/components/NoInternetModal";
import { TokenProvider, useToken } from "@/context/TokenContext";
import { UserProvider } from "@/context/UserContext";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import NetInfo from "@react-native-community/netinfo";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
SplashScreen.preventAutoHideAsync();

function AppProviders() {
  const { loading } = useToken();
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
    const unsub = NetInfo.addEventListener((state) => {
      const offline = !(state.isConnected && state.isInternetReachable);
      setOfflineStatus(offline);
    });

    return () => unsub();
  }, []);

  if ((!loaded && !error) || loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="blue" />
      </View>
    );
  }

  return (
    <UserProvider>
      <SafeAreaProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "fade_from_bottom",
            contentStyle: { backgroundColor: "#F6F7F8" },
          }}
          initialRouteName="home"
        >
          <Stack.Screen name="home" />
          <Stack.Screen name="login" />
          <Stack.Screen name="register" />
          <Stack.Screen name="index" />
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
        </Stack>
        <NoInternetModal visible={isOffline} />
        <Toast />
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </UserProvider>
  );
}

export default function RootLayout() {
  return (
    <TokenProvider>
      <AppProviders />
    </TokenProvider>
  );
}
