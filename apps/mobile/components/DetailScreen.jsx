import s from "@/theme/detailStyles";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { useResource } from "@/hooks/useResource";
import { useCatalog } from "@/hooks/useCatalog";
import { useApi } from "@/hooks/useApi";
import { useUser } from "@/context/UserContext";
import { colors } from "@/theme/tokens";
import { mediaUrl } from "@/utility/mediaUrl";
import { formatPrice } from "@/utility/PriceFormatter";
import MotionPressable from "./MotionPressable";
import FetchState from "./FetchState";
import PropertyMap from "./PropertyMap";
import CatalogCard from "./CatalogCard";
import UnitItem from "./unitItem";

function Related({ kind, id }) {
  const child = kind === "project" ? "unit" : "project";
  const filters = useMemo(() => ({ [`${kind}Id`]: id }), [kind, id]);
  const { items, loading, more, error, loadMore, refresh } = useCatalog(child, "", filters);
  const router = useRouter();
  return (
    <View style={s.related}>
      <Text style={s.sectionHeading}>
        {kind === "project" ? "Inside this project" : "Explore the projects"}
      </Text>
      {error ? <FetchState error={error} onRetry={refresh} /> : null}
      <View style={s.relatedGrid}>
        {items.map((item) => (
          <View style={s.relatedCard} key={item._id}>
            {child === "unit" ? (
              <UnitItem
                name={item.title}
                image={item.image}
                price={item.price}
                currency={item.currency}
                developer={item.developer?.name}
                zone={item.zone?.name}
                onPressEvent={() => router.push(`/units/${item._id}`)}
              />
            ) : (
              <CatalogCard
                kind="project"
                item={item}
                onPress={() => router.push(`/projects/${item._id}`)}
              />
            )}
          </View>
        ))}
      </View>
      {loading ? (
        <ActivityIndicator color={colors.brand} />
      ) : !items.length && !error ? (
        <Text style={s.body}>The next listings will appear here.</Text>
      ) : null}
      {more && !loading ? (
        <MotionPressable style={s.more} onPress={loadMore}>
          <Text style={s.link}>Explore more</Text>
          <Feather name="arrow-down" size={16} color={colors.brand} />
        </MotionPressable>
      ) : null}
    </View>
  );
}
export default function DetailScreen({ kind }) {
  const { id } = useLocalSearchParams(),
    router = useRouter(),
    api = useApi(),
    { user } = useUser(),
    { width } = useWindowDimensions();
  const { data: item, error, reload } = useResource(`/api/${kind}/list/${id}?compact=1`);
  const [confirm, setConfirm] = useState(false),
    [deleting, setDeleting] = useState(false),
    [deleteError, setDeleteError] = useState("");
  const remove = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await api.delete(`/api/${kind}/delete/${id}`);
      setConfirm(false);
      router.replace(kind === "unit" ? "/home" : `/${kind}s`);
    } catch (err) {
      setDeleteError(
        err.response?.data?.message || "Unable to remove this listing. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  };
  if (!item) return <FetchState error={error} onRetry={reload} />;
  const title = item.title || item.name,
    image = item.image || item.logo;
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        {process.env.EXPO_PUBLIC_DEMO_MODE === "true" ? (
          <Text style={s.demo}>Offline catalog</Text>
        ) : null}
        <View style={s.nav}>
          <MotionPressable
            accessibilityLabel="Back to catalog"
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))}
            style={s.navButton}
          >
            <Feather name="arrow-left" size={19} color={colors.ink} />
            <Text style={s.navText}>Back to explore</Text>
          </MotionPressable>
          {width > 500 ? <Text style={s.wordmark}>Real Estate.</Text> : null}
          {user?.role === "admin" ? (
            <MotionPressable
              accessibilityLabel={`Delete ${kind}`}
              onPress={() => setConfirm(true)}
              style={s.navButton}
            >
              <Feather name="trash-2" size={18} color={colors.danger} />
            </MotionPressable>
          ) : (
            <View style={{ width: 44 }} />
          )}
        </View>
        <Animated.View entering={FadeInDown.duration(350).reduceMotion(ReduceMotion.System)}>
          <View style={s.hero}>
            <Image
              source={
                image ? { uri: mediaUrl(image) } : require("@/assets/images/preview-image.jpg")
              }
              style={[s.heroImage, { height: width > 850 ? 440 : 300 }]}
              contentFit={kind === "developer" ? "contain" : "cover"}
              transition={200}
              cachePolicy="memory-disk"
              accessibilityLabel={title}
            />
            <View style={s.heroLabel}>
              <Text style={s.heroLabelText}>
                {kind === "zone" ? "NEIGHBORHOOD" : kind.toUpperCase()}
              </Text>
            </View>
          </View>
          <View style={[s.intro, width > 850 && s.introWide]}>
            <View style={s.introTitle}>
              <Text style={s.eyebrow}>A CLOSER LOOK</Text>
              <Text accessibilityRole="header" style={s.title}>
                {title}
              </Text>
              <View style={s.location}>
                <Feather name="map-pin" size={16} color={colors.muted} />
                <Text style={s.locationText}>
                  {item.zone?.name ||
                    [item.city, item.region].filter(Boolean).join(", ") ||
                    "Discover the details below"}
                </Text>
              </View>
            </View>
            <View style={s.priceBlock}>
              {kind === "unit" ? (
                <>
                  <Text style={s.priceLabel}>Asking price</Text>
                  <Text style={s.price}>{formatPrice(item.price, item.currency)}</Text>
                  <Text style={s.priceNote}>Full unit price · {item.currency || "USD"}</Text>
                </>
              ) : (
                <>
                  <Text style={s.priceLabel}>
                    {kind === "project"
                      ? "Units in this project"
                      : kind === "developer"
                        ? "Projects by this developer"
                        : "Projects in this area"}
                  </Text>
                  <Text style={s.price}>
                    {kind === "project" ? item.unitCount : item.projectCount}
                  </Text>
                  {item.startingPrice && item.startingCurrency ? (
                    <Text style={s.priceNote}>
                      From {formatPrice(item.startingPrice, item.startingCurrency)}
                    </Text>
                  ) : null}
                </>
              )}
            </View>
          </View>
          <View style={s.divider} />
          <View style={s.overview}>
            <Text style={s.sectionHeading}>The story of this place</Text>
            <Text style={s.body}>{item.description}</Text>
          </View>
          {item.developer || item.zone ? (
            <View style={s.references}>
              {[
                ["developer", "Developed by", "briefcase"],
                ["zone", "The neighborhood", "map-pin"],
              ].map(([field, label, icon]) =>
                item[field] ? (
                  <MotionPressable
                    key={field}
                    style={s.reference}
                    onPress={() => router.push(`/${field}s/${item[field]._id}`)}
                  >
                    <View style={s.refIcon}>
                      <Feather name={icon} size={20} color={colors.brand} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.priceLabel}>{label}</Text>
                      <Text style={s.refName}>{item[field].name}</Text>
                    </View>
                    <Feather name="arrow-up-right" size={20} color={colors.brand} />
                  </MotionPressable>
                ) : null,
              )}
            </View>
          ) : null}
          {kind === "unit" && item.location?.coordinates?.length === 2 ? (
            <View style={s.mapSection}>
              <Text style={s.sectionHeading}>Find your bearings</Text>
              <View style={s.mapWrap}>
                <PropertyMap
                  style={s.map}
                  latitude={item.location.coordinates[1]}
                  longitude={item.location.coordinates[0]}
                />
              </View>
            </View>
          ) : null}
          {kind !== "unit" ? <Related key={id} kind={kind} id={id} /> : null}
        </Animated.View>
        <Text style={s.footer}>A place for your next chapter.</Text>
      </ScrollView>
      <Modal
        transparent
        visible={confirm}
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) setConfirm(false);
        }}
      >
        <View style={s.modalBackdrop}>
          <View style={s.dialog}>
            <Feather name="trash-2" size={26} color={colors.danger} />
            <Text style={s.dialogTitle}>Remove this {kind}?</Text>
            <Text style={s.body}>
              This removes the catalog record. Any dependent records must be removed or reassigned
              first.
            </Text>
            {deleteError ? (
              <Text accessibilityRole="alert" style={s.error}>
                {deleteError}
              </Text>
            ) : null}
            <View style={s.dialogActions}>
              <MotionPressable
                disabled={deleting}
                style={s.cancel}
                onPress={() => setConfirm(false)}
              >
                <Text style={s.navText}>Keep it</Text>
              </MotionPressable>
              <MotionPressable
                disabled={deleting}
                accessibilityLabel="Confirm deletion"
                style={s.delete}
                onPress={remove}
              >
                {deleting ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={s.deleteText}>Remove</Text>
                )}
              </MotionPressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
