import { useToken } from "@/context/TokenContext";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

export default function Index() {
  const router = useRouter();
  const { token } = useToken();

  useEffect(() => {
    const check = async () => {
      if (token)
        router.replace(process.env.EXPO_PUBLIC_DEMO_MODE === "true" ? "/home" : "/marketplace");
      else
        router.replace(
          process.env.EXPO_PUBLIC_SHOWCASE_MODE === "true" &&
            process.env.EXPO_PUBLIC_DEMO_MODE !== "true"
            ? "/welcome"
            : "/login",
        );
    };

    check();
  }, [router, token]);

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <ActivityIndicator size="large" />
    </View>
  );
}
