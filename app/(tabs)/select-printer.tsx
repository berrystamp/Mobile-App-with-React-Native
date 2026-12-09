/**
 * Select Printer Screen
 *
 * Displays printers sorted by proximity to the customer's delivery address.
 * Each card has a "View Profile" and a "Message" button.
 * Tapping "Message" creates a real backend print order and opens the chat
 * with the conversationId returned from the backend response.
 */

import { useAppAlert } from "@/components/common/AppAlert";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import ApiService, { type PrintOrderPayloadItem } from "@/services/apiClient";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Dimensions,
    FlatList,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// ─── Types ────────────────────────────────────────────────────────────────────

interface PrinterCard {
  id: number;
  userId: number;
  name: string;
  avatar: string | null;
  cover: string | null;
  bio: string;
  categories: string[];
  rating: number;
  totalCompletedOrders: number;
  jobSuccessPercentage: number;
  distanceInKm: number;
}

interface ParsedCartItem {
  id: string;
  designId: number;
  mockId: number;
  name: string;
  colour: string;
  size: string;
  quantity: number;
  price: number;
  imageUrl?: string;
  variantText?: string;
  designerName?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const toAbsUrl = (path?: string) => {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `https://berrystamp-backend-production.up.railway.app/${path.replace(/^\/+/, "")}`;
};

const normalizePrinter = (item: any): PrinterCard => ({
  id: Number(item.id),
  userId: Number(item.userId ?? item.id),
  name:
    item.name ||
    `${item.firstName || ""} ${item.lastName || ""}`.trim() ||
    item.userName ||
    item.username ||
    "Printer",
  avatar: toAbsUrl(
    item.profileImage?.thumbnailUrl ||
      item.profileImage?.url ||
      item.thumbnailProfilePic ||
      item.profilePic ||
      item.avatar,
  ),
  cover: toAbsUrl(
    item.coverImage?.url || item.coverPic || item.profileImage?.url,
  ),
  bio: item.bio || item.specialty || "Commercial Printer",
  categories: Array.isArray(item.categories) ? item.categories : [],
  rating: Number(item.insight?.rating?.avgStars ?? 0),
  totalCompletedOrders: Number(item.insight?.totalCompletedOrders ?? 0),
  jobSuccessPercentage: Number(item.insight?.jobSuccessPercentage ?? 0),
  distanceInKm: Number(item.distanceInKm ?? item.insight?.distanceInKm ?? 0),
});

// ─── Printer Card Component ───────────────────────────────────────────────────

function PrinterCardItem({
  printer,
  isSending,
  onViewProfile,
  onMessage,
}: {
  printer: PrinterCard;
  isSending: boolean;
  onViewProfile: () => void;
  onMessage: () => void;
}) {
  const CARD_WIDTH = (SCREEN_WIDTH - 48) / 2;

  return (
    <View
      style={{ width: CARD_WIDTH, minHeight: 268 }}
      className="mb-4 overflow-hidden rounded-2xl border border-[#E5E5EA] bg-white dark:border-[#2C2C2E] dark:bg-[#1C1C1E]"
    >
      {/* Cover */}
      <View className="h-20 bg-[#F5F5F7] dark:bg-[#2C2C2E]">
        {printer.cover ? (
          <Image
            source={{ uri: printer.cover }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={120}
          />
        ) : null}
        {/* Avatar */}
        <View
          className="absolute bottom-[-20px] left-0 right-0 items-center"
          style={{ alignItems: "center" }}
        >
          <View className="h-11 w-11 overflow-hidden rounded-full border-2 border-white bg-[#4A3298] dark:border-[#1C1C1E]">
            {printer.avatar ? (
              <Image
                source={{ uri: printer.avatar }}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={120}
              />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Text className="text-[14px] font-bold text-white">
                  {printer.name.slice(0, 1).toUpperCase()}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Info */}
      <View className="items-center px-3 pb-3 pt-7">
        <View className="mb-0.5 flex-row items-center">
          <Text
            numberOfLines={1}
            className="text-[13px] font-bold text-[#1C1C1E] dark:text-white"
          >
            {printer.name}
          </Text>
          <Ionicons
            name="checkmark-circle"
            size={13}
            color="#4A3298"
            style={{ marginLeft: 3 }}
          />
        </View>
        <Text numberOfLines={1} className="mb-1 text-[11px] text-[#8E8E93]">
          {printer.bio}
        </Text>
        <Text className="mb-1 text-[10px] text-[#AEAEB2] dark:text-[#636366]">
          {printer.totalCompletedOrders} orders
          {printer.rating > 0 ? ` · ★ ${printer.rating.toFixed(1)}` : ""}
          {printer.jobSuccessPercentage > 0 ? ` · ${printer.jobSuccessPercentage}% success` : ""}
        </Text>
        <Text className="mb-3 text-[10px] text-[#AEAEB2] dark:text-[#636366]">
          {printer.distanceInKm > 0 ? `${printer.distanceInKm.toFixed(1)} km away` : "Distance unavailable"}
        </Text>

        {/* View Profile */}
        <TouchableOpacity
          onPress={onViewProfile}
          className="mb-2 w-full items-center rounded-full border border-[#4A3298] py-2"
        >
          <Text className="text-[12px] font-semibold text-[#4A3298]">
            View Profile
          </Text>
        </TouchableOpacity>

        {/* Message */}
        <TouchableOpacity
          onPress={onMessage}
          disabled={isSending}
          className={`w-full items-center rounded-full py-2 ${
            isSending ? "bg-[#9B8BCC]" : "bg-[#4A3298]"
          }`}
        >
          {isSending ? (
            <View className="flex-row items-center gap-1.5">
              <ActivityIndicator size="small" color="#FFF" />
              <Text className="text-[12px] font-semibold text-white">
                Sending…
              </Text>
            </View>
          ) : (
            <Text className="text-[12px] font-semibold text-white">
              Message
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

const { Modal: DistanceModal } = require("react-native") as typeof import("react-native");
const DISTANCE_PRESETS = [10, 25, 50, 75, 100];

export default function SelectPrinterScreen() {
  const router = useRouter();
  const { show: showAlert, element: alertElement } = useAppAlert();

  const {
    cartItems: cartItemsParam,
    estimatedAmount,
    dateOfDelivery,
    deliveryAddress: deliveryAddressParam,
    hasOwnItem: hasOwnItemParam,
    pickupAddress: pickupAddressParam,
  } = useLocalSearchParams<{
    cartItems?: string;
    estimatedAmount?: string;
    dateOfDelivery?: string;
    deliveryAddress?: string;
    hasOwnItem?: string;
    pickupAddress?: string;
  }>();

  // Parse route params
  const cartItems = useMemo<ParsedCartItem[]>(() => {
    if (!cartItemsParam) return [];
    try {
      return JSON.parse(cartItemsParam);
    } catch {
      return [];
    }
  }, [cartItemsParam]);

  const deliveryAddress = useMemo<{
    name: string;
    latitude: number;
    longitude: number;
  } | null>(() => {
    if (!deliveryAddressParam) return null;
    try {
      return JSON.parse(deliveryAddressParam);
    } catch {
      return null;
    }
  }, [deliveryAddressParam]);

  const pickupAddress = useMemo<{
    name: string;
    latitude: number;
    longitude: number;
  } | null>(() => {
    if (!pickupAddressParam) return null;
    try {
      return JSON.parse(pickupAddressParam);
    } catch {
      return null;
    }
  }, [pickupAddressParam]);

  const hasOwnItem = hasOwnItemParam === "true";

  // Screen state
  const [printers, setPrinters] = useState<PrinterCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(50);
  const [draftDistanceKm, setDraftDistanceKm] = useState<number>(50);
  const [showDistanceModal, setShowDistanceModal] = useState(false);

  const visiblePrinters = useMemo(() => {
    return printers.filter(
      (p) => p.distanceInKm <= 0 || p.distanceInKm <= maxDistanceKm,
    );
  }, [printers, maxDistanceKm]);

  const loadPrinters = useCallback(async () => {
    if (!deliveryAddress) {
      setError(
        "Delivery address with coordinates is required to find nearby printers.",
      );
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const res = await ApiService.getPrintersNearby(
        deliveryAddress.latitude,
        deliveryAddress.longitude,
        0,
        20,
      );
      const content: any[] =
        res?.responseBody?.content ||
        res?.content ||
        (Array.isArray(res?.responseBody) ? res.responseBody : []) ||
        [];
      setPrinters(
        content.map(normalizePrinter).sort((left, right) => {
          const leftDistance =
            left.distanceInKm > 0
              ? left.distanceInKm
              : Number.POSITIVE_INFINITY;
          const rightDistance =
            right.distanceInKm > 0
              ? right.distanceInKm
              : Number.POSITIVE_INFINITY;
          return leftDistance - rightDistance;
        }),
      );
    } catch (err: any) {
      setError(
        err?.response?.data?.responseMessage ||
          err?.message ||
          "Failed to load printers. Please try again.",
      );
      setPrinters([]);
    } finally {
      setLoading(false);
    }
  }, [deliveryAddress]);

  useEffect(() => {
    loadPrinters();
  }, [loadPrinters]);

  const handleViewProfile = (printer: PrinterCard) => {
    router.push({
      pathname: "/(tabs)/my-shop",
      params: { profileId: String(printer.id) },
    });
  };

  const handleMessage = async (printer: PrinterCard) => {
    if (!deliveryAddress) return;
    setSendingId(printer.id);

    try {
      const parsedBudget = estimatedAmount ? Number(estimatedAmount) : NaN;
      const payload: PrintOrderPayloadItem[] = cartItems.map((item) => ({
        designId: Number(item.designId),
        colour: item.colour || "",
        quantity: Number(item.quantity) || 1,
        size: item.size || "",
        mockItemId: Number(item.mockId || 0),
        customDesign: Boolean((item as any).customDesign),
        sourceOfItem: hasOwnItem ? "From Customer" : "From Printer",
        ...(Number.isFinite(parsedBudget) && parsedBudget > 0
          ? { estimatedAmount: parsedBudget }
          : {}),
        dateOfDelivery: dateOfDelivery || "",
        deliveryAddress: {
          name: deliveryAddress.name,
          address: deliveryAddress.name,
          latitude: deliveryAddress.latitude,
          longitude: deliveryAddress.longitude,
          country: "Nigeria",
        },
        ...(hasOwnItem && pickupAddress
          ? {
              pickupAddress: {
                name: pickupAddress.name,
                address: pickupAddress.name,
                latitude: pickupAddress.latitude,
                longitude: pickupAddress.longitude,
                country: "Nigeria",
              },
            }
          : {}),
        printerId: Number(printer.id),
      }));
      const res = await ApiService.createPrintOrders(payload);
      const responseBody: any[] = res?.responseBody ?? res ?? [];
      const firstOrder = Array.isArray(responseBody)
        ? responseBody[0]
        : responseBody;
      const conversationId = firstOrder?.conversationId;
      const createdOrderRequestId = firstOrder?.id;

      if (!conversationId) {
        throw new Error("No conversation ID returned from the server.");
      }

      // ─── Remove ordered items from the cart ───────────────────────────────
      // Delete each ordered item from the backend cart and local storage
      await Promise.allSettled(
        cartItems.map((item) =>
          ApiService.deleteCartItem(String(item.id)).catch(() => {}),
        ),
      );

      // Prune the local cart cache so the cart screen reflects the change
      try {
        const { getCartItems: getLocalCart, saveCartItems } =
          await import("@/lib/localStorage");
        const localCart = await getLocalCart();
        const orderedIds = new Set(cartItems.map((i) => String(i.id)));
        const remaining = localCart.filter(
          (c: any) => !orderedIds.has(String(c.id)),
        );
        await saveCartItems(remaining);
      } catch {
        // best-effort — cart screen will re-fetch on next mount
      }
      // ─────────────────────────────────────────────────────────────────────

      router.push({
        pathname: "/(tabs)/chat",
        params: {
          conversationId: String(conversationId),
          participantId: String(printer.id),
          participantName: printer.name,
          participantRole: "Printers",
          ...(createdOrderRequestId ? { orderId: String(createdOrderRequestId) } : {}),
        },
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.responseMessage ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to send order. Please try again.";
      showAlert({ type: "error", title: "Order Failed", message: msg });
    } finally {
      setSendingId(null);
    }
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return <LoadingSpinner message="Finding nearby printers…" />;
  }

  if (error) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#F7F7FA] px-6 dark:bg-black">
        <Ionicons name="alert-circle-outline" size={56} color="#FF3B30" />
        <Text className="mt-4 text-center text-[15px] text-[#FF3B30]">
          {error}
        </Text>
        <TouchableOpacity
          onPress={loadPrinters}
          className="mt-6 rounded-xl bg-[#4A3298] px-8 py-3.5"
        >
          <Text className="text-[15px] font-semibold text-white">Retry</Text>
        </TouchableOpacity>
        {alertElement}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F5F5F7] dark:bg-black">
      {/* Header */}
      <View className="flex-row items-center justify-between bg-white px-4 py-4 dark:bg-[#1C1C1E]">
        <TouchableOpacity onPress={() => router.back()} className="mr-3">
          <Ionicons name="arrow-back" size={24} color="#3E2F8A" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-[18px] font-bold text-[#1C1C1E] dark:text-white">
            Select Printers
          </Text>
          {deliveryAddress ? (
            <Text
              numberOfLines={1}
              className="mt-0.5 text-[12px] text-[#8E8E93]"
            >
              Near {deliveryAddress.name}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity
          onPress={() => {
            setDraftDistanceKm(maxDistanceKm);
            setShowDistanceModal(true);
          }}
          className="mr-2 flex-row items-center rounded-full border border-[#3E2F8A]/30 bg-[#F4F1FC] px-3 py-1.5 dark:border-[#5E4CBA] dark:bg-[#262040]"
        >
          <Ionicons name="options-outline" size={14} color="#3E2F8A" />
          <Text className="ml-1 text-[12px] font-bold text-[#3E2F8A] dark:text-[#C5B8FF]">
            {maxDistanceKm}Km
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={loadPrinters}>
          <Ionicons name="refresh-outline" size={22} color="#3E2F8A" />
        </TouchableOpacity>
      </View>

      <Text className="px-5 py-2 text-[13px] text-[#736E80]">
        Choose a verified print partner within {maxDistanceKm}Km for production and fulfilment.
      </Text>

      {visiblePrinters.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <Ionicons name="print-outline" size={64} color="#D1D1D6" />
          <Text className="mt-4 text-center text-[16px] text-[#8E8E93]">
            {printers.length > 0
              ? `No print partners found within ${maxDistanceKm}Km.`
              : "No print partners available in this region."}
          </Text>
          <View className="mt-5 flex-row gap-3">
            {printers.length > 0 && maxDistanceKm < 100 && (
              <TouchableOpacity
                onPress={() => setMaxDistanceKm(100)}
                className="rounded-xl border border-[#3E2F8A] px-5 py-3"
              >
                <Text className="text-[14px] font-semibold text-[#3E2F8A]">
                  Expand to 100Km
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={loadPrinters}
              className="rounded-xl bg-[#3E2F8A] px-8 py-3.5"
            >
              <Text className="text-[14px] font-semibold text-white">Retry</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <FlatList
          data={visiblePrinters}
          keyExtractor={(item) => String(item.id)}
          numColumns={2}
          contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
          columnWrapperStyle={{ gap: 16 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <PrinterCardItem
              printer={item}
              isSending={sendingId === item.id}
              onViewProfile={() => handleViewProfile(item)}
              onMessage={() => handleMessage(item)}
            />
          )}
        />
      )}

      <DistanceModal
        visible={showDistanceModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDistanceModal(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full rounded-3xl bg-white p-6 dark:bg-[#1C1C1E]">
            <View className="mb-4 flex-row items-center justify-between">
              <Text className="text-lg font-extrabold text-[#1C1C1E] dark:text-white">
                Printers Distance
              </Text>
              <TouchableOpacity onPress={() => setShowDistanceModal(false)}>
                <Ionicons name="close" size={22} color="#6B7280" />
              </TouchableOpacity>
            </View>
            <Text className="mb-4 text-xs text-[#6B7280] dark:text-gray-400">
              Filter nearby printers within 0Km – 100Km of your delivery address.
            </Text>

            <View className="mb-4 flex-row items-center justify-between rounded-2xl bg-[#F4F1FC] px-4 py-3 dark:bg-[#262040]">
              <TouchableOpacity
                onPress={() => setDraftDistanceKm((d) => Math.max(0, d - 5))}
                className="h-9 w-9 items-center justify-center rounded-full bg-white dark:bg-[#1C1C1E]"
              >
                <Ionicons name="remove" size={18} color="#3E2F8A" />
              </TouchableOpacity>
              <Text className="text-xl font-extrabold text-[#3E2F8A] dark:text-[#C5B8FF]">
                {draftDistanceKm} Km
              </Text>
              <TouchableOpacity
                onPress={() => setDraftDistanceKm((d) => Math.min(100, d + 5))}
                className="h-9 w-9 items-center justify-center rounded-full bg-white dark:bg-[#1C1C1E]"
              >
                <Ionicons name="add" size={18} color="#3E2F8A" />
              </TouchableOpacity>
            </View>

            <View className="mb-5 flex-row flex-wrap gap-2">
              {DISTANCE_PRESETS.map((km) => {
                const active = draftDistanceKm === km;
                return (
                  <TouchableOpacity
                    key={km}
                    onPress={() => setDraftDistanceKm(km)}
                    className={`rounded-full px-3.5 py-2 ${
                      active
                        ? "bg-[#3E2F8A]"
                        : "bg-[#F3F4F6] dark:bg-[#2C2C2E]"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        active ? "text-white" : "text-[#374151] dark:text-gray-200"
                      }`}
                    >
                      {km}Km
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => {
                  setDraftDistanceKm(50);
                  setMaxDistanceKm(50);
                  setShowDistanceModal(false);
                }}
                className="flex-1 items-center justify-center rounded-full border border-[#D1D5DB] py-3.5 dark:border-[#3A3A3C]"
              >
                <Text className="text-sm font-bold text-[#374151] dark:text-gray-200">
                  Reset (50Km)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setMaxDistanceKm(draftDistanceKm);
                  setShowDistanceModal(false);
                }}
                className="flex-1 items-center justify-center rounded-full bg-[#3E2F8A] py-3.5"
              >
                <Text className="text-sm font-bold text-white">Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </DistanceModal>

      {alertElement}
    </SafeAreaView>
  );
}
