import { useState } from "react";
import { Text, View } from "react-native";
import s from "@/theme/marketplaceStyles";
import { Action, Choices, Field, LoadState, Pager, Screen, demoMode } from "./Primitives";
import { queryPath, useMarketResource } from "./useMarketResource";
import ListingCard from "./ListingCard";

function BrowseContent() {
  const [input, setInput] = useState({ country: "", offerType: "", q: "" });
  const [filters, setFilters] = useState(input);
  const [page, setPage] = useState(1);
  const [validation, setValidation] = useState("");
  const resource = useMarketResource(
    queryPath("/api/marketplace/listings", { ...filters, page, limit: 20 }),
  );
  const submit = () => {
    const country = input.country.trim().toUpperCase();
    if (country && !/^[A-Z]{2}$/.test(country)) {
      setValidation("Enter a two-letter country code, for example EG or GB.");
      return;
    }
    setValidation("");
    setFilters({ ...input, country, q: input.q.trim() });
    setPage(1);
  };
  const entries = resource.data?.data || [];
  return (
    <>
      <View style={s.card}>
        <Field
          label="Country code"
          value={input.country}
          maxLength={2}
          autoCapitalize="characters"
          onChange={(country) => setInput({ ...input, country: country.toUpperCase() })}
          hint="Two-letter country code. Leave blank to browse all countries."
        />
        <Choices
          label="Offer"
          value={input.offerType}
          onChange={(offerType) => setInput({ ...input, offerType })}
          options={[
            { label: "All offers", value: "" },
            { label: "For sale", value: "sale" },
            { label: "For rent", value: "rent" },
          ]}
        />
        <Field
          label="Search listings"
          value={input.q}
          maxLength={100}
          onChange={(q) => setInput({ ...input, q })}
          onSubmitEditing={submit}
          returnKeyType="search"
        />
        {validation ? (
          <Text accessibilityRole="alert" style={s.error}>
            {validation}
          </Text>
        ) : null}
        <Action onPress={submit}>Search properties</Action>
        <Text style={s.small}>
          Prices stay in their advertised currency. Sale and rental prices are not converted or
          ranked against one another.
        </Text>
      </View>
      <LoadState
        {...resource}
        empty={
          !resource.loading && !resource.error && !entries.length
            ? "No published listings match these filters. Try another country or search term."
            : null
        }
      >
        <View style={s.grid}>
          {entries.map((item) => (
            <View key={item._id} style={s.gridItem}>
              <ListingCard item={item} />
            </View>
          ))}
        </View>
      </LoadState>
      <Pager meta={resource.data?.meta} page={page} onPage={setPage} loading={resource.loading} />
    </>
  );
}
export default function BrowseScreen() {
  return (
    <Screen
      title="Property marketplace"
      subtitle="Discover properties advertised by active agencies, across countries and currencies."
    >
      {demoMode ? null : <BrowseContent />}
    </Screen>
  );
}
