import Toast from "react-native-toast-message";
import s from "@/theme/catalogStyles";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useUser } from "@/context/UserContext";
import { useToken } from "@/context/TokenContext";
import { useApi } from "@/hooks/useApi";
import { useCatalog } from "@/hooks/useCatalog";
import { colors } from "@/theme/tokens";
import UnitItem from "./unitItem";
import CatalogCard from "./CatalogCard";
import MotionPressable from "./MotionPressable";

const sections = [
  { kind: "unit", name: "Properties", route: "/home" },
  { kind: "project", name: "Projects", route: "/projects" },
  { kind: "developer", name: "Developers", route: "/developers" },
  { kind: "zone", name: "Neighborhoods", route: "/zones" },
];
const copy = {
  unit: [
    "Find a place that",
    "feels like you.",
    "Explore spaces, discover neighborhoods, and find your next chapter.",
  ],
  project: [
    "Great places start",
    "with a vision.",
    "Explore developments and the people shaping your next neighborhood.",
  ],
  developer: [
    "Meet the names",
    "behind the places.",
    "Discover developers and explore the projects they are building.",
  ],
  zone: [
    "Your next chapter,",
    "a little closer.",
    "Get to know the neighborhoods where your next home could be.",
  ],
};
const icons = { unit: "home", project: "layers", developer: "briefcase", zone: "map-pin" };
export default function CatalogScreen({ kind = "unit" }) {
  const router = useRouter(),
    { user, error: profileError, reload: reloadProfile } = useUser(),
    { token, removeToken } = useToken(),
    api = useApi();
  const { width } = useWindowDimensions();
  const [signingOut, setSigningOut] = useState(false);
  const [query, setQuery] = useState(""),
    [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const { items, loading, more, error, refresh, loadMore } = useCatalog(kind, debounced);
  const columns = width >= 1100 ? 3 : width >= 700 ? 2 : 1;
  const detail = kind === "unit" ? "units" : `${kind}s`;
  const renderItem = useCallback(
    ({ item, index }) => (
      <Animated.View
        entering={
          index < 6
            ? FadeInDown.duration(360)
                .delay(index * 35)
                .reduceMotion(ReduceMotion.System)
            : undefined
        }
        style={[s.cardSlot, { maxWidth: `${100 / columns}%` }]}
      >
        {kind === "unit" ? (
          <UnitItem
            name={item.title}
            developer={item.developer?.name}
            zone={item.zone?.name}
            price={item.price}
            currency={item.currency}
            image={item.image}
            onPressEvent={() => router.push(`/${detail}/${item._id}`)}
          />
        ) : (
          <CatalogCard
            kind={kind}
            item={item}
            onPress={() => router.push(`/${detail}/${item._id}`)}
          />
        )}
      </Animated.View>
    ),
    [kind, columns, detail, router],
  );
  const logout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    let revokeFailed = false;
    try {
      await api.post("/api/users/logout");
    } catch {
      revokeFailed = true;
    }
    try {
      const cleared = await removeToken(token);
      if (cleared && revokeFailed)
        Toast.show({
          type: "error",
          text1: "Signed out on this device",
          text2: "Server sign-out could not be confirmed. Reconnect to revoke the session.",
        });
    } catch {
      Toast.show({
        type: "error",
        text1: "Unable to clear saved sign-in",
        text2: "Please retry after reconnecting.",
      });
    } finally {
      setSigningOut(false);
    }
  };
  const header = (
    <>
      {process.env.EXPO_PUBLIC_DEMO_MODE === "true" ? (
        <View style={s.demo}>
          <Feather name="info" size={15} color={colors.brand} />
          <Text style={s.demoText}>Offline catalog · editing unavailable</Text>
        </View>
      ) : null}
      {profileError ? (
        <MotionPressable style={s.demo} onPress={reloadProfile}>
          <Text style={s.demoText}>Your profile could not load. Tap to retry.</Text>
        </MotionPressable>
      ) : null}
      <View style={s.top}>
        <View style={s.brand}>
          <View style={s.brandMark}>
            <Feather name="home" size={22} color="white" />
          </View>
          <Text style={s.brandName}>
            Real Estate<Text style={s.brandDot}>.</Text>
          </Text>
        </View>
        <MotionPressable
          style={s.account}
          onPress={logout}
          disabled={signingOut}
          accessibilityLabel="Sign out"
        >
          <Feather name="log-out" size={17} color={colors.muted} />
          <Text style={s.accountName}>{user?.name?.split(" ")[0] || "Account"}</Text>
        </MotionPressable>
      </View>
      <Animated.View
        entering={FadeInDown.duration(420).reduceMotion(ReduceMotion.System)}
        style={s.hero}
      >
        <View style={s.eyebrow}>
          <View style={s.line} />
          <Text style={s.eyebrowText}>A PLACE TO BEGIN</Text>
        </View>
        <Text
          accessibilityRole="header"
          style={[s.heroTitle, { fontSize: width < 400 ? 35 : width < 700 ? 42 : 56 }]}
        >
          {copy[kind][0]}
          {"\n"}
          <Text style={s.heroAccent}>{copy[kind][1]}</Text>
        </Text>
        <Text style={s.heroDescription}>{copy[kind][2]}</Text>
        <View style={s.searchRow}>
          <View style={s.search}>
            <Feather name="search" size={20} color={colors.muted} />
            <TextInput
              accessibilityLabel="Search catalog"
              style={s.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={`Search ${sections.find((section) => section.kind === kind).name.toLowerCase()}...`}
              placeholderTextColor={colors.muted}
              returnKeyType="search"
            />
            {query ? (
              <MotionPressable accessibilityLabel="Clear search" onPress={() => setQuery("")}>
                <Feather name="x" size={18} color={colors.muted} />
              </MotionPressable>
            ) : null}
          </View>
          {kind === "unit" ? (
            <MotionPressable
              style={s.nearby}
              onPress={() => router.push("/nearbyUnits")}
              accessibilityLabel="Find nearby properties"
            >
              <Feather name="navigation" size={19} color={colors.brand} />
              {width > 420 ? <Text style={s.nearbyText}>Near me</Text> : null}
            </MotionPressable>
          ) : null}
        </View>
      </Animated.View>
      <View style={s.tabs}>
        <MotionPressable style={s.tab} onPress={() => router.push("/marketplace")}>
          <Feather name="globe" size={16} color={colors.brand} />
          <Text style={s.tabText}>Marketplace</Text>
        </MotionPressable>
        <MotionPressable style={s.tab} onPress={() => router.push("/workspace")}>
          <Feather name="briefcase" size={16} color={colors.brand} />
          <Text style={s.tabText}>My workspace</Text>
        </MotionPressable>
      </View>
      <View style={s.tabs}>
        {sections.map((section) => (
          <MotionPressable
            key={section.kind}
            onPress={() => {
              if (section.kind !== kind) router.replace(section.route);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: section.kind === kind }}
            style={[s.tab, section.kind === kind && s.tabActive]}
          >
            <Feather
              name={icons[section.kind]}
              size={16}
              color={section.kind === kind ? colors.brand : colors.muted}
            />
            <Text style={[s.tabText, section.kind === kind && s.tabTextActive]}>
              {section.name}
            </Text>
          </MotionPressable>
        ))}
      </View>
      <View style={s.sectionTitle}>
        <View>
          <Text style={s.sectionHeading}>
            {debounced
              ? "Your search results"
              : kind === "unit"
                ? "Spaces worth a closer look"
                : sections.find((section) => section.kind === kind).name}
          </Text>
          <Text style={s.sectionDescription}>
            {debounced ? `Matching “${debounced}”` : "A little inspiration for your next move."}
          </Text>
        </View>
        {user?.role === "admin" ? (
          <MotionPressable
            style={s.add}
            onPress={() => router.push(`/new${kind[0].toUpperCase() + kind.slice(1)}`)}
            accessibilityLabel={`Create ${kind}`}
          >
            <Feather name="plus" size={20} color={colors.brand} />
            <Text style={s.addText}>Add {kind}</Text>
          </MotionPressable>
        ) : null}
      </View>
    </>
  );
  return (
    <SafeAreaView style={s.safe} edges={["top", "left", "right"]}>
      <FlatList
        key={columns}
        data={items}
        numColumns={columns}
        keyExtractor={(item) => item._id}
        renderItem={renderItem}
        contentContainerStyle={s.container}
        ListHeaderComponent={header}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshing={loading && items.length > 0}
        onRefresh={refresh}
        ListEmptyComponent={
          loading ? (
            <View style={s.skeletonRow}>
              {Array.from({ length: columns }, (_, i) => (
                <View key={i} style={s.skeleton}>
                  <View style={s.skeletonImage} />
                  <View style={s.skeletonLine} />
                  <View style={[s.skeletonLine, { width: "55%" }]} />
                </View>
              ))}
            </View>
          ) : (
            <View style={s.empty}>
              <Feather name={error ? "wifi-off" : "search"} size={30} color={colors.brand} />
              <Text style={s.emptyTitle}>
                {error
                  ? "A small interruption"
                  : debounced
                    ? "Nothing here just yet"
                    : "Room for something great"}
              </Text>
              <Text style={s.emptyText}>
                {error ||
                  (debounced
                    ? "Try a different name or explore another collection."
                    : "New listings will appear here as the catalog grows.")}
              </Text>
              {error ? (
                <MotionPressable onPress={refresh} style={s.nearby}>
                  <Text style={s.nearbyText}>Try again</Text>
                </MotionPressable>
              ) : null}
            </View>
          )
        }
        ListFooterComponent={
          <View style={s.listFooter}>
            {items.length > 0 && error ? (
              <Text accessibilityRole="alert" style={s.emptyText}>
                {error}
              </Text>
            ) : null}
            {items.length > 0 && more ? (
              <MotionPressable onPress={loadMore} disabled={loading} style={s.loadMore}>
                {loading ? (
                  <ActivityIndicator color={colors.brand} />
                ) : (
                  <>
                    <Text style={s.nearbyText}>Discover more</Text>
                    <Feather name="arrow-down" size={16} color={colors.brand} />
                  </>
                )}
              </MotionPressable>
            ) : null}
            <Text style={s.footerText}>Find your place. Make it yours.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}
