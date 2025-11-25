import { fonts } from "@/theme/fonts";
import { shadow } from "@/theme/styles";
import { formatPrice } from "@/utility/PriceFormatter";
import { memo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

const apiUrl = process.env.EXPO_PUBLIC_API_URL;

function UnitItem({
  name,
  developer,
  zone,
  price,
  image,
  map: { lat, lng },
  onPressEvent,
}) {
  if (!lat || !lng) return null;
  return (
    <Pressable style={styles.container} onPress={onPressEvent}>
      <Image
        style={styles.previewImage}
        source={{ uri: `${apiUrl}${image}` }}
        resizeMode="cover"
      />
      <View style={styles.dataContainer}>
        <Text style={styles.rightSide}>{formatPrice(price)}</Text>
        <View style={styles.leftSide}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.info}>
            By {developer ?? "Unknown"} in {zone ?? "Unknown"}
          </Text>
        </View>
      </View>
      <View style={styles.mapContainer}>
        <MapView
          style={styles.map}
          initialRegion={{
            latitude: lat,
            longitude: lng,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          }}
        >
          <Marker coordinate={{ latitude: lat, longitude: lng }} />
        </MapView>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#FFF",
    borderRadius: 5,
    ...shadow,
  },
  dataContainer: {
    flexDirection: "row-reverse",
    padding: 10,
  },
  rightSide: {
    flex: 1,
    textAlign: "right",
    fontFamily: fonts.bold,
    fontSize: 18,
    color: "#137FEC",
  },
  leftSide: {
    flex: 1,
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
    fontFamily: fonts.regular,
    fontSize: 14,
    color: "#6B7280",
  },
  mapContainer: {
    height: 200,
    width: "100%",
    borderRadius: 10,
    overflow: "hidden",
    padding: 10,
  },
  map: {
    flex: 1,
  },
});
export default memo(UnitItem);
