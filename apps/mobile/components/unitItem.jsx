import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import MotionPressable from "./MotionPressable";
import { colors } from "@/theme/tokens";
import { fonts } from "@/theme/fonts";
import { mediaUrl } from "@/utility/mediaUrl";
import { formatPrice } from "@/utility/PriceFormatter";

function UnitItem({ name, developer, zone, price, currency, image, onPressEvent }) {
  return (
    <MotionPressable
      style={s.card}
      onPress={onPressEvent}
      accessibilityLabel={`View ${name}, ${formatPrice(price, currency)}`}
    >
      <View style={s.photoWrap}>
        <Image
          source={image ? { uri: mediaUrl(image) } : require("@/assets/images/preview-image.jpg")}
          style={s.photo}
          contentFit="cover"
          transition={180}
          cachePolicy="memory-disk"
          recyclingKey={image || name}
          accessibilityLabel={name}
        />
        <View style={s.badge}>
          <Text style={s.badgeText}>PROPERTY</Text>
        </View>
        <View style={s.photoArrow}>
          <Feather name="arrow-up-right" size={19} color={colors.ink} />
        </View>
      </View>
      <View style={s.content}>
        <Text style={s.price}>{formatPrice(price, currency)}</Text>
        <Text style={s.title} numberOfLines={1}>
          {name}
        </Text>
        <View style={s.meta}>
          <Feather name="map-pin" size={13} color={colors.muted} />
          <Text style={s.location} numberOfLines={1}>
            {zone || "Location details inside"}
          </Text>
        </View>
        <View style={s.footer}>
          <Text style={s.developer} numberOfLines={1}>
            {developer || "Explore property details"}
          </Text>
          <Text style={s.view}>View property</Text>
        </View>
      </View>
    </MotionPressable>
  );
}
const s = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  photoWrap: { height: 220, backgroundColor: colors.border },
  photo: { width: "100%", height: "100%" },
  badge: {
    position: "absolute",
    top: 16,
    left: 16,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: "#FFFFFFEE",
    borderRadius: 6,
  },
  badgeText: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1, color: colors.ink },
  photoArrow: {
    position: "absolute",
    right: 16,
    bottom: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFFFFFF0",
    alignItems: "center",
    justifyContent: "center",
  },
  content: { padding: 20, gap: 9 },
  price: { fontSize: 24, fontFamily: fonts.bold, color: colors.ink, letterSpacing: -0.6 },
  title: { fontSize: 17, fontFamily: fonts.medium, color: colors.ink },
  meta: { flexDirection: "row", alignItems: "center", gap: 6 },
  location: { fontSize: 13, fontFamily: fonts.regular, color: colors.muted, flex: 1 },
  footer: {
    borderTopWidth: 1,
    borderColor: colors.border,
    marginTop: 7,
    paddingTop: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  developer: { color: colors.muted, fontSize: 12, fontFamily: fonts.regular, flex: 1 },
  view: { fontFamily: fonts.medium, fontSize: 12, color: colors.brand },
});
export default memo(UnitItem);
