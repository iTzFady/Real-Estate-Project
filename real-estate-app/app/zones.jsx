import FloatingButton from "@/components/floatingButton";
import ZoneItem from "@/components/zoneItem";
import { useUser } from "@/context/UserContext";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import { centerContainer, shadow } from "@/theme/styles";
import { Entypo, Feather, MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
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
export default function Zones() {
  const [currentQuery, setCurrentQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(false);
  const { user } = useUser();

  const router = useRouter();
  const api = useApi();

  const fetchZones = useCallback(
    (loadingFunction) => {
      api
        .get("/api/zone/list")
        .then((res) => setZones(res.data))
        .catch((err) => console.error(err))
        .finally(() => loadingFunction(false));
    },
    [api]
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      fetchZones(setRefreshing);
    }, 1500);
  }, [fetchZones]);

  useEffect(() => {
    setLoading(true);
    fetchZones(setLoading);
  }, [fetchZones]);

  useFocusEffect(
    useCallback(() => {
      fetchZones(setLoading);
    }, [fetchZones])
  );
  const keyExtractor = useCallback((item) => item._id, []);
  const filteredZones = useMemo(() => {
    let result = zones;
    if (currentQuery?.trim() !== "") {
      const q = currentQuery?.toLowerCase();
      result = result.filter((zone) => zone?.name?.toLowerCase().includes(q));
    }
    return result;
  }, [zones, currentQuery]);
  const renderItem = useCallback(
    ({ item }) => {
      const pressHandler = () => {
        handlePress(item._id);
      };
      return (
        <ZoneItem
          key={item._id}
          id={item._id}
          name={item.name}
          description={item.description}
          onPressEvent={pressHandler}
        />
      );
    },
    [handlePress]
  );
  const handlePress = useCallback(
    (id) => {
      router.push({
        pathname: `/zones/${id}`,
      });
    },
    [router]
  );
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topStyle}>
        <Text style={styles.topText}>Zones</Text>
        <TouchableOpacity
          style={styles.leftButton}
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
          placeholder="Search for a zone...."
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
          data={filteredZones}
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
                No zones available
              </Text>
            </View>
          }
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListFooterComponent={<View style={{ height: 20 }} />}
        />
      )}
      {user.role === "admin" ? (
        <FloatingButton onPressEvent={() => router.push("/newZone")} />
      ) : null}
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
  leftButton: {
    position: "absolute",
    left: 5,
    marginLeft: 20,
  },
  rightButton: {
    position: "absolute",
    right: 5,
    marginRight: 20,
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
  listHeader: {
    marginHorizontal: "auto",
    fontFamily: fonts.bold,
    fontSize: 18,
    padding: 10,
  },
});
