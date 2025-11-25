import FloatingButton from "@/components/floatingButton";
import ProjectItem from "@/components/projectItem";
import { useUser } from "@/context/UserContext";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import { useFocusEffect } from "@react-navigation/native";

import { centerContainer, shadow } from "@/theme/styles";
import { Entypo, Feather, MaterialIcons } from "@expo/vector-icons";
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

export default function Projects() {
  const [currentQuery, setCurrentQuery] = useState("");
  const [projects, setProjects] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const api = useApi();
  const router = useRouter();
  const { user } = useUser();

  const fetchProjects = useCallback(
    (loadingFunction) => {
      api
        .get("/api/project/list")
        .then((res) => setProjects(res.data))
        .catch((err) => console.error(err))
        .finally(() => loadingFunction(false));
    },
    [api]
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      fetchProjects(setRefreshing);
    }, 1500);
  }, [fetchProjects]);

  useEffect(() => {
    setLoading(true);
    fetchProjects(setLoading);
  }, [fetchProjects]);

  useFocusEffect(
    useCallback(() => {
      fetchProjects(setLoading);
    }, [fetchProjects])
  );

  const keyExtractor = useCallback((item) => item._id, []);
  const filteredProjects = useMemo(() => {
    let result = projects;
    if (currentQuery?.trim() !== "") {
      const q = currentQuery?.toLowerCase();
      result = result.filter((project) =>
        project?.name?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [projects, currentQuery]);
  const renderItem = useCallback(
    ({ item }) => {
      const pressHandler = () => {
        handlePress(item._id);
      };
      return (
        <ProjectItem
          key={item._id}
          id={item._id}
          name={item.name}
          image={item.image}
          developer={item.developer?.name}
          zone={item.zone?.name}
          onPressEvent={pressHandler}
        />
      );
    },
    [handlePress]
  );
  const handlePress = useCallback(
    (id) => {
      router.push({
        pathname: `/projects/${id}`,
      });
    },
    [router]
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topStyle}>
        <Text style={styles.topText}>Projects</Text>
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
          placeholder="Search by project name..."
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
          data={filteredProjects}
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
                No projects avaliable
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
        <FloatingButton onPressEvent={() => router.push("/newProject")} />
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
