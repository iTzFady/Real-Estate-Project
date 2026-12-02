import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import { useCatalog } from "@/hooks/useCatalog";
import { colors } from "@/theme/tokens";
import { fonts } from "@/theme/fonts";
export default function CatalogSelect({ kind, label, value, onSelect }) {
  const [search, setSearch] = useState(""),
    [query, setQuery] = useState(""),
    [selected, setSelected] = useState(null);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const { items, loading, error, more, loadMore, refresh } = useCatalog(kind, query);
  const data =
    selected && !items.some((item) => item._id === selected._id) ? [selected, ...items] : items;
  return (
    <View style={s.group}>
      <Text style={s.label}>{label}</Text>
      <Dropdown
        style={s.dropdown}
        search
        mode="modal"
        accessibilityLabel={`Choose ${label.toLowerCase()}`}
        data={data}
        labelField="name"
        valueField="_id"
        value={value}
        searchPlaceholder={`Search ${label.toLowerCase()}...`}
        placeholder={`Choose ${label.toLowerCase()}`}
        onChangeText={setSearch}
        onChange={(item) => {
          setSelected(item);
          onSelect(item);
        }}
        placeholderStyle={s.placeholder}
        selectedTextStyle={s.selected}
        itemTextStyle={s.selected}
        flatListProps={{
          onEndReached: () => {
            if (more && !loading) loadMore();
          },
          onEndReachedThreshold: 0.2,
          ListFooterComponent: loading ? (
            <ActivityIndicator color={colors.brand} style={{ padding: 16 }} />
          ) : null,
        }}
      />
      {error ? (
        <Pressable accessibilityRole="button" onPress={refresh}>
          <Text style={s.error}>Unable to load options. Tap to retry.</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
const s = StyleSheet.create({
  group: { paddingTop: 20, gap: 10 },
  label: { fontFamily: fonts.medium, fontSize: 12, color: colors.ink },
  dropdown: {
    height: 54,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
  },
  placeholder: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  selected: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink },
  error: { fontFamily: fonts.regular, color: colors.danger, fontSize: 12, padding: 8 },
});
