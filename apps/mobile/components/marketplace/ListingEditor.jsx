import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useApi } from "@/hooks/useApi";
import s from "@/theme/marketplaceStyles";
import { Action, Feedback, errorMessage } from "./Primitives";
import { initialFields, listingPayload } from "./listingFormData";
import ListingFields from "./ListingFields";
import PublicationPanel from "./PublicationPanel";
import ListingPhotos from "./ListingPhotos";

export default function ListingEditor({ agency, item, onUpdated }) {
  const api = useApi(),
    router = useRouter();
  const [fields, setFields] = useState(() => initialFields(item, agency.country));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [attested, setAttested] = useState(false),
    [confirmClose, setConfirmClose] = useState(false);
  const set = (key) => (value) => setFields((current) => ({ ...current, [key]: value }));
  const closed = item?.status === "closed";
  const save = async (status) => {
    setError("");
    setSuccess("");
    let body;
    try {
      body = listingPayload(fields, agency);
      if (status === "published" && item?.status !== "published" && !attested)
        throw new Error("Confirm marketing authorization before publishing.");
    } catch (failure) {
      setError(failure.message);
      return;
    }
    setBusy(true);
    try {
      if (item) {
        const res = await api.patch(
          `/api/marketplace/agencies/${agency._id}/listings/${item._id}`,
          {
            ...body,
            version: item.version,
            ...(status ? { status } : {}),
            ...(status === "published" && item.status !== "published"
              ? { marketingAuthorized: true }
              : {}),
          },
        );
        setSuccess("Listing saved.");
        onUpdated(res.data);
      } else {
        const res = await api.post(`/api/marketplace/agencies/${agency._id}/listings`, body);
        router.replace({
          pathname: "/manageListing",
          params: { agencyId: agency._id, listingId: res.data._id },
        });
      }
    } catch (failure) {
      setError(
        failure.response?.status === 409
          ? `${errorMessage(failure)} Reload the listing to use its current version; your unsaved changes will be discarded.`
          : errorMessage(failure),
      );
    } finally {
      setBusy(false);
    }
  };
  const upload = async () => {
    setError("");
    setSuccess("");
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== "granted") {
        setError("Allow photo library access to upload a property image.");
        return;
      }
      const selected = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
      });
      if (selected.canceled) return;
      const asset = selected.assets[0],
        type = asset.mimeType || "image/jpeg",
        name = asset.fileName || `property.${type.split("/")[1]}`;
      const file =
        Platform.OS === "web"
          ? asset.file || new File([await (await fetch(asset.uri)).blob()], name, { type })
          : { uri: asset.uri, name, type };
      const form = new FormData();
      form.append("image", file);
      form.append("version", String(item.version));
      setBusy(true);
      const res = await api.post(
        `/api/marketplace/agencies/${agency._id}/listings/${item._id}/images`,
        form,
        { timeout: 30000 },
      );
      onUpdated(res.data);
      setSuccess("Photo uploaded.");
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <View style={s.notice}>
        <Text style={s.label}>
          {agency.name} · {agency.country}
        </Text>
        <Text style={s.body}>
          {item
            ? `Status: ${item.status} · Version: ${item.version}`
            : "New listings begin as drafts."}
        </Text>
        {closed ? (
          <Text style={s.body}>
            This listing is closed. Its record is kept for reference and cannot be edited.
          </Text>
        ) : null}
      </View>
      <ListingFields fields={fields} set={set} closed={closed} busy={busy} />
      <View style={s.card}>
        <Feedback error={error} success={success} />
        {!closed ? (
          <Action busy={busy} onPress={() => save()}>
            Save {item ? "changes" : "draft"}
          </Action>
        ) : null}
      </View>
      {item ? (
        <ListingPhotos
          agencyId={agency._id}
          item={item}
          busy={busy}
          setBusy={setBusy}
          onUpdated={onUpdated}
        />
      ) : null}
      <PublicationPanel
        {...{
          item,
          closed,
          busy,
          attested,
          setAttested,
          confirmClose,
          setConfirmClose,
          save,
          upload,
          error,
          success,
        }}
      />
    </>
  );
}
