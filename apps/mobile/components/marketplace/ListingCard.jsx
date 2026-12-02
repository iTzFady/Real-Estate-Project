import { Text, View } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { mediaUrl } from "@/utility/mediaUrl";
import s from "@/theme/marketplaceStyles";
import { Action, listingPrice } from "./Primitives";

export default function ListingCard({ item, agencyId }) {
  const router = useRouter();
  const path = item.images?.[0];
  return (
    <View style={s.card}>
      {path ? (
        <Image
          source={{ uri: mediaUrl(typeof path === "string" ? path : path.path) }}
          style={s.image}
          contentFit="cover"
          cachePolicy="memory-disk"
          accessibilityLabel={item.title}
        />
      ) : (
        <Text style={s.small}>No property photos yet</Text>
      )}
      <Text style={s.status}>
        {item.status || "published"} · {item.offerType === "rent" ? "For rent" : "For sale"}
      </Text>
      <Text style={s.heading}>{item.title}</Text>
      <Text style={s.price}>{listingPrice(item)}</Text>
      <Text style={s.body}>
        {item.city}, {item.country} · {item.propertyType}
      </Text>
      <Text style={s.small}>
        {item.area} {item.areaUnit}
        {item.bedrooms !== undefined ? ` · ${item.bedrooms} bedrooms` : ""}
      </Text>
      {agencyId ? (
        <Action
          secondary
          onPress={() =>
            router.push({ pathname: "/manageListing", params: { agencyId, listingId: item._id } })
          }
        >
          {item.status === "closed" ? "View closed listing" : "Manage listing"}
        </Action>
      ) : (
        <Action secondary onPress={() => router.push(`/listings/${item._id}`)}>
          View listing
        </Action>
      )}
    </View>
  );
}
