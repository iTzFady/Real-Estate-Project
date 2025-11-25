import Separator from "@/components/Separator";
import { useUser } from "@/context/UserContext";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";

import { Entypo, FontAwesome, FontAwesome5 } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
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

export default function ZoneDetails() {
  const [zone, setZone] = useState(null);
  const [loading, setLoading] = useState(false);
  const { user } = useUser();
  const [operationLoading, setOperationLoading] = useState(false);

  const { id } = useLocalSearchParams();
  const api = useApi();
  const router = useRouter();
  useEffect(() => {
    api
      .get(`/api/zone/list/${id}`)
      .then((res) => setZone(res.data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [id]);
  if (!zone)
    return (
      <ActivityIndicator
        size="large"
        style={{ flex: 1, marginHorizontal: "auto", marginVertical: "auto" }}
      />
    );
  const handleDelete = (id) => {
    setOperationLoading(true);
    api
      .delete(`/api/zone/delete/${id}`)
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
              onPress={() => handleDelete(zone.id)}
            >
              <Entypo name="trash" size={24} color="red" />
            </TouchableOpacity>
          )
        ) : null}
        <Text style={styles.topText}>{zone.name}</Text>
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
          source={{ uri: `${apiUrl}${zone.image}` }}
          resizeMode="cover"
        />
        <Text style={styles.projectName}>{zone.name}</Text>

        <View style={styles.data}>
          <FontAwesome name="map-marker" size={24} color="#1c2d4a" />
          <Text style={styles.dataText}>{zone.region}</Text>
        </View>
        <View style={styles.data}>
          <FontAwesome5 name="map-marked" size={24} color="#1c2d4a" />
          <Text style={styles.dataText}>{zone.city}</Text>
        </View>
        <Separator />
        <Text style={styles.headText}>Description</Text>
        <Text style={styles.description}>{zone.description}</Text>
        <Separator />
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
  removeButton: {
    position: "absolute",
    right: 5,
    marginRight: 20,
  },
});
