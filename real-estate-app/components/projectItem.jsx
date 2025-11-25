import { fonts } from "@/theme/fonts";
import { shadow } from "@/theme/styles";
import { FontAwesome } from "@expo/vector-icons";
import { memo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

const apiUrl = process.env.EXPO_PUBLIC_API_URL;

function ProjectItem({ name, developer, zone, image, onPressEvent }) {
  return (
    <Pressable style={styles.container} onPress={onPressEvent}>
      <Image
        style={styles.previewImage}
        source={{ uri: `${apiUrl}${image}` }}
        resizeMode="cover"
      />
      <View style={styles.infoContainer}>
        <Text numberOfLines={1} ellipsizeMode="tail" style={styles.name}>
          {name}
        </Text>
        <View style={styles.info}>
          <FontAwesome name="building" size={14} color="#757575" />
          <Text numberOfLines={1} ellipsizeMode="tail" style={styles.infoText}>
            {developer}
          </Text>
        </View>
        <View style={styles.info}>
          <FontAwesome name="map-marker" size={14} color="#757575" />
          <Text style={styles.infoText}>{zone}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFF",
    borderRadius: 5,
    overflow: "hidden",
    ...shadow,
  },
  infoContainer: {
    padding: 10,
  },
  previewImage: {
    width: "100%",
    height: 200,
    borderRadius: 5,
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: 18,
  },
  info: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  infoText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: "#757575",
  },
});
export default memo(ProjectItem);
