import Constants from "expo-constants";
import { Linking, Platform, Pressable, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

export default function PropertyMap({ latitude, longitude, style }) {
  if (Platform.OS === "android" && !Constants.expoConfig?.extra?.androidMapsEnabled) {
    return (
      <View style={[style, { justifyContent: "center", alignItems: "center" }]}>
        <Text>
          {latitude.toFixed(5)}, {longitude.toFixed(5)}
        </Text>
        <Pressable
          accessibilityRole="link"
          onPress={() =>
            Linking.openURL(
              `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`,
            )
          }
          style={{ padding: 12 }}
        >
          <Text>View on map</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <MapView
      key={`${latitude},${longitude}`}
      style={style}
      initialRegion={{ latitude, longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
    >
      <Marker coordinate={{ latitude, longitude }} />
    </MapView>
  );
}
