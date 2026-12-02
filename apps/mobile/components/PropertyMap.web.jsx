import { Linking, Pressable, Text, View } from "react-native";

export default function PropertyMap({ latitude, longitude, style }) {
  const url = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`;
  return (
    <View
      style={[
        style,
        { justifyContent: "center", alignItems: "center", backgroundColor: "#E6F4FE" },
      ]}
    >
      <Text>
        {latitude.toFixed(5)}, {longitude.toFixed(5)}
      </Text>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="View property location on OpenStreetMap"
        onPress={() => Linking.openURL(url)}
        style={{ padding: 12 }}
      >
        <Text style={{ color: "#137FEC" }}>View on map</Text>
      </Pressable>
    </View>
  );
}
