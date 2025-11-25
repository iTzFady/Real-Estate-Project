import UnitItem from "@/components/unitItem";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import { centerContainer, shadow } from "@/theme/styles";
import { Entypo, Feather, MaterialIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

const getLocation = async () => {
  let { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    alert("Permission denied");
    return;
  }

  let loc = await Location.getCurrentPositionAsync({});
  if (!loc) return;

  return {
    lat: loc.coords.latitude,
    lng: loc.coords.longitude,
  };
};

export default function NearbyUnits() {
  const [currentQuery, setCurrentQuery] = useState("");
  const [units, setUnits] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const api = useApi();
  const router = useRouter();

  const fetchNearbyUnits = useCallback(
    async (loadingFunction) => {
      const { lat, lng } = await getLocation();
      api
        .get(
          `/api/unit/search?userLat=${lat}&userLng=${lng}&radius=40&page=1&limit=20`
        )
        .then((res) => setUnits(res.data))
        .catch((err) => console.error(err))
        .finally(() => loadingFunction(false));
    },
    [api]
  );
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      fetchNearbyUnits(setRefreshing);
    }, 1500);
  }, [fetchNearbyUnits]);

  useEffect(() => {
    setLoading(true);
    fetchNearbyUnits(setLoading);
  }, [fetchNearbyUnits]);

  const keyExtractor = useCallback((item) => item._id, []);
  const filteredUnits = useMemo(() => {
    let result = units;
    if (currentQuery?.trim() !== "") {
      const q = currentQuery?.toLowerCase();
      result = result.filter((unit) => unit?.title?.toLowerCase().includes(q));
    }
    return result;
  }, [units, currentQuery]);
  const renderItem = useCallback(
    ({ item }) => {
      const pressHandler = () => {
        handlePress(item._id);
      };
      return (
        <UnitItem
          key={item._id}
          id={item._id}
          name={item.title}
          price={item.price}
          image={item.image}
          developer={item.developer?.name}
          zone={item.zone?.name}
          map={{
            lat: item.location.coordinates[1],
            lng: item.location.coordinates[0],
          }}
          onPressEvent={pressHandler}
        />
      );
    },
    [handlePress]
  );
  const handlePress = useCallback(
    (id) => {
      router.push({
        pathname: `/units/${id}`,
      });
    },
    [router]
  );
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topStyle}>
        <Text style={styles.topText}>Nearby Units</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Entypo name="chevron-left" size={24} color="black" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <Feather name="search" size={18} color="black" />
        <TextInput
          value={currentQuery}
          onChangeText={setCurrentQuery}
          placeholder="Search by unit name..."
          style={styles.input}
        />
        {currentQuery.trim() !== "" ? (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => setCurrentQuery("")}
          >
            <MaterialIcons name="clear" size={24} color="black" />
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <ActivityIndicator style={centerContainer} />
      ) : (
        <Animated.FlatList
          contentContainerStyle={{ padding: 15, gap: 15 }}
          data={filteredUnits}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          itemLayoutAnimation={LinearTransition}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          windowSize={5}
          removeClippedSubviews={true}
          maxToRenderPerBatch={8}
          scrollEnabled={true}
          updateCellsBatchingPeriod={50}
          ListEmptyComponent={
            <View style={centerContainer}>
              <Text style={{ fontFamily: fonts.regular }}>
                No units near you
              </Text>
            </View>
          }
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListFooterComponent={<View style={{ height: 20 }} />}
        />
      )}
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
  input: {
    borderRadius: 5,
    padding: 10,
    fontSize: 14,
    width: "100%",
    fontFamily: fonts.regular,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    width: "95%",
    backgroundColor: "#fff",
    borderRadius: 5,
    marginHorizontal: "auto",
    paddingHorizontal: 10,
    ...shadow,
  },
  clearButton: {
    position: "absolute",
    right: 15,
  },
});
