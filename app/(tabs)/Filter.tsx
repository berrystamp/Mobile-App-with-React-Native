import {
    normalizeDesignListResponse,
    STANDARD_DESIGN_CATEGORIES,
    STANDARD_PRODUCT_CATEGORIES,
} from "@/lib/designs";
import {
    defaultSearchFilters,
    getSearchFilters,
    setSearchFilters,
} from "@/lib/localStorage";
import ApiService from "@/services/apiClient";
import { Ionicons } from "@expo/vector-icons";
import Slider from "@react-native-community/slider";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    useColorScheme,
} from "react-native";

const sortOptions = ["Recently added", "Low Price", "High Price"];

const FilterScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";

  // --- State ---
  const [selectedProductCategories, setSelectedProductCategories] = useState<
    string[]
  >([]);
  const [selectedDesignCategories, setSelectedDesignCategories] = useState<
    string[]
  >([]);
  const [productCategories, setProductCategories] = useState<string[]>(STANDARD_PRODUCT_CATEGORIES);
  const [designCategories, setDesignCategories] = useState<string[]>(STANDARD_DESIGN_CATEGORIES);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 9000]);
  const [sortBy, setSortBy] = useState("Recently added");

  // --- Theme ---
  const theme = useMemo(
    () => ({
      background: isDark ? '#121212' : '#FFFFFF',
      card: isDark ? '#181818' : '#FFFFFF',
      text: isDark ? '#FFFFFF' : '#222222',
      subtext: isDark ? '#B0B0B0' : '#3E2F8A',
      border: isDark ? '#2A2A2A' : '#ECECF2',
      chipBg: isDark ? '#241F45' : '#3E2F8A',
      chipText: '#fff',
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

  // --- Data Loading ---
  useEffect(() => {
    const loadState = async () => {
      try {
        const [filters, designResponse] = await Promise.all([
          getSearchFilters(),
          ApiService.getDesigns({ size: 40 }).catch(() => null),
        ]);

        const designs = normalizeDesignListResponse(designResponse);

        // Merge standard product categories with any non-empty mock categories from API
        const dynamicProductCategories = designs
          .flatMap((design) =>
            design.mocks.map((mock) => mock.category),
          )
          .filter((category): category is string => Boolean(category));
        const mergedProductCategories = Array.from(
          new Set([...STANDARD_PRODUCT_CATEGORIES, ...dynamicProductCategories]),
        );

        const dynamicDesignCategories = designs
          .flatMap((design) => design.categories || [])
          .filter(Boolean);
        const mergedDesignCategories = Array.from(
          new Set([...STANDARD_DESIGN_CATEGORIES, ...dynamicDesignCategories]),
        );

        // Set state from local storage filters
        setSelectedProductCategories(filters.productCategories || []);
        setSelectedDesignCategories(filters.designCategories || []);
        setPriceRange(filters.priceRange || [0, 9000]);
        setSortBy(filters.sortBy || "Recently added");

        // Set categories
        setProductCategories(mergedProductCategories);
        setDesignCategories(mergedDesignCategories);
      } catch (error) {
        console.error("Failed to load filter options", error);
      }
    };

    loadState();
  }, []);

  // --- Handlers ---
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

  // Toggle selection for categories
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

  // --- Render Helpers ---
  const renderChip = (label: string, active: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      activeOpacity={0.7}
      style={[
        styles.chip,
        {
          backgroundColor: active
            ? theme.chipBg
            : isDark
              ? "#1C1C1C"
              : "#F8F8FC",
          borderColor: active ? "transparent" : theme.border,
        },
      ]}
    >
      <Text
        style={[
          styles.chipText,
          { color: active ? theme.chipText : theme.subtext },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.topIconButton}
        >
          <Ionicons name="arrow-back" size={20} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.topTitle, { color: theme.text }]}>Filters</Text>
        <TouchableOpacity onPress={handleClear} style={styles.topTextButton}>
          <Text style={styles.clearText}>Clear all</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Product Categories */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Product Categories
            </Text>
            <TouchableOpacity
              style={styles.viewAllButton}
              onPress={() => router.push("/filter-product-category")}
            >
              <Text style={[styles.viewAllText, { color: theme.text }]}>
                View All
              </Text>
              <Ionicons name="chevron-forward" size={16} color={theme.text} />
            </TouchableOpacity>
          </View>
          <View style={{ gap: 2 }}>
            {productCategories.map((item) => {
              const active = selectedProductCategories.includes(item);
              return (
                <TouchableOpacity
                  key={item}
                  onPress={() =>
                    toggleSelection(
                      item,
                      selectedProductCategories,
                      setSelectedProductCategories,
                    )
                  }
                  activeOpacity={0.7}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingVertical: 10,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      color: theme.text,
                      fontWeight: active ? "600" : "400",
                    }}
                  >
                    {item}
                  </Text>
                  <View
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 4,
                      borderWidth: 1.5,
                      borderColor: active ? "#4B3A99" : theme.border,
                      backgroundColor: active ? "#4B3A99" : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {active ? (
                      <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Design Categories */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Design Categories
            </Text>
            <TouchableOpacity
              style={styles.viewAllButton}
              onPress={() => router.push("/filter-design-category")}
            >
              <Text style={[styles.viewAllText, { color: theme.text }]}>
                View All
              </Text>
              <Ionicons name="chevron-forward" size={16} color={theme.text} />
            </TouchableOpacity>
          </View>
          <View style={[styles.chipRow, { flexWrap: "wrap" }]}>
            {designCategories
              .slice(0, 9)
              .map((item) =>
                renderChip(item, selectedDesignCategories.includes(item), () =>
                  toggleSelection(
                    item,
                    selectedDesignCategories,
                    setSelectedDesignCategories,
                  ),
                ),
              )}
          </View>
        </View>

        {/* Price Range */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Price Range
            </Text>
            <Text style={[styles.rangeText, { color: theme.text }]}>
              ₦{priceRange[0].toLocaleString()} - ₦
              {priceRange[1].toLocaleString()}
            </Text>
          </View>
          <View style={styles.priceInputs}>
            {(["min", "max"] as const).map((bound) => (
              <View
                key={bound}
                style={[
                  styles.priceInputWrap,
                  {
                    borderColor: theme.border,
                    backgroundColor: isDark ? "#1C1C1C" : "#F8F8FC",
                  },
                ]}
              >
                <Text
                  style={[styles.priceInputLabel, { color: theme.subtext }]}
                >
                  {bound === "min" ? "Min" : "Max"}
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
            maximumTrackTintColor={isDark ? "#343434" : "#E1E1E8"}
            thumbTintColor="#4B3A99"
          />
        </View>

        {/* Sort By */}
        <View style={styles.section}>
          <Text
            style={[
              styles.sectionTitle,
              { color: theme.text, marginBottom: 14 },
            ]}
          >
            Sort By
          </Text>
          <View style={styles.sortRow}>
            {sortOptions.map((option) => {
              const isSelected = sortBy === option;
              return (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.sortChip,
                    {
                      backgroundColor: isSelected
                        ? theme.chipBg
                        : isDark
                          ? "#1B1B1B"
                          : "#F7F7FC",
                      borderColor: isSelected ? "transparent" : theme.border,
                    },
                  ]}
                  onPress={() => setSortBy(option)}
                >
                  <Text
                    style={[
                      styles.sortChipText,
                      { color: isSelected ? theme.chipText : theme.subtext },
                    ]}
                  >
                    {option}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, { backgroundColor: theme.background, paddingBottom: Math.max(insets.bottom, 24) + 16 }]}>
        <TouchableOpacity style={styles.applyButton} onPress={handleApply}>
          <Text style={styles.applyText}>Apply</Text>
        </TouchableOpacity>
      </View>
    </View>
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
    paddingTop: 54,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  topIconButton: {
    width: 28,
    height: 28,
    justifyContent: "center",
  },
  topTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  topTextButton: {
    minWidth: 40,
    alignItems: "flex-end",
  },
  clearText: {
    fontSize: 14,
    color: "#4B3A99",
    fontWeight: "500",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 120,
  },
  section: {
    marginBottom: 26,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "500",
  },
  viewAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: "500",
  },
  chipRow: {
    gap: 8,
    paddingRight: 16,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 11,
    fontWeight: "500",
  },
  rangeText: {
    fontSize: 12,
    fontWeight: "500",
  },
  priceInputs: { flexDirection: "row", gap: 10, marginBottom: 12 },
  priceInputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  priceInputLabel: { fontSize: 12, marginRight: 6 },
  priceInput: { flex: 1, minHeight: 40, fontSize: 14 },
  sortRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  sortChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  sortChipText: {
    fontSize: 12,
    fontWeight: "500",
  },
  footer: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    paddingTop: 8,
  },
  applyButton: {
    backgroundColor: "#4B3A99",
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  applyText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
});

export default FilterScreen;
