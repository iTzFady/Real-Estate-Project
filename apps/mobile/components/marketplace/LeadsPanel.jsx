import { useState } from "react";
import { Text, View } from "react-native";
import { useApi } from "@/hooks/useApi";
import { useUser } from "@/context/UserContext";
import s from "@/theme/marketplaceStyles";
import { Action, Choices, Feedback, Field, LoadState, Pager, errorMessage } from "./Primitives";
import { queryPath, useMarketResource } from "./useMarketResource";
import LeadHistory from "./LeadHistory";

const transitions = {
  new: ["contacted", "lost"],
  contacted: ["viewing", "won", "lost"],
  viewing: ["contacted", "won", "lost"],
  won: [],
  lost: [],
};
function LeadCard({ lead, agencyId, onUpdated, members, expanded, onToggleHistory }) {
  const api = useApi(),
    { user } = useUser();
  const [status, setStatus] = useState(lead.status),
    [note, setNote] = useState("");
  const [viewingAt, setViewingAt] = useState(lead.viewingAt || ""),
    [followUpAt, setFollowUpAt] = useState(lead.followUpAt || "");
  const [assignee, setAssignee] = useState(lead.assignee?._id || ""),
    [assignmentChanged, setAssignmentChanged] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const terminal = !transitions[lead.status]?.length;
  const staff = members || (user ? [{ user: { ...user, _id: user._id || user.id } }] : []);
  const options = [
    { value: "", label: "Unassigned" },
    ...staff.map((member) => ({ value: member.user._id, label: member.user.name })),
  ];
  if (lead.assignee && !options.some((entry) => entry.value === lead.assignee._id))
    options.push({ value: lead.assignee._id, label: lead.assignee.name });
  const submit = async () => {
    const body = { version: lead.version };
    if (status !== lead.status) body.status = status;
    if (note.trim()) body.note = note.trim();
    if (assignmentChanged) body.assignee = assignee || null;
    for (const [field, value] of [
      ["viewingAt", viewingAt],
      ["followUpAt", followUpAt],
    ]) {
      if (!value && lead[field]) body[field] = null;
      if (value && value !== lead[field]) {
        const date = new Date(value);
        if (!Number.isFinite(date.getTime())) {
          setError(
            `Enter ${field === "viewingAt" ? "viewing" : "follow-up"} time as an ISO timestamp, for example 2026-12-10T14:00:00Z.`,
          );
          return;
        }
        body[field] = date.toISOString();
      }
    }
    if (status === "viewing" && !viewingAt) {
      setError("A viewing time is required for the viewing stage.");
      return;
    }
    if (Object.keys(body).length === 1) {
      setError("Change a lead field or add a note before saving.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.patch(`/api/marketplace/agencies/${agencyId}/inquiries/${lead._id}`, body);
      onUpdated();
    } catch (failure) {
      setError(
        failure.response?.status === 409
          ? `${errorMessage(failure)} Refresh the inbox before trying again.`
          : errorMessage(failure),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={s.card}>
      <Text style={s.heading}>{lead.listing?.title || "Property inquiry"}</Text>
      <Text style={s.status}>
        {lead.status} · version {lead.version}
      </Text>
      <Text style={s.label}>{lead.customer?.name || "Customer"}</Text>
      {lead.customer?.email ? (
        <Text selectable style={s.body}>
          {lead.customer.email}
        </Text>
      ) : null}
      <Text style={s.body}>{lead.message}</Text>
      <Text style={s.small}>Current assignee: {lead.assignee?.name || "Unassigned"}</Text>
      {terminal ? (
        <Text style={s.body}>
          This lead is {lead.status}. Its outcome is final; it does not represent a contract or
          payment.
        </Text>
      ) : (
        <>
          <Choices
            label="Lead stage"
            value={status}
            onChange={setStatus}
            options={[lead.status, ...(transitions[lead.status] || [])]}
            disabled={busy}
          />
          <Choices
            label="Assigned staff member"
            value={assignee}
            options={options}
            onChange={(value) => {
              setAssignee(value);
              setAssignmentChanged(true);
            }}
            disabled={busy}
          />
          {members ? null : (
            <Text style={s.small}>
              You can assign this inquiry to yourself or leave it unassigned. The agency owner can
              select other team members.
            </Text>
          )}
          <Field
            label="Viewing time (ISO, optional unless viewing)"
            value={viewingAt}
            onChange={setViewingAt}
            editable={!busy}
            placeholder="2026-12-10T14:00:00Z"
          />
          <Field
            label="Follow-up time (ISO, optional)"
            value={followUpAt}
            onChange={setFollowUpAt}
            editable={!busy}
            placeholder="2026-12-10T14:00:00Z"
          />
          <Field
            label="Internal note"
            value={note}
            onChange={setNote}
            multiline
            maxLength={2000}
            editable={!busy}
            hint="Notes are visible only to authorized agency staff."
          />
          <Feedback error={error} />
          <Action onPress={submit} busy={busy}>
            Save lead update
          </Action>
        </>
      )}
      {lead.history?.length ? (
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Recent activity (last 5)</Text>
          {lead.history.map((entry, index) => (
            <Text key={`${entry.at}:${index}`} style={s.small}>
              {entry.at ? new Date(entry.at).toLocaleString() : ""} · {entry.status}
              {entry.note ? ` · ${entry.note}` : ""}
            </Text>
          ))}
        </View>
      ) : null}
      <Action
        secondary
        onPress={onToggleHistory}
        label={`${expanded ? "Hide" : "Show"} full activity history for ${lead.customer?.name || "customer"}`}
      >
        {expanded ? "Hide full activity history" : "Show full activity history"}
      </Action>
      {expanded ? <LeadHistory agencyId={agencyId} inquiryId={lead._id} /> : null}
    </View>
  );
}
function Inbox({ agencyId, members }) {
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(null);
  const resource = useMarketResource(
    queryPath(`/api/marketplace/agencies/${agencyId}/inquiries`, { page, limit: 20 }),
  );
  const items = resource.data?.data || [];
  return (
    <>
      <Action secondary onPress={resource.reload}>
        Refresh inbox
      </Action>
      <LoadState
        {...resource}
        empty={
          !resource.loading && !resource.error && !items.length
            ? "No inquiries yet. Customer messages for your published listings will appear here."
            : null
        }
      >
        {items.map((lead) => (
          <LeadCard
            key={`${lead._id}:${lead.version}`}
            lead={lead}
            agencyId={agencyId}
            members={members}
            onUpdated={resource.reload}
            expanded={expanded === lead._id}
            onToggleHistory={() =>
              setExpanded((current) => (current === lead._id ? null : lead._id))
            }
          />
        ))}
      </LoadState>
      <Pager meta={resource.data?.meta} page={page} onPage={setPage} loading={resource.loading} />
    </>
  );
}
function OwnerInbox({ agencyId }) {
  const resource = useMarketResource(`/api/marketplace/agencies/${agencyId}/members`);
  return (
    <LoadState {...resource}>
      <Inbox agencyId={agencyId} members={resource.data?.data} />
    </LoadState>
  );
}
export default function LeadsPanel({ agencyId, role }) {
  return role === "owner" ? <OwnerInbox agencyId={agencyId} /> : <Inbox agencyId={agencyId} />;
}
