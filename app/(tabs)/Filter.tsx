import {
    defaultSearchFilters,
    getCachedCategories,
    getSearchFilters,
    setSearchFilters,
} from "@/lib/localStorage";
import { syncCategoriesInBackground } from "@/lib/syncCache";
import { Ionicons } from "@expo/vector-icons";
import Slider from "@react-native-community/slider";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    useColorScheme,
} from "react-native";

const sortOptions = [
  { label: "Recently added", icon: "time-outline" as const },
  { label: "Low Price", icon: "arrow-down-outline" as const },
  { label: "High Price", icon: "arrow-up-outline" as const },
];

const FilterScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";

  const [selectedProductCategories, setSelectedProductCategories] = useState<string[]>([]);
  const [selectedDesignCategories, setSelectedDesignCategories] = useState<string[]>([]);
  const [productCategories, setProductCategories] = useState<string[]>([]);
  const [designCategories, setDesignCategories] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 9000]);
  const [sortBy, setSortBy] = useState("Recently added");

  const theme = useMemo(
    () => ({
      background: isDark ? "#0F0F13" : "#F6F6FA",
      card: isDark ? "#191920" : "#FFFFFF",
      surfaceMuted: isDark ? "#23232C" : "#F2F0F9",
      text: isDark ? "#F5F5F7" : "#1D1B27",
      subtext: isDark ? "#A4A0B5" : "#6D6882",
      accent: "#4B3A99",
      accentSoft: isDark ? "#2C2459" : "#EFEAFF",
      border: isDark ? "#2A2A35" : "#E8E5F2",
      chipText: "#FFFFFF",
    }),
    [isDark],
  );

  useFocusEffect(
    useCallback(() => {
      getSearchFilters()
        .then((filters) => {
          setSelectedProductCategories(filters.productCategories || []);
          setSelectedDesignCategories(filters.designCategories || []);
          setPriceRange(filters.priceRange || [0, 9000]);
          setSortBy(filters.sortBy || "Recently added");
        })
        .catch(() => {});
    }, []),
  );

  useEffect(() => {
    let active = true;
    const loadState = async () => {
      try {
        const [filters, cached] = await Promise.all([
          getSearchFilters(),
          getCachedCategories(),
        ]);
        if (!active) return;

        setSelectedProductCategories(filters.productCategories || []);
        setSelectedDesignCategories(filters.designCategories || []);
        setPriceRange(filters.priceRange || [0, 9000]);
        setSortBy(filters.sortBy || "Recently added");

        if (cached.productCategories.length) setProductCategories(cached.productCategories);
        if (cached.designCategories.length) setDesignCategories(cached.designCategories);

        // Background sync
        syncCategoriesInBackground()
          .then((fresh) => {
            if (!active) return;
            if (fresh.productCategories.length) setProductCategories(fresh.productCategories);
            if (fresh.designCategories.length) setDesignCategories(fresh.designCategories);
          })
          .catch(() => {});
      } catch (error) {
        console.error("Failed to load filter options", error);
      }
    };

    loadState();
    return () => {
      active = false;
    };
  }, []);

  const handleApply = async () => {
    await setSearchFilters({
      productCategories: selectedProductCategories,
      designCategories: selectedDesignCategories,
      priceRange:
        priceRange[0] > priceRange[1]
          ? ([priceRange[1], priceRange[0]] as [number, number])
          : priceRange,
      sortBy,
    });
    router.back();
  };

  const handleClear = async () => {
    setSelectedProductCategories([]);
    setSelectedDesignCategories([]);
    setPriceRange(defaultSearchFilters.priceRange || [0, 9000]);
    setSortBy(defaultSearchFilters.sortBy || "Recently added");
    await setSearchFilters(defaultSearchFilters);
  };

  const toggleSelection = (
    category: string,
    selectedList: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
  ) => {
    if (selectedList.includes(category)) {
      setList(selectedList.filter((item) => item !== category));
    } else {
      setList([...selectedList, category]);
    }
  };

  const visibleProductCategories = useMemo(
    () =>
      Array.from(new Set([...selectedProductCategories, ...productCategories.slice(0, 8)])),
    [productCategories, selectedProductCategories],
  );

  const visibleDesignCategories = useMemo(
    () =>
      Array.from(new Set([...selectedDesignCategories, ...designCategories.slice(0, 9)])),
    [designCategories, selectedDesignCategories],
  );

  const activeFilterCount =
    selectedProductCategories.length +
    selectedDesignCategories.length +
    (priceRange[0] > 0 || priceRange[1] < 9000 ? 1 : 0) +
    (sortBy !== "Recently added" ? 1 : 0);

  const renderChip = (label: string, active: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      activeOpacity={0.75}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.accent : theme.surfaceMuted,
          borderColor: active ? theme.accent : theme.border,
        },
      ]}
    >
      {active ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
      <Text
        style={[
          styles.chipText,
          { color: active ? theme.chipText : theme.text },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Header */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, 12) + 8,
            backgroundColor: theme.card,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.topIconButton, { backgroundColor: theme.surfaceMuted }]}
        >
          <Ionicons name="arrow-back" size={18} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.topTitle, { color: theme.text }]}>Filters</Text>
        <TouchableOpacity
          onPress={handleClear}
          disabled={activeFilterCount === 0}
          style={[styles.topTextButton, { opacity: activeFilterCount === 0 ? 0.45 : 1 }]}
        >
          <Text style={[styles.clearText, { color: theme.accent }]}>Clear all</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Product Categories */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Product Categories</Text>
              {selectedProductCategories.length > 0 ? (
                <View style={[styles.countBadge, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.countBadgeText, { color: theme.accent }]}>
                    {selectedProductCategories.length}
                  </Text>
                </View>
              ) : null}
            </View>
            <TouchableOpacity
              style={styles.viewAllButton}
              onPress={() => router.push("/filter-product-category")}
            >
              <Text style={[styles.viewAllText, { color: theme.accent }]}>View All</Text>
              <Ionicons name="chevron-forward" size={15} color={theme.accent} />
            </TouchableOpacity>
          </View>
          <View style={styles.chipWrap}>
            {visibleProductCategories.map((item) =>
              renderChip(item, selectedProductCategories.includes(item), () =>
                toggleSelection(item, selectedProductCategories, setSelectedProductCategories),
              ),
            )}
          </View>
        </View>

        {/* Design Categories */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Design Categories</Text>
              {selectedDesignCategories.length > 0 ? (
                <View style={[styles.countBadge, { backgroundColor: theme.accentSoft }]}>
                  <Text style={[styles.countBadgeText, { color: theme.accent }]}>
                    {selectedDesignCategories.length}
                  </Text>
                </View>
              ) : null}
            </View>
            <TouchableOpacity
              style={styles.viewAllButton}
              onPress={() => router.push("/filter-design-category")}
            >
              <Text style={[styles.viewAllText, { color: theme.accent }]}>View All</Text>
              <Ionicons name="chevron-forward" size={15} color={theme.accent} />
            </TouchableOpacity>
          </View>
          <View style={styles.chipWrap}>
            {visibleDesignCategories.map((item) =>
              renderChip(item, selectedDesignCategories.includes(item), () =>
                toggleSelection(item, selectedDesignCategories, setSelectedDesignCategories),
              ),
            )}
          </View>
        </View>

        {/* Price Range */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Price Range</Text>
            <View style={[styles.rangePill, { backgroundColor: theme.accentSoft }]}>
              <Text style={[styles.rangeText, { color: theme.accent }]}>
                ₦{priceRange[0].toLocaleString()} – ₦{priceRange[1].toLocaleString()}
              </Text>
            </View>
          </View>
          <View style={styles.priceInputs}>
            {(["min", "max"] as const).map((bound) => (
              <View
                key={bound}
                style={[
                  styles.priceInputWrap,
                  {
                    borderColor: theme.border,
                    backgroundColor: theme.surfaceMuted,
                  },
                ]}
              >
                <Text style={[styles.priceInputLabel, { color: theme.subtext }]}>
                  {bound === "min" ? "Min ₦" : "Max ₦"}
                </Text>
                <TextInput
                  value={String(priceRange[bound === "min" ? 0 : 1])}
                  onChangeText={(value) => {
                    const parsed = Number(value.replace(/[^0-9]/g, "")) || 0;
                    setPriceRange((current) =>
                      bound === "min" ? [parsed, current[1]] : [current[0], parsed],
                    );
                  }}
                  onEndEditing={() =>
                    setPriceRange((current) =>
                      current[0] > current[1] ? [current[1], current[0]] : current,
                    )
                  }
                  keyboardType="number-pad"
                  selectTextOnFocus
                  style={[styles.priceInput, { color: theme.text }]}
                />
              </View>
            ))}
          </View>
          <Slider
            minimumValue={0}
            maximumValue={10000}
            step={500}
            value={priceRange[1]}
            onValueChange={(value) =>
              setPriceRange((current) => [
                current[0],
                Math.max(current[0], Math.round(value)),
              ])
            }
            minimumTrackTintColor="#4B3A99"
            maximumTrackTintColor={isDark ? "#343442" : "#DFDCEB"}
            thumbTintColor="#4B3A99"
          />
          <View style={styles.sliderLabels}>
            <Text style={[styles.sliderLabel, { color: theme.subtext }]}>₦0</Text>
            <Text style={[styles.sliderLabel, { color: theme.subtext }]}>₦10,000</Text>
          </View>
        </View>

        {/* Sort By */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 12 }]}>Sort By</Text>
          <View style={styles.sortRow}>
            {sortOptions.map((option) => {
              const isSelected = sortBy === option.label;
              return (
                <TouchableOpacity
                  key={option.label}
                  style={[
                    styles.sortChip,
                    {
                      backgroundColor: isSelected ? theme.accent : theme.surfaceMuted,
                      borderColor: isSelected ? theme.accent : theme.border,
                    },
                  ]}
                  onPress={() => setSortBy(option.label)}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={option.icon}
                    size={15}
                    color={isSelected ? "#FFFFFF" : theme.subtext}
                  />
                  <Text
                    style={[
                      styles.sortChipText,
                      { color: isSelected ? theme.chipText : theme.text },
                    ]}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Footer */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: theme.card,
            borderTopColor: theme.border,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.resetButton, { borderColor: theme.border, backgroundColor: theme.surfaceMuted }]}
          onPress={handleClear}
        >
          <Text style={[styles.resetText, { color: theme.text }]}>Reset</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.applyButton} onPress={handleApply}>
          <Text style={styles.applyText}>
            {activeFilterCount > 0 ? `Apply Filters (${activeFilterCount})` : "Apply Filters"}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  topTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  topTextButton: {
    minWidth: 64,
    alignItems: "flex-end",
  },
  clearText: {
    fontSize: 14,
    fontWeight: "600",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 14,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  countBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  viewAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: "600",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "500",
  },
  rangePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  rangeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  priceInputs: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  priceInputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  priceInputLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginRight: 6,
  },
  priceInput: {
    flex: 1,
    minHeight: 42,
    fontSize: 14,
    fontWeight: "600",
  },
  sliderLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 2,
  },
  sliderLabel: {
    fontSize: 11,
    fontWeight: "500",
  },
  sortRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  sortChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  sortChipText: {
    fontSize: 13,
    fontWeight: "600",
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  resetButton: {
    height: 48,
    paddingHorizontal: 20,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  resetText: {
    fontSize: 14,
    fontWeight: "600",
  },
  applyButton: {
    flex: 1,
    backgroundColor: "#4B3A99",
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  applyText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});

export default FilterScreen;
