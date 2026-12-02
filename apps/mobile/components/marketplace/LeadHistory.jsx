import { useState } from "react";
import { Text, View } from "react-native";
import s from "@/theme/marketplaceStyles";
import { LoadState, Pager } from "./Primitives";
import { queryPath, useMarketResource } from "./useMarketResource";

// Mounted only for the selected inquiry; the inbox keeps its small activity preview.
export default function LeadHistory({ agencyId, inquiryId }) {
  const [page, setPage] = useState(1);
  const resource = useMarketResource(
    queryPath(`/api/marketplace/agencies/${agencyId}/inquiries/${inquiryId}/history`, {
      page,
      limit: 20,
    }),
  );
  const items = resource.data?.data || [];
  return (
    <View style={{ gap: 12 }}>
      <Text style={s.label}>Full activity history</Text>
      <LoadState
        {...resource}
        empty={
          !resource.loading && !resource.error && !items.length
            ? "No activity has been recorded for this inquiry yet."
            : null
        }
      >
        {items.map((entry, index) => (
          <View key={entry._id || `${entry.at}:${index}`} style={s.notice}>
            <Text style={s.status}>{entry.status}</Text>
            <Text style={s.small}>
              {entry.at ? new Date(entry.at).toLocaleString() : "Time not recorded"}
              {entry.actor?.name ? ` · ${entry.actor.name}` : ""}
            </Text>
            {entry.note ? <Text style={s.body}>{entry.note}</Text> : null}
          </View>
        ))}
      </LoadState>
      <Pager meta={resource.data?.meta} page={page} onPage={setPage} loading={resource.loading} />
    </View>
  );
}
