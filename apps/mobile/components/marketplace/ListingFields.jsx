import { View } from "react-native";
import s from "@/theme/marketplaceStyles";
import { Choices, Field } from "./Primitives";
export default function ListingFields({ fields, set, closed, busy }) {
  return (
    <View style={s.card}>
      {[
        ["reference", "Agency reference"],
        ["title", "Listing title"],
        ["description", "Description"],
        ["city", "City"],
        ["address", "Address"],
      ].map(([key, label]) => (
        <Field
          key={key}
          label={label}
          value={String(fields[key] || "")}
          onChange={set(key)}
          multiline={key === "description"}
          maxLength={{ reference: 64, title: 160, description: 5000, city: 120, address: 300 }[key]}
          editable={!closed && !busy}
        />
      ))}
      <Choices
        label="Property type"
        value={fields.propertyType}
        onChange={set("propertyType")}
        options={["apartment", "house", "land", "commercial"]}
        disabled={closed || busy}
      />
      <Choices
        label="Offer type"
        value={fields.offerType}
        onChange={set("offerType")}
        options={["sale", "rent"]}
        disabled={closed || busy}
      />
      <Field
        label="Price in minor currency units"
        value={fields.price}
        onChange={set("price")}
        keyboardType="numeric"
        editable={!closed && !busy}
        hint="Enter the full unit price as a whole number: USD 1,250.00 = 125000 cents; JPY 1,250 = 1250 yen. Rental price covers the period below."
      />
      <Field
        label="Currency code"
        value={fields.currency}
        onChange={(value) => set("currency")(value.toUpperCase())}
        autoCapitalize="characters"
        maxLength={3}
        editable={!closed && !busy}
        placeholder="EGP, USD, EUR..."
      />
      {fields.offerType === "rent" ? (
        <Choices
          label="Rent period"
          value={fields.rentPeriod}
          onChange={set("rentPeriod")}
          options={["day", "week", "month", "year"]}
          disabled={closed || busy}
        />
      ) : null}
      <Field
        label="Area"
        value={fields.area}
        onChange={set("area")}
        keyboardType="decimal-pad"
        editable={!closed && !busy}
      />
      <Choices
        label="Area unit"
        value={fields.areaUnit}
        onChange={set("areaUnit")}
        options={["sqm", "sqft"]}
        disabled={closed || busy}
      />
      <Field
        label="Bedrooms (optional)"
        value={fields.bedrooms}
        onChange={set("bedrooms")}
        keyboardType="numeric"
        editable={!closed && !busy}
      />
      <Field
        label="Bathrooms (optional)"
        value={fields.bathrooms}
        onChange={set("bathrooms")}
        keyboardType="numeric"
        editable={!closed && !busy}
      />
    </View>
  );
}
