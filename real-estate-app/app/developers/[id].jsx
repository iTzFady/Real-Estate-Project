import Separator from "@/components/Separator";
import { useUser } from "@/context/UserContext";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import { shadow } from "@/theme/styles";

import { Entypo } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const apiUrl = process.env.EXPO_PUBLIC_API_URL;

export default function DeveloperDetails() {
  const [developer, setDeveloper] = useState(null);
  const [loading, setLoading] = useState(false);
  const [operationLoading, setOperationLoading] = useState(false);
  const { id } = useLocalSearchParams();
  const api = useApi();
  const router = useRouter();
  const { user } = useUser();

  useEffect(() => {
    api
      .get(`/api/developer/list/${id}`)
      .then((res) => setDeveloper(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [id]);

  if (!developer)
    return (
      <ActivityIndicator
        size="large"
        style={{ flex: 1, marginHorizontal: "auto", marginVertical: "auto" }}
      />
    );

  const renderItem = ({ item }) => {
    return (
      <View style={styles.ProjectContainer}>
        <Image
          style={styles.ProjectImage}
          source={{ uri: `${apiUrl}${item.image}` }}
          resizeMode="cover"
        />
        <Text style={styles.ProjectTitle}>{item.name}</Text>
        <Text style={styles.ProjectDescription}>{item.description}</Text>
      </View>
    );
  };
  const handleDelete = (id) => {
    setOperationLoading(true);
    api
      .delete(`/api/developer/delete/${id}`)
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
              onPress={() => handleDelete(developer.id)}
            >
              <Entypo name="trash" size={24} color="red" />
            </TouchableOpacity>
          )
        ) : null}
        <Text style={styles.topText}>{developer.name}</Text>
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
          source={{ uri: `${apiUrl}${developer.logo}` }}
          resizeMode="cover"
        />
        <Text style={styles.developerName}>{developer.name}</Text>

        <Separator />
        <Text style={styles.headText}>Description</Text>
        <Text style={styles.description}>{developer.description}</Text>
        <Separator />
        {developer.projects.length > 0 ? (
          <>
            <Text style={styles.headText}>Available Projects</Text>
            <FlatList
              horizontal={true}
              data={developer.projects}
              renderItem={renderItem}
              initialNumToRender={8}
              windowSize={5}
              removeClippedSubviews={true}
              showsHorizontalScrollIndicator={false}
              maxToRenderPerBatch={8}
              updateCellsBatchingPeriod={50}
              contentContainerStyle={{ padding: 10, gap: 10 }}
            />
          </>
        ) : null}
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
  developerName: {
    fontSize: 26,
    fontFamily: fonts.bold,
  },
  dataText: {
    fontSize: 16,
    fontFamily: fonts.regular,
    marginVertical: 10,
    color: "#1c2d4a",
  },
  data: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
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
  dataContainer: {
    paddingHorizontal: 10,
  },
  ProjectContainer: {
    minWidth: 300,
    backgroundColor: "#fff",
    borderRadius: 10,
    ...shadow,
    padding: 10,
  },
  ProjectImage: {
    width: "100%",
    height: 200,
  },
  ProjectTitle: {
    fontSize: 24,
    fontFamily: fonts.bold,
  },
  ProjectDescription: {
    fontSize: 18,
    fontFamily: fonts.regular,
    color: "#1e2f4c",
  },
  removeButton: {
    position: "absolute",
    right: 5,
    marginRight: 20,
  },
});
