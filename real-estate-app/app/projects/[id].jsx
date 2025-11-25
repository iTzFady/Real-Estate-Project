import Separator from "@/components/Separator";
import { useUser } from "@/context/UserContext";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import { shadow } from "@/theme/styles";
import { formatPrice } from "@/utility/PriceFormatter";

import { Entypo, FontAwesome } from "@expo/vector-icons";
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

export default function ProjectDetails() {
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(false);
  const { id } = useLocalSearchParams();
  const { user } = useUser();
  const [operationLoading, setOperationLoading] = useState(false);

  const api = useApi();
  const router = useRouter();
  useEffect(() => {
    api
      .get(`/api/project/list/${id}`)
      .then((res) => setProject(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [id]);

  if (!project)
    return (
      <ActivityIndicator
        size="large"
        style={{ flex: 1, marginHorizontal: "auto", marginVertical: "auto" }}
      />
    );

  const renderItem = ({ item }) => {
    return (
      <View style={styles.unitContainer}>
        <Image
          style={styles.unitImage}
          source={{ uri: `${apiUrl}${item.image}` }}
          resizeMode="cover"
        />
        <Text style={styles.unitTitle}>{item.title}</Text>
        <Text style={styles.unitPrice}>{formatPrice(item.price)}</Text>
      </View>
    );
  };
  const handleDelete = (id) => {
    setOperationLoading(true);
    api
      .delete(`/api/project/delete/${id}`)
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
              onPress={() => handleDelete(project.id)}
            >
              <Entypo name="trash" size={24} color="red" />
            </TouchableOpacity>
          )
        ) : null}
        <Text style={styles.topText}>{project.name}</Text>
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
          source={{ uri: `${apiUrl}${project.image}` }}
          resizeMode="cover"
        />
        <Text style={styles.projectName}>{project.name}</Text>

        <View style={styles.data}>
          <FontAwesome name="map-marker" size={24} color="#1c2d4a" />
          <Text style={styles.dataText}>{project.zone?.name}</Text>
        </View>
        <View style={styles.data}>
          <FontAwesome name="building" size={24} color="#1c2d4a" />
          <Text style={styles.dataText}>{project.developer?.name}</Text>
        </View>
        <Separator />
        <Text style={styles.headText}>Description</Text>
        <Text style={styles.description}>{project.description}</Text>
        <Separator />
        {project.units.length > 0 ? (
          <>
            <Text style={styles.headText}>Available Units</Text>
            <FlatList
              horizontal={true}
              data={project.units}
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
  projectName: {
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
  unitContainer: {
    minWidth: 300,
    backgroundColor: "#fff",
    borderRadius: 10,
    ...shadow,
    padding: 10,
  },
  unitImage: {
    width: "100%",
    height: 200,
  },
  unitTitle: {
    fontSize: 24,
    fontFamily: fonts.bold,
  },
  unitPrice: {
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
