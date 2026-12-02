import { useState } from "react";
import { Text, View } from "react-native";
import { Image } from "expo-image";
import { useApi } from "@/hooks/useApi";
import { mediaUrl } from "@/utility/mediaUrl";
import s from "@/theme/marketplaceStyles";
import { Action, Feedback, errorMessage } from "./Primitives";

export default function ListingPhotos({ agencyId, item, busy, setBusy, onUpdated }) {
  const api = useApi();
  const [selected, setSelected] = useState(null),
    [error, setError] = useState("");
  const images = item.images || [];
  const keepLast = item.status === "published" && images.length <= 1;
  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await api.delete(
        `/api/marketplace/agencies/${agencyId}/listings/${item._id}/images/${selected}`,
        { data: { version: item.version } },
      );
      setSelected(null);
      onUpdated();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };
  if (!images.length) return null;
  return (
    <View style={s.card}>
      <Text style={s.heading}>Property photos</Text>
      <View style={s.grid}>
        {images.map((image, index) => (
          <View style={s.gridItem} key={`${image}:${index}`}>
            <Image
              source={{ uri: mediaUrl(image) }}
              style={s.image}
              contentFit="cover"
              accessibilityLabel={`Property photo ${index + 1}`}
            />
            {item.status !== "closed" ? (
              <Action
                label={`Remove property photo ${index + 1}`}
                secondary
                disabled={busy || keepLast}
                onPress={() => setSelected(index)}
              >
                Remove photo {index + 1}
              </Action>
            ) : null}
          </View>
        ))}
      </View>
      {keepLast ? (
        <Text style={s.small}>
          A published listing must keep at least one photo. Upload another photo before removing
          this one.
        </Text>
      ) : null}
      {selected !== null ? (
        <View style={s.notice}>
          <Text style={s.body}>
            Remove photo {selected + 1} from this listing? Save any unsaved text changes before
            continuing.
          </Text>
          <View style={s.row}>
            <Action secondary disabled={busy} onPress={() => setSelected(null)}>
              Keep photo
            </Action>
            <Action danger busy={busy} onPress={remove}>
              Confirm photo removal
            </Action>
          </View>
        </View>
      ) : null}
      <Feedback error={error} />
    </View>
  );
}
