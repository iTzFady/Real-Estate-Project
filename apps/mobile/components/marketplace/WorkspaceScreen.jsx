import { useState } from "react";
import { Text, View } from "react-native";
import { useApi } from "@/hooks/useApi";
import { useUser } from "@/context/UserContext";
import s from "@/theme/marketplaceStyles";
import {
  Action,
  Choices,
  Feedback,
  Field,
  LoadState,
  Pager,
  Screen,
  demoMode,
  errorMessage,
} from "./Primitives";
import { queryPath, useMarketResource } from "./useMarketResource";
import AgencyPanel from "./AgencyPanel";

function CreateAgency({ onCreated }) {
  const api = useApi();
  const [name, setName] = useState(""),
    [country, setCountry] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const submit = async () => {
    if (!name.trim() || !/^[A-Z]{2}$/.test(country.trim())) {
      setError("Enter an agency name and a two-letter country code.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.post("/api/marketplace/agencies", { name: name.trim(), country: country.trim() });
      onCreated();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={s.card}>
      <Text style={s.heading}>Register your agency</Text>
      <Text style={s.body}>
        Your agency starts pending platform approval. Each account can own one agency. Listings must
        initially use the agency’s country.
      </Text>
      <Field label="Agency name" value={name} onChange={setName} maxLength={200} editable={!busy} />
      <Field
        label="Agency country code"
        value={country}
        onChange={(value) => setCountry(value.toUpperCase())}
        autoCapitalize="characters"
        maxLength={2}
        editable={!busy}
        placeholder="EG"
      />
      <Feedback error={error} />
      <Action busy={busy} onPress={submit}>
        Request agency approval
      </Action>
    </View>
  );
}
function MyInquiries() {
  const [page, setPage] = useState(1);
  const resource = useMarketResource(queryPath("/api/marketplace/inquiries", { page, limit: 20 }));
  const items = resource.data?.data || [];
  return (
    <>
      <LoadState
        {...resource}
        empty={
          !resource.loading && !resource.error && !items.length
            ? "You have not sent any property inquiries. Open a marketplace listing to contact its agency."
            : null
        }
      >
        {items.map((item) => (
          <View key={item._id} style={s.card}>
            <Text style={s.heading}>{item.listing?.title || "Property inquiry"}</Text>
            <Text style={s.status}>{item.status}</Text>
            <Text style={s.body}>{item.message}</Text>
            <Text style={s.small}>
              {item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}
            </Text>
          </View>
        ))}
      </LoadState>
      <Pager meta={resource.data?.meta} page={page} onPage={setPage} loading={resource.loading} />
    </>
  );
}
function AgencyReviews() {
  const { user } = useUser();
  const api = useApi(),
    resource = useMarketResource("/api/marketplace/agencies?review=pending");
  const [busy, setBusy] = useState(null),
    [error, setError] = useState("");
  const approve = async (id) => {
    setBusy(id);
    setError("");
    try {
      await api.patch(`/api/marketplace/agencies/${id}`, { status: "active" });
      resource.reload();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(null);
    }
  };
  return (
    <>
      <Text style={s.body}>
        {user?.isShowcase
          ? "Review pending agencies in this workspace."
          : "Activation grants agency access. Verify the agency’s identity and marketing authority through your operational review before approving it."}
      </Text>
      <Feedback error={error} />
      <LoadState
        {...resource}
        empty={
          !resource.loading && !resource.error && !resource.data?.data?.length
            ? "No agencies are awaiting review."
            : null
        }
      >
        {(resource.data?.data || []).map((entry) => {
          const agency = entry.agency || entry;
          return (
            <View key={agency._id} style={s.card}>
              <Text style={s.heading}>{agency.name}</Text>
              <Text style={s.body}>
                {agency.country} · {agency.status}
              </Text>
              <Action
                disabled={!!busy}
                busy={busy === agency._id}
                onPress={() => approve(agency._id)}
              >
                Activate reviewed agency
              </Action>
            </View>
          );
        })}
      </LoadState>
    </>
  );
}
function WorkspaceContent() {
  const { user } = useUser();
  const resource = useMarketResource("/api/marketplace/agencies");
  const [tab, setTab] = useState("agencies"),
    [selected, setSelected] = useState("");
  const entries = resource.data?.data || [];
  const membership = entries.find((entry) => entry.agency._id === selected) || entries[0];
  return (
    <>
      {user?.emailVerified === false ? (
        <View style={s.notice}>
          <Text style={s.body}>
            Verify your email before changing agency listings or leads. Open Account security to
            request a verification email.
          </Text>
        </View>
      ) : null}
      <Choices
        label="Workspace"
        value={tab}
        onChange={setTab}
        options={[
          { label: "My agencies", value: "agencies" },
          { label: "My inquiries", value: "inquiries" },
          ...(user?.canReviewAgencies || user?.role === "admin"
            ? [{ label: "Agency approvals", value: "reviews" }]
            : []),
        ]}
      />
      {tab === "inquiries" ? (
        <MyInquiries />
      ) : tab === "reviews" ? (
        <AgencyReviews />
      ) : (
        <>
          <Action secondary onPress={resource.reload}>
            Refresh agency access
          </Action>
          <LoadState {...resource}>
            {entries.length > 1 ? (
              <Choices
                label="Select agency"
                value={membership?.agency._id}
                onChange={setSelected}
                options={entries.map((entry) => ({
                  value: entry.agency._id,
                  label: entry.agency.name,
                }))}
              />
            ) : null}
            {membership ? (
              <AgencyPanel key={membership.agency._id} membership={membership} />
            ) : (
              <Text style={s.body}>
                You are not a member of an agency yet. Register your own agency or ask an owner to
                add your registered email.
              </Text>
            )}
            {!entries.some((entry) => entry.role === "owner") ? (
              <CreateAgency onCreated={resource.reload} />
            ) : null}
          </LoadState>
        </>
      )}
    </>
  );
}
export default function WorkspaceScreen() {
  return (
    <Screen
      title="Your workspace"
      subtitle="Manage agency inventory, follow up on customer inquiries, and keep team access current."
    >
      {demoMode ? null : <WorkspaceContent />}
    </Screen>
  );
}
