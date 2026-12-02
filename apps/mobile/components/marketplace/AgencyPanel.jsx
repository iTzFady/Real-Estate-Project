import { useState } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import s from "@/theme/marketplaceStyles";
import { Action, Choices, LoadState, Pager } from "./Primitives";
import { queryPath, useMarketResource } from "./useMarketResource";
import ListingCard from "./ListingCard";
import MembersPanel from "./MembersPanel";
import LeadsPanel from "./LeadsPanel";

function AgencyListings({ agencyId }) {
  const router = useRouter(),
    [page, setPage] = useState(1);
  const resource = useMarketResource(
    queryPath(`/api/marketplace/agencies/${agencyId}/listings`, { page, limit: 20 }),
  );
  const items = resource.data?.data || [];
  return (
    <>
      <View style={s.row}>
        <Action onPress={() => router.push({ pathname: "/manageListing", params: { agencyId } })}>
          Create draft listing
        </Action>
        <Action secondary onPress={resource.reload}>
          Refresh listings
        </Action>
      </View>
      <LoadState
        {...resource}
        empty={
          !resource.loading && !resource.error && !items.length
            ? "Your agency has no listings yet. Create a draft, add photos, then publish when you are ready."
            : null
        }
      >
        <View style={s.grid}>
          {items.map((item) => (
            <View key={item._id} style={s.gridItem}>
              <ListingCard item={item} agencyId={agencyId} />
            </View>
          ))}
        </View>
      </LoadState>
      <Pager meta={resource.data?.meta} page={page} onPage={setPage} loading={resource.loading} />
    </>
  );
}
export default function AgencyPanel({ membership }) {
  const { agency, role } = membership;
  const [tab, setTab] = useState("listings");
  return (
    <View style={{ gap: 20 }}>
      <View style={s.notice}>
        <Text style={s.heading}>{agency.name}</Text>
        <Text style={s.status}>
          {agency.country} · {agency.status} · Your role: {role}
        </Text>
        {agency.status !== "active" ? (
          <Text style={s.body}>
            {agency.status === "pending"
              ? "Your agency is awaiting platform approval. Listing publication and lead management will be available after activation."
              : "This agency is suspended. Contact the platform operator about restoring access. Public listings are hidden."}
          </Text>
        ) : null}
      </View>
      {agency.status === "active" ? (
        <>
          <Choices
            label="Agency workspace section"
            value={tab}
            onChange={setTab}
            options={[
              { label: "Listings", value: "listings" },
              { label: "Leads", value: "leads" },
              ...(role === "owner" ? [{ label: "Team", value: "team" }] : []),
            ]}
          />
          {tab === "listings" ? (
            <AgencyListings agencyId={agency._id} />
          ) : tab === "leads" ? (
            <LeadsPanel agencyId={agency._id} role={role} />
          ) : (
            <MembersPanel agencyId={agency._id} />
          )}
        </>
      ) : null}
    </View>
  );
}
