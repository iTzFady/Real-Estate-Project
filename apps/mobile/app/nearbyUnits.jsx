import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useApi } from "@/hooks/useApi";
import { colors } from "@/theme/tokens";
import { fonts } from "@/theme/fonts";
import UnitItem from "@/components/unitItem";
import MotionPressable from "@/components/MotionPressable";
import FetchState from "@/components/FetchState";
export default function NearbyUnits() {
  const api = useApi(),
    router = useRouter(),
    savedLocation = useRef(null);
  const [radius, setRadius] = useState(10),
    [attempt, setAttempt] = useState(0),
    [state, setState] = useState(null);
  const pending = state?.api !== api || state?.radius !== radius || state?.attempt !== attempt;
  useEffect(() => {
    const controller = new AbortController();
    async function fetchNearby() {
      try {
        if (process.env.EXPO_PUBLIC_DEMO_MODE === "true")
          throw new Error(
            "Nearby search requires a connection and location access. Browse properties from the catalog instead.",
          );
        if (!savedLocation.current) {
          const permission = await Location.requestForegroundPermissionsAsync();
          if (permission.status !== "granted")
            throw new Error("Allow location access to discover nearby properties, then try again.");
          const last = await Location.getLastKnownPositionAsync({
            maxAge: 60000,
            requiredAccuracy: 3000,
          });
          savedLocation.current =
            last ||
            (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        }
        const { latitude, longitude } = savedLocation.current.coords;
        const result = await api.get("/api/unit/search", {
          params: { userLat: latitude, userLng: longitude, radius, page: 1, limit: 20 },
          signal: controller.signal,
        });
        if (!controller.signal.aborted)
          setState({
            items: result.data.data,
            error: null,
            total: result.data.meta.total,
            api,
            radius,
            attempt,
          });
      } catch (error) {
        if (!controller.signal.aborted)
          setState({
            items: [],
            error:
              error.response?.data?.message || error.message || "Unable to find your location.",
            api,
            radius,
            attempt,
          });
      }
    }
    fetchNearby();
    return () => controller.abort();
  }, [api, radius, attempt]);
  const items = pending ? [] : state.items;
  return (
    <SafeAreaView style={s.safe}>
      <FlatList
        data={items}
        keyExtractor={(item) => item._id}
        contentContainerStyle={s.page}
        initialNumToRender={4}
        windowSize={5}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            <MotionPressable onPress={() => router.back()} style={s.back}>
              <Feather name="arrow-left" size={20} color={colors.ink} />
              <Text style={s.backText}>Back to explore</Text>
            </MotionPressable>
            <View style={s.icon}>
              <Feather name="navigation" size={25} color={colors.brand} />
            </View>
            <Text style={s.eyebrow}>NEAR YOU</Text>
            <Text accessibilityRole="header" style={s.title}>
              Great places.{"\n"}A little closer.
            </Text>
            <Text style={s.description}>
              Discover properties around your current location. Distances are measured in a straight
              line.
            </Text>
            <View style={s.radii}>
              {[10, 40, 100].map((value) => (
                <MotionPressable
                  key={value}
                  onPress={() => setRadius(value)}
                  style={[s.radius, radius === value && s.selected]}
                  accessibilityState={{ selected: radius === value }}
                >
                  <Text style={[s.radiusText, radius === value && s.selectedText]}>{value} km</Text>
                </MotionPressable>
              ))}
            </View>
            {!pending && !state.error ? (
              <Text style={s.resultText}>
                {state.total} properties nearby · showing up to 20 closest
              </Text>
            ) : null}
          </>
        }
        renderItem={({ item }) => (
          <View style={s.card}>
            <UnitItem
              name={item.title}
              image={item.image}
              price={item.price}
              currency={item.currency}
              developer={item.developer?.name}
              zone={item.zone?.name}
              onPressEvent={() => router.push(`/units/${item._id}`)}
            />
            <View style={s.distance}>
              <Feather name="map-pin" size={12} color={colors.brand} />
              <Text style={s.distanceText}>{item.distanceKm.toFixed(1)} km away</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={
          pending ? (
            <ActivityIndicator color={colors.brand} style={{ margin: 40 }} />
          ) : state.error ? (
            <FetchState error={state.error} onRetry={() => setAttempt((n) => n + 1)} />
          ) : (
            <Text style={s.empty}>No properties in this area yet. Try a wider radius.</Text>
          )
        }
      />
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  page: { width: "100%", maxWidth: 760, alignSelf: "center", padding: 24, paddingBottom: 60 },
  back: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, marginBottom: 28 },
  backText: { fontFamily: fonts.medium, fontSize: 12, color: colors.ink },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  eyebrow: {
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.8,
    color: colors.warm,
    marginBottom: 12,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 39,
    letterSpacing: -1.5,
    lineHeight: 47,
    color: colors.ink,
  },
  description: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 23,
    color: colors.muted,
    marginVertical: 20,
  },
  radii: { flexDirection: "row", gap: 10, marginBottom: 24 },
  radius: {
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selected: { backgroundColor: colors.brand, borderColor: colors.brand },
  radiusText: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  selectedText: { color: "white" },
  resultText: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginBottom: 20 },
  card: { marginBottom: 28 },
  distance: { flexDirection: "row", alignItems: "center", gap: 5, paddingTop: 8, paddingLeft: 16 },
  distanceText: { fontFamily: fonts.medium, fontSize: 11, color: colors.brand },
  empty: {
    fontFamily: fonts.regular,
    color: colors.muted,
    fontSize: 14,
    lineHeight: 23,
    textAlign: "center",
    padding: 30,
  },
});
