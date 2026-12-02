import { memo } from "react";
import { ActivityIndicator, StyleSheet, Text } from "react-native";
import { Feather } from "@expo/vector-icons";
import MotionPressable from "./MotionPressable";
import { colors } from "@/theme/tokens";
import { fonts } from "@/theme/fonts";
function Button({ text, color = "white", fontSize = 14, onPressEvent, style, loading, disabled }) {
  return (
    <MotionPressable
      onPress={onPressEvent}
      disabled={loading || disabled}
      accessibilityState={{ disabled: !!(loading || disabled), busy: !!loading }}
      accessibilityLabel={text}
      style={[s.button, style, (loading || disabled) && s.disabled]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          <Text style={{ fontFamily: fonts.medium, color, fontSize }}>{text}</Text>
          <Feather name="arrow-right" size={17} color={color} />
        </>
      )}
    </MotionPressable>
  );
}
const s = StyleSheet.create({
  button: {
    minHeight: 54,
    borderRadius: 12,
    backgroundColor: colors.brand,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  disabled: { opacity: 0.65 },
});
export default memo(Button);
