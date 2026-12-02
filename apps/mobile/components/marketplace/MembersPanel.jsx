import { useState } from "react";
import { Text, View } from "react-native";
import { useApi } from "@/hooks/useApi";
import s from "@/theme/marketplaceStyles";
import { Action, Feedback, Field, LoadState, errorMessage } from "./Primitives";
import { useMarketResource } from "./useMarketResource";

export default function MembersPanel({ agencyId }) {
  const api = useApi();
  const resource = useMarketResource(`/api/marketplace/agencies/${agencyId}/members`);
  const [email, setEmail] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  const [removing, setRemoving] = useState(null);
  const add = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter the exact email of an existing registered user.");
      return;
    }
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api.put(`/api/marketplace/agencies/${agencyId}/members`, {
        email: email.trim().toLowerCase(),
        role: "agent",
      });
      setEmail("");
      setSuccess("Agent added.");
      resource.reload();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api.delete(`/api/marketplace/agencies/${agencyId}/members/${removing.user._id}`);
      setRemoving(null);
      setSuccess("Agent access removed.");
      resource.reload();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={s.card}>
      <Text style={s.heading}>Agency team</Text>
      <Text style={s.body}>
        Only the agency owner can manage access. Add a registered account by exact email; the owner
        cannot be removed.
      </Text>
      <LoadState {...resource}>
        {(resource.data?.data || []).map((member) => (
          <View key={member.user._id} style={s.card}>
            <Text style={s.label}>
              {member.user.name} · {member.role}
            </Text>
            <Text style={s.small}>{member.user.email}</Text>
            {member.role !== "owner" ? (
              <Action secondary disabled={busy} onPress={() => setRemoving(member)}>
                Remove agent access
              </Action>
            ) : null}
          </View>
        ))}
      </LoadState>
      {removing ? (
        <View style={s.notice}>
          <Text style={s.body}>
            Remove access for {removing.user.name}? They will no longer be able to manage this
            agency’s listings or leads.
          </Text>
          <View style={s.row}>
            <Action secondary disabled={busy} onPress={() => setRemoving(null)}>
              Keep access
            </Action>
            <Action danger busy={busy} onPress={remove}>
              Confirm removal
            </Action>
          </View>
        </View>
      ) : null}
      <Field
        label="Registered agent email"
        value={email}
        onChange={setEmail}
        keyboardType="email-address"
        editable={!busy}
        placeholder="agent@example.com"
      />
      <Feedback error={error} success={success} />
      <Action busy={busy} onPress={add}>
        Add agent
      </Action>
    </View>
  );
}
