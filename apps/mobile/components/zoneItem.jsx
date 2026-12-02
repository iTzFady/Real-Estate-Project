import { fonts } from "@/theme/fonts";
import { shadow } from "@/theme/styles";
import { Entypo } from "@expo/vector-icons/";
import { memo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
function ZoneItem({ name, description, onPressEvent }) {
  return (
    <View style={styles.container}>
      <View style={styles.infoContainer}>
        <Text style={styles.name}>{name}</Text>
        <Text numberOfLines={2} style={styles.description}>
          {description}
        </Text>
      </View>
      <TouchableOpacity style={styles.button} onPress={onPressEvent}>
        <Entypo name="chevron-right" size={24} color="black" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFF",
    borderRadius: 5,
    flexDirection: "row",
    padding: 15,
    alignItems: "center",
    justifyContent: "space-between",
    ...shadow,
  },
  infoContainer: {
    width: "90%",
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: "#6B7280",
  },
});
export default memo(ZoneItem);
