import { useState } from "react";
import { Text, View } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useApi } from "@/hooks/useApi";
import { mediaUrl } from "@/utility/mediaUrl";
import s from "@/theme/marketplaceStyles";
import {
  Action,
  Feedback,
  Field,
  LoadState,
  Screen,
  demoMode,
  errorMessage,
  listingPrice,
} from "./Primitives";
import { useMarketResource } from "./useMarketResource";

function InquiryForm({ listingId }) {
  const api = useApi();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const submit = async () => {
    if (!message.trim()) {
      setError("Write a message for the agency.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.post(`/api/marketplace/listings/${listingId}/inquiries`, {
        message: message.trim(),
      });
      setSent(true);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={s.card}>
      <Text style={s.heading}>Ask the agency</Text>
      <Text style={s.body}>
        Send a question or ask to arrange a viewing. An inquiry does not reserve the property or
        create a purchase agreement.
      </Text>
      {sent ? (
        <Text accessibilityRole="alert" style={s.body}>
          Your inquiry is with the agency. You can find it in your workspace. Repeated requests for
          this listing reuse the same inquiry.
        </Text>
      ) : (
        <>
          <Field
            label="Your message"
            value={message}
            onChange={setMessage}
            multiline
            maxLength={2000}
            editable={!busy}
            placeholder="I would like to know more about this property..."
          />
          <Feedback error={error} />
          <Action onPress={submit} busy={busy}>
            Send inquiry
          </Action>
          <Text style={s.small}>
            The agency receives your account name and email so they can respond.
          </Text>
        </>
      )}
    </View>
  );
}
function DetailContent({ id }) {
  const resource = useMarketResource(`/api/marketplace/listings/${id}`);
  const item = resource.data;
  return (
    <LoadState {...resource}>
      {item ? (
        <>
          <View style={s.card}>
            <Text style={s.status}>
              {item.offerType === "rent" ? "For rent" : "For sale"} · {item.propertyType}
            </Text>
            <Text accessibilityRole="header" style={s.heading}>
              {item.title}
            </Text>
            <Text style={s.price}>{listingPrice(item)}</Text>
            <Text style={s.body}>
              {item.address}
              {"\n"}
              {item.city}, {item.country}
            </Text>
            <Text style={s.small}>
              Agency: {item.agency?.name || "Agency"} · Reference: {item.reference}
            </Text>
            <View style={s.row}>
              <Text style={s.label}>
                {item.area} {item.areaUnit}
              </Text>
              {item.bedrooms !== undefined ? (
                <Text style={s.label}>{item.bedrooms} bedrooms</Text>
              ) : null}
              {item.bathrooms !== undefined ? (
                <Text style={s.label}>{item.bathrooms} bathrooms</Text>
              ) : null}
            </View>
            <Text style={s.body}>{item.description}</Text>
            <Text style={s.small}>
              The advertised price is not a quote for taxes, fees or financing. Confirm availability
              and terms with the agency.
            </Text>
          </View>
          {item.images?.length ? (
            <View style={s.grid}>
              {item.images.map((image, index) => (
                <View
                  key={typeof image === "string" ? image : image.path || index}
                  style={s.gridItem}
                >
                  <Image
                    source={{ uri: mediaUrl(typeof image === "string" ? image : image.path) }}
                    style={s.image}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    accessibilityLabel={`${item.title}, photo ${index + 1}`}
                  />
                </View>
              ))}
            </View>
          ) : null}
          <InquiryForm key={id} listingId={id} />
        </>
      ) : null}
    </LoadState>
  );
}
export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams();
  return (
    <Screen
      title="Property details"
      subtitle="Review the listing, then contact the advertising agency."
    >
      {demoMode ? null : <DetailContent key={String(id)} id={String(id)} />}
    </Screen>
  );
}
