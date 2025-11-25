import { fonts } from "@/theme/fonts";
import { memo } from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";
function Button({
  text,
  color,
  fontSize,
  onPressEvent,
  style,
  loading,
  disabled,
}) {
  return (
    <Pressable
      style={style}
      disabled={loading || disabled}
      onPress={onPressEvent}
    >
      {loading ? (
        <ActivityIndicator
          style={{ marginVertical: "auto", paddingVertical: "auto" }}
          size="small"
          color="#000"
        />
      ) : (
        <Text
          style={{
            color: color,
            fontSize: fontSize,
            fontFamily: fonts.bold,
            marginVertical: "auto",
            paddingVertical: "auto",
            textAlign: "center",
          }}
        >
          {text}
        </Text>
      )}
    </Pressable>
  );
}
export default memo(Button);
