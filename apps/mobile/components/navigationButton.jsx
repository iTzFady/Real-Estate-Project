import { fonts } from "@/theme/fonts";
import { Entypo } from "@expo/vector-icons/";
import { Pressable, StyleSheet, Text, View } from "react-native";
export default function NavigationButton({ type, name, onPressEvent }) {
  return (
    <Pressable style={styles.container} onPress={onPressEvent} disabled={!name}>
      <View>
        <Text style={styles.typeText}>{type}</Text>
        <Text style={styles.nameText}>{name}</Text>
      </View>
      <Entypo name="chevron-thin-right" size={24} color="black" />
    </Pressable>
  );
}
const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 10,
    borderWidth: 1,
    borderColor: "#757575",
    borderRadius: 10,
  },
  typeText: {
    fontSize: 14,
    fontFamily: fonts.medium,
    color: "#757575",
  },
  nameText: {
    fontSize: 18,
    fontFamily: fonts.bold,
  },
});
