import { ActivityIndicator, Pressable, Text, View } from "react-native";

export default function FetchState({ error, onRetry }) {
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 16 }}>
      {error ? (
        <>
          <Text accessibilityRole="alert">{error}</Text>
          <Pressable accessibilityRole="button" onPress={onRetry} style={{ padding: 12 }}>
            <Text style={{ color: "#137FEC" }}>Retry</Text>
          </Pressable>
        </>
      ) : (
        <ActivityIndicator size="large" />
      )}
    </View>
  );
}
