import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { colors } from "@/theme/tokens";
import { fonts } from "@/theme/fonts";
export default function InputField({
  label,
  icon,
  suffixIcon,
  secureTextEntry,
  placeholder,
  value,
  onChangeText,
  keyboardType,
  style,
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={s.container}>
      <Text style={[s.label, style]}>{label}</Text>
      <View style={[s.inputWrap, focused && s.focused]}>
        {icon}
        <TextInput
          accessibilityLabel={label}
          style={[s.input, style]}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          onChangeText={onChangeText}
          value={value}
          autoCapitalize="none"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {suffixIcon}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  container: { width: "100%", paddingTop: 18, gap: 9 },
  label: { fontSize: 12, fontFamily: fonts.medium, color: colors.ink },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 54,
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  focused: { borderColor: colors.brand, backgroundColor: colors.brandSoft },
  input: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    fontSize: 14,
    fontFamily: fonts.regular,
    color: colors.ink,
  },
});
