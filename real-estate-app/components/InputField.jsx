import { fonts } from "@/theme/fonts";
import { StyleSheet, Text, TextInput, View } from "react-native";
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
  return (
    <View style={styles.container}>
      <Text style={[styles.InputFieldLabel, style]}>{label}</Text>
      <View style={styles.TextInputContainer}>
        {icon}
        <TextInput
          style={[styles.TextInput, style]}
          placeholder={placeholder}
          placeholderTextColor="gray"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          onChangeText={onChangeText}
          value={value}
          autoCapitalize="none"
        />
        {suffixIcon}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    width: "100%",
    paddingHorizontal: 20,
    paddingTop: 15,
    marginHorizontal: "auto",
    gap: 10,
  },
  InputFieldLabel: { fontSize: 24, fontFamily: fonts.medium },
  TextInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 55,
    paddingHorizontal: 18,
    backgroundColor: "#FFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#94A3B8",
  },
  TextInput: {
    flex: 1,
    fontSize: 18,
  },
});
