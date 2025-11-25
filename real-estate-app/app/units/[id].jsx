import NavigationButton from "@/components/navigationButton";
import Separator from "@/components/Separator";
import { useUser } from "@/context/UserContext";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import { formatPrice } from "@/utility/PriceFormatter";
import MapView, { Marker } from "react-native-maps";

import { Entypo } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const apiUrl = process.env.EXPO_PUBLIC_API_URL;

export default function UnitsDetails() {
  const [unit, setUnit] = useState(null);
  const [loading, setLoading] = useState(false);
  const { user } = useUser();
  const [operationLoading, setOperationLoading] = useState(false);

  const { id } = useLocalSearchParams();
  const api = useApi();
  const router = useRouter();
  useEffect(() => {
    setLoading(true);
    api
      .get(`/api/unit/list/${id}`)
      .then((res) => setUnit(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDeveloperPress = useCallback(() => {
    if (!unit) return;

    router.push({
      pathname: `/developers/${unit.developer.id}`,
    });
  }, [router, unit]);
  const handleZonePress = useCallback(() => {
    if (!unit) return;

    router.push({
      pathname: `/zones/${unit.zone.id}`,
    });
  }, [router, unit]);
  if (!unit)
    return (
      <ActivityIndicator
        size="large"
        style={{ flex: 1, marginHorizontal: "auto", marginVertical: "auto" }}
      />
    );
  const handleDelete = (id) => {
    setOperationLoading(true);
    api
      .delete(`/api/unit/delete/${id}`)
      .catch((err) => console.error(err))
      .finally(() => {
        setOperationLoading(false);
        router.back();
      });
  };
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topStyle}>
        {user.role === "admin" ? (
          operationLoading ? (
            <ActivityIndicator size="small" />
          ) : (
            <TouchableOpacity
              style={styles.removeButton}
              onPress={() => handleDelete(unit._id)}
            >
              <Entypo name="trash" size={24} color="red" />
            </TouchableOpacity>
          )
        ) : null}
        <Text style={styles.topText}>{unit.title}</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Entypo name="chevron-left" size={24} color="black" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.dataContainer}>
        <Image
          style={styles.image}
          source={{ uri: `${apiUrl}${unit.image}` }}
          resizeMode="contain"
        />
        <Text style={styles.priceText}>{formatPrice(unit.price)}</Text>
        <Separator />
        <Text style={styles.headText}>Description</Text>
        <Text style={styles.description}>{unit.description}</Text>
        <Separator />
        <Text style={styles.headText}>Developer & Zone</Text>
        <View style={styles.buttonContainer}>
          <NavigationButton
            type="Developer"
            name={unit.developer?.name}
            onPressEvent={unit ? handleDeveloperPress : undefined}
          />
          <NavigationButton
            type="Zone"
            name={unit.zone?.name}
            onPressEvent={unit ? handleZonePress : undefined}
          />
        </View>
        <Separator />
        <Text style={styles.headText}>Location</Text>
        <View style={styles.mapContainer}>
          <MapView
            style={styles.map}
            initialRegion={{
              latitude: unit.location.coordinates[1],
              longitude: unit.location.coordinates[0],
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }}
          >
            <Marker
              coordinate={{
                latitude: unit.location.coordinates[1],
                longitude: unit.location.coordinates[0],
              }}
            />
          </MapView>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topStyle: {
    flexDirection: "row",
    alignItems: "center",
    height: 80,
  },
  topText: {
    marginHorizontal: "auto",
    fontFamily: fonts.bold,
  },
  backButton: {
    position: "absolute",
    left: 5,
    marginLeft: 20,
  },
  image: {
    width: "100%",
    minHeight: 250,
    borderRadius: 10,
  },
  priceText: {
    fontSize: 26,
    fontFamily: fonts.bold,
    marginVertical: 10,
  },
  headText: {
    fontSize: 20,
    fontFamily: fonts.bold,
  },
  description: {
    fontSize: 16,
    fontFamily: fonts.regular,
    color: "#757575",
    marginVertical: 10,
  },
  buttonContainer: {
    padding: 5,
    gap: 15,
    marginVertical: 10,
  },
  dataContainer: {
    paddingHorizontal: 10,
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
  removeButton: {
    position: "absolute",
    right: 5,
    marginRight: 20,
  },
});
