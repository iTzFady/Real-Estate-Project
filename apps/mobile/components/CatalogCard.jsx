import { Image } from "expo-image";
import { Feather } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import MotionPressable from "./MotionPressable";
import { mediaUrl } from "@/utility/mediaUrl";
import { colors } from "@/theme/tokens";
import { fonts } from "@/theme/fonts";
import { formatPrice } from "@/utility/PriceFormatter";
export default function CatalogCard({ item, kind, onPress }) {
  const image = item.image || item.logo;
  const caption =
    kind === "developer"
      ? `${item.projectCount || 0} projects`
      : kind === "zone"
        ? [item.city, item.region].filter(Boolean).join(", ") || "Explore this area"
        : item.developer?.name || "Development project";
  return (
    <MotionPressable onPress={onPress} accessibilityLabel={`Explore ${item.name}`} style={s.card}>
      <Image
        source={image ? { uri: mediaUrl(image) } : require("@/assets/images/preview-image.jpg")}
        style={s.image}
        contentFit={kind === "developer" ? "contain" : "cover"}
        transition={180}
        cachePolicy="memory-disk"
        recyclingKey={item._id}
      />
      <View style={s.content}>
        <Text style={s.kind}>{kind === "zone" ? "NEIGHBORHOOD" : kind.toUpperCase()}</Text>
        <Text style={s.title}>{item.name}</Text>
        <Text style={s.caption}>{caption}</Text>
        <View style={s.bottom}>
          <Text style={s.count}>
            {kind === "project"
              ? `${item.unitCount || 0} units`
              : kind === "zone"
                ? `${item.projectCount || 0} projects`
                : "Discover their projects"}
          </Text>
          <Feather name="arrow-up-right" size={20} color={colors.brand} />
        </View>
        {kind === "project" && item.startingPrice && item.startingCurrency ? (
          <Text style={s.caption}>
            From {formatPrice(item.startingPrice, item.startingCurrency)}
          </Text>
        ) : null}
      </View>
    </MotionPressable>
  );
}
const s = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    overflow: "hidden",
  },
  image: { height: 210, width: "100%", backgroundColor: colors.brandSoft },
  content: { padding: 20, gap: 10 },
  kind: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1.4, color: colors.brand },
  title: { fontFamily: fonts.bold, fontSize: 21, color: colors.ink },
  caption: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  bottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingTop: 14,
    marginTop: 4,
  },
  count: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
});
