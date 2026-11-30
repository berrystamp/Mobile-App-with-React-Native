import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useColorScheme,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppAlert } from "@/components/common/AppAlert";
import PrintPreferencesModal, {
  PrintPreferencesResult,
} from "@/components/PrintPreferencesModal";
import { formatNaira } from "@/lib/currency";
import { normalizeDesignListResponse } from "@/lib/designs";
import { upsertLocalConversation } from "@/lib/localConversations";
import {
  addRecentDesign,
  getCartItems,
  saveCartItems,
} from "@/lib/localStorage";
import {
  getPrintPreferences,
  savePrintPreferences,
} from "@/lib/printPreferences";
import ApiService from "@/services/apiClient";
import { isCustomerRole, useAuthStore } from "@/store/authStore";
import type { Design } from "@/types";

type CartItemType = {
  id: string;
  designId: string;
  mockId: string;
  name: string;
  price: number;
  quantity: number;
  imageSource: any;
  imageUrl?: string;
  colour: string;
  size: string;
  variantText: string;
  checked: boolean;
  designerId?: number;
  designerName?: string;
  printerId?: number;
  printerName?: string;
  isLocked?: boolean;
  printingType?: string;
  budget?: string;
  deliveryDate?: string;
  deliveryAddress?: string;
  pickupAddress?: string;
  itemAvailability?: string;
  hasOwnItem?: boolean;
};

type PreferenceErrors = {
  estimatedAmount?: string;
  deliveryDate?: string;
  deliveryAddress?: string;
  hasOwnItem?: string;
  pickupAddress?: string;
};

export default function CartScreen() {
  const router = useRouter();
  const { openPrintPrefs } = useLocalSearchParams<{
    openPrintPrefs?: string;
  }>();
  const isDark = useColorScheme() === "dark";
  const role = useAuthStore((state) => state.role);
  const { show: showAlert, element: alertElement } = useAppAlert();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const CARD_WIDTH = Math.max(136, (screenWidth - 48) / 2);
  const [fillMap, setFillMap] = useState<Record<string, boolean>>({});
  const bottomNavHeight = 60 + Math.max(insets.bottom, Platform.OS === "ios" ? 12 : 8);

  const [isLoading, setIsLoading] = useState(true);
  const [cartItems, setCartItems] = useState<CartItemType[]>([]);
  const [cartTab, setCartTab] = useState<"designated" | "select">("designated");
  const [recentDesigns, setRecentDesigns] = useState<Design[]>([]);
  const [isPrefModalVisible, setPrefModalVisible] = useState(false);
  const [isConfirmVisible, setConfirmVisible] = useState(false);
  const [estimatedAmount, setEstimatedAmount] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const [hasOwnItem, setHasOwnItem] = useState<boolean | null>(null);
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [prefErrors, setPrefErrors] = useState<PreferenceErrors>({});
  const [showPrintModal, setShowPrintModal] = useState(false);

  const isLockedItem = useCallback(
    (item: CartItemType) => Boolean(item.isLocked || item.printerId),
    [],
  );

  const fetchCartData = useCallback(async () => {
    if (!isCustomerRole(role)) {
      router.replace("/manage-order");
      return;
    }

    try {
      // 1. Hydrate cached cart items immediately so the UI renders without waiting
      const cached = await getCartItems();
      if (cached.length > 0) {
        setCartItems(cached);
        setIsLoading(false);
      }

      const [response, storedPreferences] = await Promise.all([
        ApiService.getCartItems(),
        getPrintPreferences(),
      ]);

      setEstimatedAmount(storedPreferences.estimatedAmount);
      setDeliveryDate(storedPreferences.deliveryDate);
      setDeliveryAddress(storedPreferences.deliveryAddress);
      setPickupAddress(storedPreferences.pickupAddress);
      setHasOwnItem(
        typeof storedPreferences.hasOwnItem === "boolean"
          ? storedPreferences.hasOwnItem
          : null,
      );

      const data = response?.responseBody || response?.data || response || [];
      const list = Array.isArray(data) ? data : [];

      const toAbsUrl = (rawPath?: string) => {
        if (!rawPath) return "";
        if (rawPath.startsWith("http")) return rawPath;
        return `https://berrystamp-backend-production.up.railway.app/${rawPath.replace(/^\/+/, "")}`;
      };

      const formattedItems = await Promise.all(
        list.map(async (item: any) => {
          const variants = [];
          if (item.size) variants.push(item.size);
          if (item.colour) variants.push(item.colour);

          let designObj: any = item.design || null;
          const designIdToFetch = item.designId || item.design?.id;
          if (designIdToFetch) {
            try {
              const fetched = await ApiService.getDesigner(designIdToFetch);
              designObj = fetched?.responseBody || fetched?.data || fetched || designObj;
            } catch (err) {
              console.warn("Failed to fetch design for cart item", item.id, err);
            }
          }

          const designerProfile = designObj?.designer || designObj?.profile || item.design?.designer || item.design?.profile;
          const printerProfile = designObj?.printer || item.design?.printer || item.printer;
          const resolvedDesignerId = Number(designerProfile?.id || 0) || undefined;
          const resolvedDesignerName =
            designerProfile?.name ||
            designerProfile?.userName ||
            designerProfile?.username ||
            "Berrystamp Artist";
          const resolvedPrinterId =
            Number(
              printerProfile?.id ||
                printerProfile?.profileId ||
                designObj?.printerId ||
                designObj?.assignedPrinterId ||
                item.design?.printerId ||
                item.printerId ||
                0,
            ) || undefined;
          const resolvedPrinterName =
            printerProfile?.name ||
            printerProfile?.userName ||
            designObj?.printerName ||
            item.printerName ||
            undefined;
          const locked = Boolean(
            resolvedPrinterId ||
              designObj?.openForCustomization === false ||
              designObj?.locked ||
              designObj?.assignedPrinterOnly ||
              item.design?.openForCustomization === false ||
              item.design?.locked ||
              item.openForCustomization === false ||
              item.locked ||
              item.isLocked,
          );

          const resolvedImageUrl = toAbsUrl(
            item.mock?.image?.url ||
              item.mock?.imageUrl ||
              designObj?.imageUrlFront ||
              designObj?.coverImage?.url ||
              item.design?.imageUrlFront ||
              item.design?.imagePath ||
              "",
          );

          return {
            id: String(item.id),
            designId: String(designIdToFetch || ""),
            mockId: String(item.mock?.id || ""),
            name:
              designObj?.name ||
              designObj?.title ||
              item.design?.title ||
              item.design?.name ||
              item.mock?.name ||
              "Custom Design",
            price: Number(
              item.amount || item.mock?.price || designObj?.amount || item.design?.amount || 0,
            ),
            quantity: Number(item.quantity || 1),
            colour: item.colour || "",
            size: item.size || "",
            variantText: variants.join(", ") || "No specification",
            imageSource: resolvedImageUrl
              ? { uri: resolvedImageUrl }
              : require("@/assets/images/item1.png"),
            imageUrl: resolvedImageUrl,
            checked: true,
            designerId: resolvedDesignerId,
            designerName: resolvedDesignerName,
            printerId: resolvedPrinterId,
            printerName: resolvedPrinterName,
            isLocked: locked,
            printingType: item.printingType || item.printType || "",
            budget: item.budget || "",
            deliveryDate: item.deliveryDate || "",
            deliveryAddress: item.deliveryAddress || "",
            pickupAddress: item.pickupAddress || "",
            itemAvailability: item.itemAvailability || "",
            hasOwnItem:
              typeof item.hasOwnItem === "boolean"
                ? item.hasOwnItem
                : undefined,
          } satisfies CartItemType;
        }),
      );

      await saveCartItems(formattedItems);
      setCartItems(formattedItems);

      // Match berrystamp.com tab priority: Open Printing first, then Locked Printing
      const hasLocked = formattedItems.some((i) => Boolean(i.isLocked || i.printerId));
      const hasOpen = formattedItems.some((i) => !i.isLocked && !i.printerId);
      if (hasOpen) {
        setCartTab("select");
      } else if (hasLocked) {
        setCartTab("designated");
      }

      const recentResponse = await ApiService.getRecentDesigns(4);
      const nextRecent = normalizeDesignListResponse(recentResponse).slice(0, 4);
      setRecentDesigns(nextRecent);

      const prefetchUrls = [
        ...formattedItems.map((i) => i.imageUrl),
        ...nextRecent.flatMap((d) => [d.imagePath, ...d.mocks.slice(0, 2).map((m) => m.imagePath)]),
      ].filter((u): u is string => Boolean(u && u.startsWith("http")));
      if (prefetchUrls.length > 0) {
        Image.prefetch(Array.from(new Set(prefetchUrls)), "memory-disk").catch(() => {});
      }
    } catch (error) {
      console.error("Error fetching cart:", error);
      const cachedItems = await getCartItems();
      setCartItems(cachedItems.length > 0 ? cachedItems : []);
    } finally {
      setIsLoading(false);
    }
  }, [role, router]);

  useFocusEffect(
    useCallback(() => {
      void fetchCartData();
    }, [fetchCartData]),
  );

  useEffect(() => {
    if (!isLoading) void saveCartItems(cartItems);
  }, [cartItems, isLoading]);

  useFocusEffect(
    useCallback(() => {
      if (!isLoading && openPrintPrefs === "1" && cartItems.length > 0) {
        setShowPrintModal(true);
        router.setParams({ openPrintPrefs: undefined });
      }
    }, [cartItems.length, isLoading, openPrintPrefs, router]),
  );

  const designCost = useMemo(
    () =>
      cartItems.reduce(
        (sum, item) =>
          item.checked &&
          (cartTab === "designated" ? isLockedItem(item) : !isLockedItem(item))
            ? sum + item.price * item.quantity
            : sum,
        0,
      ),
    [cartItems, cartTab, isLockedItem],
  );

  const selectedItems = useMemo(
    () =>
      cartItems.filter(
        (item) =>
          item.checked &&
          (cartTab === "designated" ? isLockedItem(item) : !isLockedItem(item)),
      ),
    [cartItems, cartTab, isLockedItem],
  );

  const visibleCartItems = useMemo(
    () =>
      cartItems.filter((item) =>
        cartTab === "designated" ? isLockedItem(item) : !isLockedItem(item),
      ),
    [cartItems, cartTab, isLockedItem],
  );

  // Counts per tab (for tab badges)
  const lockedCount = useMemo(
    () => cartItems.filter((i) => isLockedItem(i)).length,
    [cartItems, isLockedItem],
  );
  const openCount = useMemo(
    () => cartItems.filter((i) => !isLockedItem(i)).length,
    [cartItems, isLockedItem],
  );

  const handleQuantityChange = (id: string, delta: number) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, item.quantity + delta) }
          : item,
      ),
    );
  };

  const handleCheckboxChange = (id: string) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item,
      ),
    );
  };

  const removeItem = async (id: string) => {
    const updatedItems = cartItems.filter((item) => item.id !== id);
    setCartItems(updatedItems);
    await saveCartItems(updatedItems);
    try {
      await ApiService.removeFromCart(id);
    } catch (err) {
      console.error("Failed to remove item from backend:", err);
    }
  };

  const allVisibleSelected =
    visibleCartItems.length > 0 && visibleCartItems.every((item) => item.checked);

  const handleToggleSelectAllVisible = () => {
    const visibleIds = new Set(visibleCartItems.map((i) => i.id));
    const nextChecked = !allVisibleSelected;
    setCartItems((prev) =>
      prev.map((item) =>
        visibleIds.has(item.id) ? { ...item, checked: nextChecked } : item,
      ),
    );
  };

  const handleRemoveAllVisible = async () => {
    if (visibleCartItems.length === 0) return;
    const removeIds = new Set(visibleCartItems.map((i) => i.id));
    const remaining = cartItems.filter((item) => !removeIds.has(item.id));
    setCartItems(remaining);
    await saveCartItems(remaining);
    await Promise.allSettled(
      visibleCartItems.map((item) =>
        ApiService.removeFromCart(String(item.id)).catch(() => {}),
      ),
    );
  };

  const onChangeDate = (event: any, selectedDate?: Date) => {
    if (selectedDate) {
      setDate(selectedDate);
      setDeliveryDate(selectedDate.toISOString().split("T")[0]);
      setShowDatePicker(false);
    }
  };

  const validatePreferences = (): boolean => {
    const errors: PreferenceErrors = {};
    if (!deliveryDate?.trim()) errors.deliveryDate = "Delivery date is required";
    if (!deliveryAddress?.trim())
      errors.deliveryAddress = "Delivery address is required";
    if (hasOwnItem === null) errors.hasOwnItem = "Please select an option";
    if (hasOwnItem && !pickupAddress?.trim())
      errors.pickupAddress = "Pickup address is required";
    setPrefErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleContinue = async () => {
    if (!validatePreferences()) return;
    await savePrintPreferences({
      estimatedAmount,
      deliveryDate,
      deliveryAddress,
      pickupAddress,
      hasOwnItem: hasOwnItem ?? false,
    });
    setPrefModalVisible(false);
  };

  const handlePrintNow = () => {
    if (selectedItems.length === 0) {
      showAlert({
        type: "warning",
        title: "No items selected",
        message: "Please select at least one item to print.",
      });
      return;
    }
    setShowPrintModal(true);
  };

  const handlePrintPreferencesContinue = async (result: PrintPreferencesResult) => {
    setShowPrintModal(false);
    const printCartItems = selectedItems.map((item) => ({
      id: item.id,
      designId: Number(item.designId),
      mockId: Number(item.mockId),
      name: item.name,
      colour: item.colour,
      size: item.size,
      quantity: item.quantity,
      price: item.price,
      imageUrl: item.imageUrl || "",
      variantText: item.variantText,
      designerName: item.designerName,
      printerId: item.printerId,
      printerName: item.printerName,
    }));

    // Locked printing items already have an attached printer — send directly without selecting a printer
    const hasLockedSelection =
      cartTab === "designated" || selectedItems.some((item) => isLockedItem(item));

    if (hasLockedSelection && selectedItems.length > 0) {
      const missingPrinter = selectedItems.find((item) => !item.printerId);
      if (missingPrinter) {
        showAlert({
          type: "error",
          title: "Printer Unavailable",
          message: `"${missingPrinter.name}" is locked, but its attached printer could not be found. Please refresh your cart and try again.`,
        });
        return;
      }

      try {
        setIsLoading(true);
        const itemsByPrinter = new Map<number, CartItemType[]>();
        selectedItems.forEach((item) => {
          const pid = Number(item.printerId);
          const group = itemsByPrinter.get(pid) || [];
          group.push(item);
          itemsByPrinter.set(pid, group);
        });

        let firstConversationId: string | undefined;
        let firstOrderRequestId: string | undefined;
        let firstPrinterId: number | undefined;
        let firstPrinterName: string | undefined;

        const parsedBudget = result.estimatedAmount
          ? Number(result.estimatedAmount)
          : NaN;

        for (const [pid, group] of itemsByPrinter.entries()) {
          const payload = group.map((item) => ({
            designId: Number(item.designId),
            colour: item.colour || "",
            quantity: Number(item.quantity) || 1,
            size: item.size || "",
            mockItemId: Number(item.mockId),
            customDesign: false,
            sourceOfItem: result.hasOwnItem ? "From Customer" : "From Printer",
            estimatedAmount:
              Number.isFinite(parsedBudget) && parsedBudget > 0
                ? parsedBudget
                : Number(item.price) * (Number(item.quantity) || 1),
            dateOfDelivery: result.dateOfDelivery || "",
            deliveryAddress: {
              name: result.deliveryAddress.name,
              address: result.deliveryAddress.name,
              latitude: result.deliveryAddress.latitude,
              longitude: result.deliveryAddress.longitude,
              country: "Nigeria",
            },
            ...(result.hasOwnItem && result.pickupAddress
              ? {
                  pickupAddress: {
                    name: result.pickupAddress.name,
                    address: result.pickupAddress.name,
                    latitude: result.pickupAddress.latitude,
                    longitude: result.pickupAddress.longitude,
                    country: "Nigeria",
                  },
                }
              : {}),
            printerId: pid,
          }));
          const res = await ApiService.createPrintOrders(payload);
          const responseBody: any[] = res?.responseBody ?? res ?? [];
          const firstOrder = Array.isArray(responseBody) ? responseBody[0] : responseBody;
          if (firstPrinterId == null) {
            firstPrinterId = pid;
            firstPrinterName = group[0]?.printerName || "Assigned Printer";
            firstConversationId = firstOrder?.conversationId ? String(firstOrder.conversationId) : undefined;
            firstOrderRequestId = firstOrder?.id ? String(firstOrder.id) : undefined;
          }
        }

        await Promise.allSettled(
          selectedItems.map((item) => ApiService.deleteCartItem(String(item.id)).catch(() => {})),
        );
        const orderedIds = new Set(selectedItems.map((i) => String(i.id)));
        const remaining = cartItems.filter((c) => !orderedIds.has(String(c.id)));
        setCartItems(remaining);
        await saveCartItems(remaining);

        router.push({
          pathname: "/(tabs)/chat",
          params: {
            ...(firstConversationId ? { conversationId: firstConversationId } : {}),
            participantId: String(firstPrinterId),
            participantName: firstPrinterName || "Assigned Printer",
            participantRole: "Printers",
            ...(firstOrderRequestId ? { orderId: firstOrderRequestId } : {}),
          },
        });
        return;
      } catch (err: any) {
        showAlert({
          type: "error",
          title: "Order Failed",
          message:
            err?.response?.data?.responseMessage ||
            err?.message ||
            "Failed to submit locked print order. Please try again.",
        });
        return;
      } finally {
        setIsLoading(false);
      }
    }

    router.push({
      pathname: "/(tabs)/select-printer",
      params: {
        cartItems: JSON.stringify(printCartItems),
        dateOfDelivery: result.dateOfDelivery,
        deliveryAddress: JSON.stringify(result.deliveryAddress),
        hasOwnItem: String(result.hasOwnItem),
        ...(result.estimatedAmount
          ? { estimatedAmount: result.estimatedAmount }
          : {}),
        ...(result.pickupAddress
          ? { pickupAddress: JSON.stringify(result.pickupAddress) }
          : {}),
      },
    });
  };

  const sendOrderToDesigners = async () => {
    setConfirmVisible(false);
    if (selectedItems.length === 0) {
      showAlert({
        type: "error",
        title: "No items selected",
        message: "Please select at least one item to send",
      });
      return;
    }

    try {
      const designerIds = new Set(
        selectedItems.map((item) => item.designerId).filter((id) => Boolean(id)),
      );

      for (const designerId of designerIds) {
        const designerItems = selectedItems.filter(
          (item) => item.designerId === designerId,
        );

        const initialMessages = [
          {
            id: `order-${designerId}-${Date.now()}`,
            type: "bundle" as const,
            text: "[Order request]",
            previewText: "[Order request]",
            author: "me" as const,
            createdAt: new Date().toISOString(),
            status: "sent" as const,
            bundle: {
              title: "Order request",
              productCount: designerItems.length,
              footerLabel:
                designerItems.length > 1
                  ? "View all product details"
                  : "View product details",
              items: designerItems.map((item) => ({
                id: item.id,
                imageUrl: item.imageUrl,
                name: item.name,
                title: item.name,
                price: item.price,
                quantity: item.quantity,
                colour: item.colour,
                color: item.colour,
                size: item.size,
                variantText: item.variantText,
                budget: estimatedAmount,
                deliveryDate,
                deliveryAddress,
                pickupAddress,
                hasOwnItem: hasOwnItem ?? undefined,
              })),
            },
          },
        ];

        await upsertLocalConversation({
          participantId: designerId,
          name: designerItems[0]?.designerName || "Designer",
          role: "Designer",
          initialMessages,
        });
      }

      await Promise.allSettled(
        selectedItems.map((item) =>
          ApiService.deleteCartItem(String(item.id)).catch(() => {}),
        ),
      );

      const orderedIds = new Set(selectedItems.map((i) => i.id));
      const remainingItems = cartItems.filter((i) => !orderedIds.has(i.id));
      await saveCartItems(remainingItems);
      setCartItems(remainingItems);

      showAlert({
        type: "success",
        title: "Order sent successfully",
        message:
          "Your order has been sent to the designer(s). They will review and get back to you.",
      });

      setTimeout(() => router.replace("/"), 2000);
    } catch (error) {
      showAlert({
        type: "error",
        title: "Failed to send order",
        message:
          error instanceof Error
            ? error.message
            : "An error occurred while sending your order",
      });
    }
  };

  // ---------- Loading ----------
  if (isLoading) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: isDark ? "#121212" : "#F9FAFB" }}
      >
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color="#3B2D85" />
        </View>
      </SafeAreaView>
    );
  }

  const totalItemCount = cartItems.length;

  return (
    <View style={{ flex: 1, backgroundColor: isDark ? "#121212" : "#F9FAFB" }}>
      {/* ================= HEADER ================= */}
      <View
        style={{
          paddingTop: insets.top,
          backgroundColor: isDark ? "#1C1C1E" : "#FFFFFF",
          borderBottomWidth: 1,
          borderBottomColor: isDark ? "#2C2C2E" : "#E8E8EC",
        }}
      >
        {/* Top row: back + title + clear */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 20,
            paddingVertical: 14,
          }}
        >
          <TouchableOpacity
            onPress={() => router.back()}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: isDark ? "#2C2C2E" : "#F2F2F5",
            }}
          >
            <Ionicons
              name="arrow-back"
              size={20}
              color={isDark ? "#FFFFFF" : "#1C1C1E"}
            />
          </TouchableOpacity>

          <View style={{ flex: 1, alignItems: "center" }}>
            <Text
              style={{
                fontSize: 17,
                fontWeight: "700",
                color: isDark ? "#FFFFFF" : "#1C1C1E",
                letterSpacing: 0.3,
              }}
            >
              Cart
            </Text>
            <Text
              style={{
                fontSize: 11,
                color: isDark ? "#8A8790" : "#8A8790",
                marginTop: 2,
              }}
            >
              {totalItemCount} {totalItemCount === 1 ? "item" : "items"}
            </Text>
          </View>

          <TouchableOpacity
            disabled={totalItemCount === 0}
            onPress={async () => {
              try {
                await ApiService.clearCart();
                setCartItems([]);
                await saveCartItems([]);
              } catch {
                showAlert({
                  type: "error",
                  title: "Unable to clear cart",
                  message: "Please try again.",
                });
              }
            }}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 8,
              opacity: totalItemCount === 0 ? 0.35 : 1,
            }}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: "600",
                color: "#EB5757",
              }}
            >
              Clear
            </Text>
          </TouchableOpacity>
        </View>

        {/* Segmented tabs */}
        {totalItemCount > 0 && (
          <View
            style={{
              flexDirection: "row",
              paddingHorizontal: 20,
              paddingBottom: 12,
              gap: 8,
            }}
          >
            {(
              [
                { key: "designated", label: "Locked Printing", count: lockedCount },
                { key: "select", label: "Open Printing", count: openCount },
              ] as const
            ).map(({ key, label, count }) => {
              const active = cartTab === key;
              return (
                <TouchableOpacity
                  key={key}
                  activeOpacity={0.8}
                  onPress={() => setCartTab(key)}
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 10,
                    alignItems: "center",
                    justifyContent: "center",
                    flexDirection: "row",
                    gap: 6,
                    backgroundColor: active
                      ? "#3B2D85"
                      : isDark
                        ? "#2C2C2E"
                        : "#F2F2F5",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "700",
                      color: active ? "#FFFFFF" : isDark ? "#D0D0D0" : "#555",
                    }}
                  >
                    {label}
                  </Text>
                  {count > 0 && (
                    <View
                      style={{
                        minWidth: 18,
                        height: 18,
                        paddingHorizontal: 5,
                        borderRadius: 9,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: active
                          ? "rgba(255,255,255,0.25)"
                          : isDark
                            ? "#3A3A3C"
                            : "#E0E0E5",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: "700",
                          color: active
                            ? "#FFFFFF"
                            : isDark
                              ? "#D0D0D0"
                              : "#555",
                        }}
                      >
                        {count}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      {/* ================= CONTENT ================= */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: cartItems.length > 0 ? bottomNavHeight + 170 : bottomNavHeight + 36,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Empty cart (no items at all) */}
        {totalItemCount === 0 && (
          <View
            style={{
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 60,
              paddingHorizontal: 24,
            }}
          >
            <View
              style={{
                width: 96,
                height: 96,
                borderRadius: 48,
                backgroundColor: isDark ? "#2C2C2E" : "#F2F2F5",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 20,
              }}
            >
              <Ionicons
                name="cart-outline"
                size={44}
                color={isDark ? "#555" : "#BDBDBD"}
              />
            </View>
            <Text
              style={{
                fontSize: 17,
                fontWeight: "700",
                color: isDark ? "#FFFFFF" : "#1C1C1E",
                marginBottom: 6,
              }}
            >
              Your cart is empty
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: isDark ? "#8A8790" : "#8A8790",
                textAlign: "center",
                marginBottom: 24,
                lineHeight: 20,
              }}
            >
              Looks like you haven't added anything yet. Explore designs to get
              started.
            </Text>
            <TouchableOpacity
              onPress={() => router.push("/")}
              style={{
                backgroundColor: "#3B2D85",
                paddingHorizontal: 24,
                paddingVertical: 13,
                borderRadius: 24,
              }}
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "700",
                  color: "#FFFFFF",
                }}
              >
                Explore designs
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Empty state for a specific tab */}
        {totalItemCount > 0 && visibleCartItems.length === 0 && (
          <View
            style={{
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 50,
              paddingHorizontal: 24,
            }}
          >
            <View
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: isDark ? "#2C2C2E" : "#F2F2F5",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 16,
              }}
            >
              <Ionicons
                name={
                  cartTab === "designated"
                    ? "lock-closed-outline"
                    : "lock-open-outline"
                }
                size={36}
                color={isDark ? "#555" : "#BDBDBD"}
              />
            </View>
            <Text
              style={{
                fontSize: 15,
                fontWeight: "700",
                color: isDark ? "#FFFFFF" : "#1C1C1E",
                marginBottom: 6,
                textAlign: "center",
              }}
            >
              No {cartTab === "designated" ? "locked" : "open"} printing items
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: isDark ? "#8A8790" : "#8A8790",
                textAlign: "center",
                lineHeight: 20,
                marginBottom: 20,
              }}
            >
              {cartTab === "designated"
                ? "Items assigned to a specific printer will appear here."
                : "Items that still need a printer will appear here."}
            </Text>
            <TouchableOpacity
              onPress={() =>
                setCartTab(cartTab === "designated" ? "select" : "designated")
              }
              style={{
                paddingHorizontal: 20,
                paddingVertical: 11,
                borderRadius: 22,
                borderWidth: 1,
                borderColor: "#3B2D85",
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "700",
                  color: "#3B2D85",
                }}
              >
                View {cartTab === "designated" ? "open" : "locked"} printing
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Cart items */}
        {visibleCartItems.map((item) => (
          <View
            key={item.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
              borderRadius: 14,
              padding: 12,
              marginBottom: 10,
              borderWidth: 1,
              borderColor: isDark ? "#2C2C2E" : "#EEE",
            }}
          >
            <TouchableOpacity
              onPress={() => handleCheckboxChange(item.id)}
              style={{ marginRight: 10 }}
            >
              {item.checked ? (
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 6,
                    backgroundColor: "#3B2D85",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                </View>
              ) : (
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 6,
                    borderWidth: 2,
                    borderColor: isDark ? "#555" : "#BDBDBD",
                  }}
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setFillMap((prev) => ({ ...prev, [String(item.id)]: !prev[String(item.id)] }))}
              style={{ position: "relative" }}
            >
              <Image
                source={item.imageSource}
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: 10,
                  backgroundColor: isDark ? "#2C2C2E" : "#F2F2F5",
                }}
                contentFit={fillMap[String(item.id)] ? "cover" : "contain"}
                cachePolicy="memory-disk"
                transition={150}
              />
              {isLockedItem(item) && (
                <View
                  style={{
                    position: "absolute",
                    top: 4,
                    left: 4,
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: isDark ? "rgba(0,0,0,0.65)" : "rgba(255,255,255,0.94)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="lock-closed" size={12} color={isDark ? "#A993FF" : "#3B2D85"} />
                </View>
              )}
            </TouchableOpacity>

            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    flex: 1,
                    fontSize: 14,
                    fontWeight: "700",
                    color: isDark ? "#FFFFFF" : "#1C1C1E",
                  }}
                >
                  {item.name}
                </Text>
                {isLockedItem(item) && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 3,
                      backgroundColor: "#EFEAFC",
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderRadius: 6,
                    }}
                  >
                    <Ionicons name="lock-closed" size={10} color="#3B2D85" />
                    <Text style={{ fontSize: 9, fontWeight: "700", color: "#3B2D85" }}>
                      Locked
                    </Text>
                  </View>
                )}
              </View>
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 11,
                  color: isDark ? "#8A8790" : "#8A8790",
                  marginTop: 2,
                }}
              >
                {item.designerName}
                {item.printerName ? ` · Printer: ${item.printerName}` : ""}
              </Text>
              {item.variantText && item.variantText !== "No specification" && (
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 11,
                    color: isDark ? "#A6A1B1" : "#666",
                    marginTop: 3,
                  }}
                >
                  {item.variantText}
                </Text>
              )}

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginTop: 8,
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "700",
                    color: "#3B2D85",
                  }}
                >
                  {formatNaira(item.price)}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <TouchableOpacity
                    onPress={() => handleQuantityChange(item.id, -1)}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 6,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: isDark ? "#2C2C2E" : "#F2F2F5",
                    }}
                  >
                    <Text
                      style={{
                        fontWeight: "700",
                        color: isDark ? "#FFFFFF" : "#333",
                        fontSize: 14,
                      }}
                    >
                      −
                    </Text>
                  </TouchableOpacity>
                  <Text
                    style={{
                      width: 20,
                      textAlign: "center",
                      fontSize: 13,
                      fontWeight: "700",
                      color: isDark ? "#FFFFFF" : "#1C1C1E",
                    }}
                  >
                    {item.quantity}
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleQuantityChange(item.id, 1)}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 6,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: isDark ? "#2C2C2E" : "#F2F2F5",
                    }}
                  >
                    <Text
                      style={{
                        fontWeight: "700",
                        color: isDark ? "#FFFFFF" : "#333",
                        fontSize: 14,
                      }}
                    >
                      +
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => removeItem(item.id)}
              style={{ paddingLeft: 8, paddingVertical: 4 }}
            >
              <Ionicons name="trash-outline" size={18} color="#EB5757" />
            </TouchableOpacity>
          </View>
        ))}

        {/* ========== EXPLORE RECENT DESIGNS ========== */}
        {recentDesigns.length > 0 && (
          <View style={{ marginTop: 24 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 14,
              }}
            >
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "700",
                  color: isDark ? "#FFFFFF" : "#1C1C1E",
                }}
              >
                Explore recent designs
              </Text>
              <TouchableOpacity onPress={() => router.push("/")}>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: "#3B2D85",
                  }}
                >
                  See all
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
              }}
            >
              {recentDesigns.map((design) => {
                const imageUri = design.imagePath?.startsWith("http")
                  ? design.imagePath
                  : design.imagePath
                    ? `https://berrystamp-backend-production.up.railway.app/${design.imagePath.replace(/^\/+/, "")}`
                    : "";
                const artistName =
                  `${design.profile.firstName} ${design.profile.lastName}`.trim() ||
                  design.profile.username;
                const mockPrices = design.mocks
                  .map((mock) => mock.price)
                  .filter((price) => price > 0);
                const lowestPrice =
                  mockPrices.length > 0
                    ? Math.min(...mockPrices)
                    : design.amount || 0;

                return (
                  <TouchableOpacity
                    key={design.id}
                    activeOpacity={0.85}
                    style={{
                      width: CARD_WIDTH,
                      marginBottom: 16,
                    }}
                    onPress={async () => {
                      await addRecentDesign(design.id);
                      router.push({
                        pathname: "/products",
                        params: { designId: String(design.id) },
                      });
                    }}
                  >
                    <View
                      style={{
                        width: "100%",
                        height: CARD_WIDTH * 1.05,
                        borderRadius: 12,
                        overflow: "hidden",
                        backgroundColor: isDark ? "#1E1E1E" : "#F2F2F5",
                        marginBottom: 8,
                      }}
                    >
                      {imageUri ? (
                        <Image
                          source={{ uri: imageUri }}
                          style={{ width: "100%", height: "100%" }}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          transition={150}
                        />
                      ) : (
                        <View
                          style={{
                            flex: 1,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Ionicons
                            name="image-outline"
                            size={28}
                            color={isDark ? "#555" : "#CCC"}
                          />
                        </View>
                      )}

                      {/* Lock badge */}
                      {Boolean(design.locked || design.printerId || design.openForCustomization === false) && (
                        <View
                          style={{
                            position: "absolute",
                            top: 8,
                            left: 8,
                            width: 26,
                            height: 26,
                            borderRadius: 13,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: isDark ? "rgba(0,0,0,0.55)" : "rgba(255,255,255,0.92)",
                          }}
                        >
                          <Ionicons
                            name="lock-closed"
                            size={13}
                            color={isDark ? "#A993FF" : "#3B2D85"}
                          />
                        </View>
                      )}

                      {/* Heart badge */}
                      <TouchableOpacity
                        onPress={(e) => e.stopPropagation()}
                        style={{
                          position: "absolute",
                          top: 8,
                          right: 8,
                          width: 26,
                          height: 26,
                          borderRadius: 13,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: "rgba(0,0,0,0.45)",
                        }}
                      >
                        <Ionicons
                          name={design.liked ? "heart" : "heart-outline"}
                          size={14}
                          color={design.liked ? "#FF3B30" : "#FFFFFF"}
                        />
                      </TouchableOpacity>
                    </View>

                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 13,
                        fontWeight: "700",
                        color: isDark ? "#FFFFFF" : "#1C1C1E",
                        marginBottom: 2,
                      }}
                    >
                      {design.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 11,
                        color: isDark ? "#8A8790" : "#8A8790",
                        marginBottom: 4,
                      }}
                    >
                      By {artistName}
                    </Text>
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "700",
                        color: isDark ? "#FFFFFF" : "#1C1C1E",
                      }}
                    >
                      {formatNaira(lowestPrice)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {/* ================= BOTTOM BAR ================= */}
      {totalItemCount > 0 && (
        <CartSummaryFooter
          isDark={isDark}
          cartTab={cartTab}
          bottomNavHeight={bottomNavHeight}
          designCost={designCost}
          selectedItems={selectedItems}
          visibleCount={visibleCartItems.length}
          allVisibleSelected={allVisibleSelected}
          onToggleSelectAll={handleToggleSelectAllVisible}
          onRemoveAll={handleRemoveAllVisible}
          onPressPrint={handlePrintNow}
          onInstantCheckoutSuccess={async () => {
            const orderedIds = new Set(selectedItems.map((i) => String(i.id)));
            const remaining = cartItems.filter((c) => !orderedIds.has(String(c.id)));
            setCartItems(remaining);
            await saveCartItems(remaining);
            await Promise.allSettled(
              selectedItems.map((i) => ApiService.removeFromCart(String(i.id)).catch(() => {})),
            );
            router.push("/(tabs)/manage-order");
          }}
        />
      )}

      {/* Modals */}
      <PrintPreferencesModal
        visible={isPrefModalVisible}
        onClose={() => setPrefModalVisible(false)}
        onContinue={() => setPrefModalVisible(false)}
      />

      <Modal
        animationType="slide"
        transparent
        visible={isConfirmVisible}
        onRequestClose={() => setConfirmVisible(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: "rgba(0,0,0,0.4)",
          }}
        >
          <View
            style={{
              paddingBottom: Platform.OS === "ios" ? 40 : 24,
              width: "100%",
              alignItems: "center",
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              backgroundColor: isDark ? "#1E1E1E" : "#FFFFFF",
              paddingHorizontal: 24,
              paddingTop: 24,
            }}
          >
            <View
              style={{
                position: "relative",
                marginBottom: 32,
                width: "100%",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontSize: 17,
                  fontWeight: "700",
                  color: isDark ? "#FFFFFF" : "#1C1C1E",
                }}
              >
                Send to Designer
              </Text>
              <TouchableOpacity
                onPress={() => setConfirmVisible(false)}
                style={{ position: "absolute", right: 0 }}
              >
                <Ionicons
                  name="close"
                  size={24}
                  color={isDark ? "#FFF" : "#333"}
                />
              </TouchableOpacity>
            </View>

            <View
              style={{
                marginBottom: 24,
                width: 112,
                height: 112,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Image
                source={require("@/assets/images/printer-icon.png")}
                resizeMode="contain"
                style={{
                  width: "100%",
                  height: "100%",
                  tintColor: isDark ? "#A0A0A0" : "#BDBDBD",
                }}
              />
            </View>

            <Text
              style={{
                marginBottom: 32,
                paddingHorizontal: 16,
                textAlign: "center",
                fontSize: 14,
                lineHeight: 22,
                color: isDark ? "#A6A1B1" : "#6B6875",
              }}
            >
              Your selected order and preferences will be sent to the designer.
              The designer can then confirm the quantity with you and continue
              production with a printer.
            </Text>

            <TouchableOpacity
              onPress={sendOrderToDesigners}
              style={{
                marginBottom: 16,
                width: "100%",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 26,
                backgroundColor: "#3B2D85",
                paddingVertical: 15,
              }}
            >
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "700",
                  color: "#FFFFFF",
                }}
              >
                Send to Designer
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {alertElement}

      <PrintPreferencesModal
        visible={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        onContinue={handlePrintPreferencesContinue}
      />
    </View>
  );
}

function CartSummaryFooter({
  isDark,
  cartTab,
  bottomNavHeight,
  designCost,
  selectedItems,
  visibleCount,
  allVisibleSelected,
  onToggleSelectAll,
  onRemoveAll,
  onPressPrint,
  onInstantCheckoutSuccess,
}: {
  isDark: boolean;
  cartTab: "select" | "designated";
  bottomNavHeight: number;
  designCost: number;
  selectedItems: any[];
  visibleCount: number;
  allVisibleSelected: boolean;
  onToggleSelectAll: () => void;
  onRemoveAll: () => void;
  onPressPrint: () => void;
  onInstantCheckoutSuccess: () => void;
}) {
  const [showInstantModal, setShowInstantModal] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const InstantCheckoutModal =
    require("@/components/InstantCheckoutModal")
      .default as typeof import("@/components/InstantCheckoutModal").default;

  const allSelectedAreInfluencer =
    selectedItems.length > 0 &&
    selectedItems.every((i) =>
      Boolean(i?.influencerDesign || i?.influencerMerch),
    );

  const handlePrimaryPress = () => {
    if (allSelectedAreInfluencer) {
      setShowInstantModal(true);
      return;
    }
    onPressPrint();
  };

  return (
    <>
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: bottomNavHeight,
          backgroundColor: isDark ? "#1C1C1E" : "#FFFFFF",
          borderTopWidth: 1,
          borderTopColor: isDark ? "#2C2C2E" : "#E8E8EC",
          paddingHorizontal: 20,
          paddingTop: 10,
          paddingBottom: 14,
        }}
      >
        {visibleCount > 0 && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <TouchableOpacity
              onPress={onToggleSelectAll}
              style={{ flexDirection: "row", alignItems: "center" }}
            >
              <Ionicons
                name={allVisibleSelected ? "checkbox" : "square-outline"}
                size={18}
                color={allVisibleSelected ? "#3E2F8A" : "#8E8E93"}
              />
              <Text
                style={{
                  marginLeft: 6,
                  fontSize: 12,
                  fontWeight: "600",
                  color: isDark ? "#E5E5EA" : "#374151",
                }}
              >
                Select all items in cart ({visibleCount})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onRemoveAll}>
              <Text style={{ fontSize: 12, fontWeight: "600", color: "#EB5757" }}>
                Remove all
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          onPress={() => setExpanded((v) => !v)}
          activeOpacity={0.8}
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: expanded ? 6 : 10,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: "600",
                color: isDark ? "#A6A1B1" : "#6B6875",
              }}
            >
              Subtotal
            </Text>
            <Ionicons
              name={expanded ? "chevron-down" : "chevron-up"}
              size={14}
              color="#8E8E93"
              style={{ marginLeft: 4 }}
            />
          </View>
          <Text
            style={{
              fontSize: 18,
              fontWeight: "800",
              color: isDark ? "#FFFFFF" : "#1C1C1E",
            }}
          >
            {formatNaira(designCost)}
          </Text>
        </TouchableOpacity>

        {expanded && (
          <View
            style={{
              marginBottom: 10,
              borderRadius: 12,
              backgroundColor: isDark ? "#252528" : "#F8F7FC",
              padding: 10,
              gap: 4,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 12, color: isDark ? "#A6A1B1" : "#6B6875" }}>
                Design cost
              </Text>
              <Text style={{ fontSize: 12, fontWeight: "700", color: isDark ? "#FFF" : "#1C1C1E" }}>
                {formatNaira(designCost)}
              </Text>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 12, color: isDark ? "#A6A1B1" : "#6B6875" }}>
                Printing cost
              </Text>
              <Text style={{ fontSize: 12, fontWeight: "600", color: "#8E8E93" }}>
                {allSelectedAreInfluencer ? "Included" : "-"}
              </Text>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 12, color: isDark ? "#A6A1B1" : "#6B6875" }}>
                Pickup/delivery
              </Text>
              <Text style={{ fontSize: 12, fontWeight: "600", color: "#8E8E93" }}>
                {allSelectedAreInfluencer ? "Included" : "-"}
              </Text>
            </View>
            <Text
              style={{
                marginTop: 4,
                fontSize: 11,
                color: "#5B4BB7",
              }}
            >
              {allSelectedAreInfluencer
                ? "All selected items qualify for instant Paystack checkout."
                : cartTab === "designated"
                  ? "Locked items will be sent directly to the attached printer."
                  : "Printing & delivery costs will be finalized by your chosen printer."}
            </Text>
          </View>
        )}

        <TouchableOpacity
          onPress={handlePrimaryPress}
          disabled={selectedItems.length === 0}
          style={{
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 26,
            paddingVertical: 14,
            backgroundColor:
              selectedItems.length === 0 ? "#C7C7CC" : "#3E2F8A",
          }}
        >
          <Text
            style={{
              fontSize: 15,
              fontWeight: "700",
              color: "#FFFFFF",
            }}
          >
            {allSelectedAreInfluencer
              ? `Instant Checkout (${selectedItems.length})`
              : `Print (${selectedItems.length})`}
          </Text>
        </TouchableOpacity>
      </View>

      <InstantCheckoutModal
        visible={showInstantModal}
        items={selectedItems.map((i) => ({
          designId: Number(i.designId),
          mockItemId: Number(i.mockId),
          title: i.name || "Design",
          imageUrl: i.imageUrl,
          colour: i.colour,
          size: i.size,
          quantity: Number(i.quantity) || 1,
          unitPrice: Number(i.price) || 0,
          printerId: i.printerId,
          fixedPrice: i.fixedPrice ?? null,
        }))}
        onClose={() => setShowInstantModal(false)}
        onSuccess={() => {
          setShowInstantModal(false);
          onInstantCheckoutSuccess();
        }}
      />
    </>
  );
}