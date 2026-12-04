import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, radii } from "@/theme/tokens";

// Keep recovery independent of account, API, font and animation providers.
export default function RecoveryScreen({ code, title, message, action, onAction }) {
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.copy}>
        <Text style={styles.wordmark}>Real Estate.</Text>
        <Text style={styles.code}>{code}</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.message}>{message}</Text>
        <Pressable accessibilityRole="button" onPress={onAction} style={styles.button}>
          <Text style={styles.buttonText}>{action}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: "center", padding: 24, paddingVertical: 64 },
  copy: { width: "100%", maxWidth: 560, alignSelf: "center", gap: 24 },
  wordmark: { color: colors.ink, fontSize: 20, fontWeight: "700" },
  code: { color: colors.brand, fontSize: 64, fontWeight: "700", letterSpacing: -3 },
  title: { color: colors.ink, fontSize: 32, fontWeight: "700", letterSpacing: -1 },
  message: { color: colors.muted, fontSize: 16, lineHeight: 26 },
  button: {
    backgroundColor: colors.brand,
    borderRadius: radii.small,
    minHeight: 48,
    padding: 16,
    alignItems: "center",
    alignSelf: "flex-start",
  },
  buttonText: { color: colors.surface, fontSize: 16, fontWeight: "600" },
});
