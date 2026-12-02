import { Text, View } from "react-native";
import s from "@/theme/marketplaceStyles";
import { useUser } from "@/context/UserContext";
import { Action, Choices, Feedback } from "./Primitives";
export default function PublicationPanel({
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
}) {
  const { user } = useUser();
  return (
    <>
      {item && !closed ? (
        <View style={s.card}>
          <Text style={s.heading}>Photos and publication</Text>
          <Text style={s.body}>
            {item.images?.length || 0} of 10 photos. Upload JPEG, PNG or WebP images up to{" "}
            {user?.isShowcase ? 1 : 5} MiB each. Save text changes before uploading a photo.
          </Text>
          {user?.isShowcase ? (
            <Text style={s.small}>Upload allowance: 20 photos for this guest workspace.</Text>
          ) : null}
          <Action
            secondary
            busy={busy}
            disabled={(item.images?.length || 0) >= 10}
            onPress={upload}
          >
            Upload property photo
          </Action>
          {item.status === "draft" ? (
            <>
              <Choices
                label="I am authorized to market this property"
                value={attested ? "yes" : "no"}
                onChange={(value) => setAttested(value === "yes")}
                options={[
                  { value: "no", label: "Not confirmed" },
                  { value: "yes", label: "I confirm authorization" },
                ]}
                disabled={busy}
              />
              <Text style={s.small}>
                Publication requires at least one uploaded photo. This attestation is not a legal
                ownership check.
              </Text>
              <Action
                busy={busy}
                disabled={!attested || !item.images?.length}
                onPress={() => save("published")}
              >
                Publish listing
              </Action>
            </>
          ) : null}
          {item.status === "published" ? (
            <>
              <Action secondary busy={busy} onPress={() => save("withdrawn")}>
                Withdraw from marketplace
              </Action>
              <Action danger disabled={busy} onPress={() => setConfirmClose(true)}>
                Close as {item.offerType === "rent" ? "rented" : "sold"}
              </Action>
              {confirmClose ? (
                <View style={s.notice}>
                  <Text style={s.body}>
                    Close this listing permanently? It cannot be edited or republished afterward.
                  </Text>
                  <View style={s.row}>
                    <Action secondary disabled={busy} onPress={() => setConfirmClose(false)}>
                      Keep listing open
                    </Action>
                    <Action danger busy={busy} onPress={() => save("closed")}>
                      Confirm permanent closure
                    </Action>
                  </View>
                </View>
              ) : null}
              <Text style={s.small}>
                Closing is permanent. It records your reported outcome, not a legal transaction or
                payment.
              </Text>
            </>
          ) : null}
          {item.status === "withdrawn" ? (
            <Action secondary busy={busy} onPress={() => save("draft")}>
              Return to draft
            </Action>
          ) : null}
          <Feedback error={error} success={success} />
        </View>
      ) : null}
    </>
  );
}
