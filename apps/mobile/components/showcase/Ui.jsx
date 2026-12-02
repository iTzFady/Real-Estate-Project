import { ActivityIndicator, Text, View } from "react-native";
import MotionPressable from "@/components/MotionPressable";
import { colors } from "@/theme/tokens";
import s from "@/theme/marketplaceStyles";

export const offlineDemo = process.env.EXPO_PUBLIC_DEMO_MODE === "true";
export const showcaseMode = process.env.EXPO_PUBLIC_SHOWCASE_MODE === "true" && !offlineDemo;
export const failureMessage = (error) =>
  error.response?.status === 404
    ? "Guest access is unavailable right now. Please try again later."
    : error.response?.data?.message || "We could not connect. Check your connection and try again.";
export function SessionAction({
  children,
  onPress,
  busy = false,
  disabled = false,
  secondary = false,
  danger = false,
  label,
  expanded,
}) {
  return (
    <MotionPressable
      onPress={onPress}
      disabled={busy || disabled}
      accessibilityLabel={label || children}
      accessibilityState={{
        busy,
        disabled: busy || disabled,
        ...(expanded === undefined ? {} : { expanded }),
      }}
      style={[
        s.button,
        secondary && s.secondary,
        danger && s.danger,
        (busy || disabled) && s.disabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={secondary ? colors.brand : colors.surface} />
      ) : (
        <Text style={[s.buttonText, secondary && s.secondaryText]}>{children}</Text>
      )}
    </MotionPressable>
  );
}
export function SessionFeedback({ error }) {
  return error ? (
    <Text accessibilityRole="alert" style={s.error}>
      {error}
    </Text>
  ) : null;
}
export function SessionCard({ title, children }) {
  return (
    <View style={s.card}>
      {title ? (
        <Text accessibilityRole="header" style={s.heading}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}
export function roleDestination(role) {
  return /owner|agent|reviewer/i.test(role?.label || "") ? "/workspace" : "/marketplace";
}
