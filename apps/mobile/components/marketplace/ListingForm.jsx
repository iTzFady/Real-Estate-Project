import { Text } from "react-native";
import { useLocalSearchParams } from "expo-router";
import s from "@/theme/marketplaceStyles";
import { Action, LoadState, Screen, demoMode } from "./Primitives";
import { useMarketResource } from "./useMarketResource";
import ListingEditor from "./ListingEditor";
import { useUser } from "@/context/UserContext";

function ExistingEditor({ agency, listingId }) {
  const resource = useMarketResource(
    `/api/marketplace/agencies/${agency._id}/listings/${listingId}`,
  );
  const item = resource.data;
  return (
    <>
      <Action secondary onPress={resource.reload}>
        Reload saved listing
      </Action>
      <LoadState {...resource}>
        {item ? (
          <ListingEditor
            key={`${item._id}:${item.version}`}
            agency={agency}
            item={item}
            onUpdated={resource.reload}
          />
        ) : null}
      </LoadState>
    </>
  );
}
function FormContent({ agencyId, listingId }) {
  const resource = useMarketResource("/api/marketplace/agencies");
  const membership = resource.data?.data?.find((entry) => entry.agency._id === agencyId);
  return (
    <LoadState {...resource}>
      {membership ? (
        membership.agency.status === "active" ? (
          listingId ? (
            <ExistingEditor
              key={`${agencyId}:${listingId}`}
              agency={membership.agency}
              listingId={listingId}
            />
          ) : (
            <ListingEditor key={membership.agency._id} agency={membership.agency} />
          )
        ) : (
          <Text style={s.body}>
            This agency is {membership.agency.status}. Listing changes are available after
            activation.
          </Text>
        )
      ) : (
        <Text style={s.body}>
          You do not have access to this agency. Return to your workspace and select an agency.
        </Text>
      )}
    </LoadState>
  );
}
export default function ListingForm() {
  const { agencyId, listingId } = useLocalSearchParams();
  const { user } = useUser();
  return (
    <Screen
      title={listingId ? "Manage listing" : "Create a listing"}
      subtitle="Keep each property’s offer, currency and agency reference explicit."
    >
      {user?.isShowcase && !listingId ? (
        <Text style={s.body}>This guest workspace allows up to 10 new listings.</Text>
      ) : null}
      {demoMode ? null : (
        <FormContent
          agencyId={String(agencyId || "")}
          listingId={listingId ? String(listingId) : null}
        />
      )}
    </Screen>
  );
}
