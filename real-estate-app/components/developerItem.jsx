import { fonts } from "@/theme/fonts";
import { shadow } from "@/theme/styles";
import { Entypo } from "@expo/vector-icons/";
import { memo } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
const apiUrl = process.env.EXPO_PUBLIC_API_URL;
function DeveloperItem({ name, count, logo, onPressEvent }) {
  return (
    <View style={styles.container}>
      <View style={styles.developerInfo}>
        <Image
          style={styles.logo}
          source={{ uri: `${apiUrl}${logo}` }}
          resizeMode="cover"
        />
        <View>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.projectCount}>{`Project count: ${count}`}</Text>
        </View>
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
  developerInfo: {
    flexDirection: "row",
    gap: 15,
    alignItems: "center",
  },
  name: {
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  projectCount: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: "#6B7280",
  },
  logo: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
});
export default memo(DeveloperItem);
