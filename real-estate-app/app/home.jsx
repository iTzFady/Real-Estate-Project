import FloatingButton from "@/components/floatingButton";
import SideDrawer from "@/components/SideDrawer";
import UnitItem from "@/components/unitItem";
import { useUser } from "@/context/UserContext";
import { useApi } from "@/hooks/useApi";
import { useFetchUserData } from "@/hooks/useFetchUserData";
import { fonts } from "@/theme/fonts";
import { centerContainer, shadow } from "@/theme/styles";
import {
  Entypo,
  Feather,
  MaterialCommunityIcons,
  MaterialIcons,
} from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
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
export default function Home() {
  const [currentQuery, setCurrentQuery] = useState("");
  const [showDrawer, setShowDrawer] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { user } = useUser();
  const api = useApi();
  const router = useRouter();
  const { units, loading, setUnits } = useFetchUserData();
  const fetchData = useCallback(() => {
    api
      .get("/api/unit/list")
      .then((res) => setUnits(res.data))
      .catch((err) => console.error(err))
      .finally(() => setRefreshing(false));
  }, [api, setUnits]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => fetchData(), 1500);
  }, [fetchData]);
  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );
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
  if (!user) {
    return <ActivityIndicator />;
  }
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topStyle}>
        <TouchableOpacity
          style={styles.rightButton}
          onPress={() => router.push("/nearbyUnits")}
        >
          <MaterialCommunityIcons
            name="google-nearby"
            size={24}
            color="black"
          />
        </TouchableOpacity>
        <Text style={styles.topText}>Units</Text>
        <TouchableOpacity
          style={styles.leftButton}
          onPress={() => setShowDrawer(true)}
        >
          <Entypo name="menu" size={24} color="black" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <Feather name="search" size={18} color="black" />
        <TextInput
          value={currentQuery}
          onChangeText={setCurrentQuery}
          placeholder="Search by unit name"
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
          contentContainerStyle={{ padding: 15 }}
          ItemSeparatorComponent={() => <View style={{ height: 15 }} />}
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
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={centerContainer}>
              <Text style={{ fontFamily: fonts.regular }}>
                No units avaliable
              </Text>
            </View>
          }
          ListFooterComponent={<View style={{ height: 20 }} />}
        />
      )}
      <SideDrawer show={showDrawer} setShow={setShowDrawer} />
      {user.role === "admin" ? (
        <FloatingButton onPressEvent={() => router.push("/newUnit")} />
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
});
