import { ActivityIndicator, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import MotionPressable from "@/components/MotionPressable";
import ShowcaseBar from "@/components/showcase/ShowcaseBar";
import { useUser } from "@/context/UserContext";
import { colors } from "@/theme/tokens";
import s from "@/theme/marketplaceStyles";

export const demoMode = process.env.EXPO_PUBLIC_DEMO_MODE === "true";
export const errorMessage = (error) =>
  error.response?.data?.message ||
  error.response?.data?.error ||
  "We could not complete this request. Please try again.";
export function Action({
  children,
  onPress,
  secondary = false,
  danger = false,
  busy = false,
  disabled = false,
  label,
}) {
  return (
    <MotionPressable
      accessibilityLabel={label || (typeof children === "string" ? children : undefined)}
      accessibilityState={{ disabled: busy || disabled, busy }}
      disabled={busy || disabled}
      onPress={onPress}
      style={[
        s.button,
        secondary && s.secondary,
        danger && s.danger,
        (busy || disabled) && s.disabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={secondary ? colors.brand : colors.surface} />
      ) : (
        <Text style={[s.buttonText, secondary && s.secondaryText]}>{children}</Text>
      )}
    </MotionPressable>
  );
}
export function Field({ label, value, onChange, multiline = false, hint, ...props }) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        placeholderTextColor={colors.muted}
        style={[s.input, multiline && s.multiline]}
        autoCapitalize="none"
        {...props}
      />
      {hint ? <Text style={s.small}>{hint}</Text> : null}
    </View>
  );
}
export function Choices({ label, options, value, onChange, disabled = false }) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={s.choices}>
        {options.map((option) => {
          const item = typeof option === "string" ? { label: option, value: option } : option;
          const selected = value === item.value;
          return (
            <MotionPressable
              key={item.value}
              accessibilityRole="radio"
              accessibilityLabel={`${label}: ${item.label}`}
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              onPress={() => onChange(item.value)}
              style={[s.choice, selected && s.selected, disabled && s.disabled]}
            >
              <Text style={[s.label, selected && s.selectedText]}>{item.label}</Text>
            </MotionPressable>
          );
        })}
      </View>
    </View>
  );
}
export function Feedback({ error, success }) {
  if (!error && !success) return null;
  return (
    <Text accessibilityRole="alert" style={error ? s.error : s.body}>
      {error || success}
    </Text>
  );
}
export function LoadState({ loading, error, reload, empty, children }) {
  if (loading)
    return (
      <View style={s.card}>
        <ActivityIndicator color={colors.brand} accessibilityLabel="Loading marketplace data" />
      </View>
    );
  if (error)
    return (
      <View style={s.card}>
        <Feedback error={error} />
        <Action onPress={reload} secondary>
          Try again
        </Action>
      </View>
    );
  if (empty)
    return (
      <View style={s.card}>
        <Text style={s.body}>{empty}</Text>
      </View>
    );
  return children;
}
export function Pager({ meta, page, onPage, loading }) {
  if (!meta) return null;
  return (
    <View style={s.row}>
      <Action secondary disabled={loading || page <= 1} onPress={() => onPage(page - 1)}>
        Previous
      </Action>
      <Text style={s.small}>
        Page {page} of {Math.max(meta.pages || 1, 1)} · {meta.total || 0} results
      </Text>
      <Action
        secondary
        disabled={loading || page >= (meta.pages || 1)}
        onPress={() => onPage(page + 1)}
      >
        Next
      </Action>
    </View>
  );
}
export function Screen({ title, subtitle, children }) {
  const router = useRouter();
  const { user } = useUser();
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
        <View style={s.nav}>
          <Action
            secondary
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace(user?.isShowcase ? "/marketplace" : "/home")
            }
          >
            Back
          </Action>
          <Action secondary onPress={() => router.push("/marketplace")}>
            Marketplace
          </Action>
          <Action secondary onPress={() => router.push("/workspace")}>
            Agency workspace
          </Action>
          {!user?.isShowcase ? (
            <Action secondary onPress={() => router.push("/account")}>
              Account security
            </Action>
          ) : null}
        </View>
        <View style={{ gap: 10 }}>
          <Text accessibilityRole="header" style={s.title}>
            {title}
          </Text>
          {subtitle ? <Text style={s.body}>{subtitle}</Text> : null}
        </View>
        <ShowcaseBar />
        {demoMode ? (
          <View style={s.notice}>
            <Text style={s.heading}>Connect to the marketplace</Text>
            <Text style={s.body}>
              Connect to access agency accounts, property listings and inquiries. You can continue
              browsing the offline catalog.
            </Text>
            <Action secondary onPress={() => router.replace("/home")}>
              Browse properties
            </Action>
          </View>
        ) : (
          children
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
export function listingPrice(listing) {
  try {
    const currency = listing.currency;
    const formatter = new Intl.NumberFormat("en", { style: "currency", currency });
    const digits = formatter.resolvedOptions().maximumFractionDigits;
    return `${formatter.format(listing.price / 10 ** digits)}${listing.offerType === "rent" ? ` / ${listing.rentPeriod}` : ""}`;
  } catch {
    return `${listing.price} minor units ${listing.currency}`;
  }
}
