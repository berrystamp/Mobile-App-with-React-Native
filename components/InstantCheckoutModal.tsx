import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { WebView } from 'react-native-webview';
import ApiService from '@/services/apiClient';
import { debounce, geocodeQuery, type GeocodedAddress } from '@/lib/geocoding';
import { formatNaira } from '@/lib/currency';
import { paymentCallbackUrl } from '@/lib/sharing';

export interface InstantCheckoutItem {
  designId: number;
  mockItemId: number;
  title: string;
  imageUrl?: string;
  colour?: string;
  size?: string;
  quantity: number;
  unitPrice: number;
  printerId?: number | null;
  fixedPrice?: number | null;
}

interface Props {
  visible: boolean;
  items: InstantCheckoutItem[];
  onClose: () => void;
  onSuccess: (createdOrderId?: number) => void;
}

export default function InstantCheckoutModal({
  visible,
  items,
  onClose,
  onSuccess,
}: Props) {
  const isDark = useColorScheme() === 'dark';

  const [addressQuery, setAddressQuery] = useState('');
  const [selectedAddress, setSelectedAddress] = useState<GeocodedAddress | null>(null);
  const [suggestions, setSuggestions] = useState<GeocodedAddress[]>([]);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [locating, setLocating] = useState(false);

  const [phoneNumber, setPhoneNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [paystackUrl, setPaystackUrl] = useState<string | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<number | undefined>(undefined);
  const handledRedirectRef = useRef(false);

  const totalAmount = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Number(item.unitPrice || 0) * Math.max(1, Number(item.quantity) || 1),
        0,
      ),
    [items],
  );

  const debouncedGeocode = useMemo(
    () =>
      debounce(async (query: string) => {
        setSearchingAddress(true);
        try {
          const results = await geocodeQuery(query);
          setSuggestions(results.slice(0, 5));
        } finally {
          setSearchingAddress(false);
        }
      }, 350),
    [],
  );

  useEffect(() => {
    if (!visible) return;
    setErrorMsg(null);
    setPaystackUrl(null);
    setActiveOrderId(undefined);
    handledRedirectRef.current = false;
    setSuggestions([]);

    let cancelled = false;
    ApiService.getCurrentUser()
      .then((u: any) => {
        if (!cancelled && u?.phoneNumber) {
          setPhoneNumber((prev) => prev || String(u.phoneNumber));
        }
      })
      .catch(() => {});

    (async () => {
      setLocating(true);
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || cancelled) return;
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const reversed = await Location.reverseGeocodeAsync({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        if (!cancelled && reversed && reversed.length > 0) {
          const r = reversed[0];
          const text = [r.streetNumber, r.street, r.city, r.region].filter(Boolean).join(', ');
          if (text) {
            const addr: GeocodedAddress = {
              name: text,
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            };
            setAddressQuery(text);
            setSelectedAddress(addr);
          }
        }
      } catch {
        // Fallback to manual entry
      } finally {
        if (!cancelled) setLocating(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [visible]);

  const handleAddressTextChange = (text: string) => {
    setAddressQuery(text);
    setSelectedAddress(null);
    setErrorMsg(null);
    if (text.trim().length >= 3) {
      debouncedGeocode(text);
    } else {
      setSuggestions([]);
    }
  };

  const handlePayForOrder = async () => {
    if (!selectedAddress) {
      setErrorMsg('Please select a valid delivery address from suggestions.');
      return;
    }
    const cleanPhone = phoneNumber.trim();
    if (cleanPhone.length < 7) {
      setErrorMsg('Please enter a valid phone number.');
      return;
    }
    if (items.length === 0) {
      setErrorMsg('No items selected for checkout.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const singleItem = items.length === 1 ? items[0] : null;
      if (singleItem && singleItem.printerId && singleItem.fixedPrice != null) {
        const deliveryDateObj = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        const deliveryDate = deliveryDateObj.toISOString().split('T')[0];

        const printReqRes = await ApiService.createSinglePrintOrder({
          designId: Number(singleItem.designId),
          mockItemId: Number(singleItem.mockItemId),
          colour: singleItem.colour || '',
          size: singleItem.size || '',
          quantity: Math.max(1, Number(singleItem.quantity) || 1),
          sourceOfItem: 'From Printer',
          customDesign: false,
          dateOfDelivery: deliveryDate,
          estimatedAmount: totalAmount,
          printerId: Number(singleItem.printerId),
          deliveryAddress: {
            name: selectedAddress.name,
            address: selectedAddress.name,
            latitude: selectedAddress.latitude,
            longitude: selectedAddress.longitude,
            country: 'Nigeria',
          },
        });

        const orderRequestId = Number(
          printReqRes?.responseBody?.id ?? printReqRes?.id ?? printReqRes?.data?.id,
        );
        if (!orderRequestId) {
          throw new Error('Could not initialize print request for instant checkout.');
        }

        const createOrderRes = await ApiService.createOrder({
          orderRequestId,
          title: singleItem.title || 'PRINT REQUEST',
          description: `Instant order: ${singleItem.quantity}x ${singleItem.title}`,
          amount: totalAmount,
          deliveryAmount: 0,
          itemProvidedByCustomer: false,
          deliveryDate,
        });

        const orderId = Number(
          createOrderRes?.responseBody?.id ?? createOrderRes?.id ?? createOrderRes?.data?.id,
        );
        if (!orderId) {
          throw new Error('Could not create order for instant payment.');
        }
        setActiveOrderId(orderId);

        const payRes = await ApiService.payForOrder(orderId, {
          callback: paymentCallbackUrl(orderId),
          orderId,
        });
        const paymentUrl =
          payRes?.responseBody?.authorizationUrl ||
          payRes?.responseBody?.authorization_url ||
          payRes?.responseBody?.paymentUrl ||
          payRes?.authorizationUrl ||
          payRes?.paymentUrl;

        if (!paymentUrl) {
          throw new Error('Payment link was not returned by the server.');
        }
        setPaystackUrl(String(paymentUrl));
      } else {
        const res = await ApiService.createInstantOrder({
          items: items.map((item) => ({
            designId: Number(item.designId),
            mockItemId: Number(item.mockItemId),
            colour: item.colour || undefined,
            size: item.size || undefined,
            quantity: Math.max(1, Number(item.quantity) || 1),
          })),
          deliveryAddress: {
            name: selectedAddress.name,
            latitude: selectedAddress.latitude,
            longitude: selectedAddress.longitude,
          },
          phoneNumber: cleanPhone,
        });

        const body = res?.responseBody ?? res?.data ?? res;
        const createdOrderId = Number(body?.orderId ?? body?.id) || undefined;
        if (createdOrderId) setActiveOrderId(createdOrderId);

        const paymentUrl =
          body?.paymentUrl ||
          body?.authorizationUrl ||
          body?.authorization_url ||
          res?.paymentUrl;

        if (!paymentUrl) {
          onClose();
          onSuccess(createdOrderId);
          return;
        }
        setPaystackUrl(String(paymentUrl));
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.responseMessage ||
        err?.response?.data?.message ||
        err?.message ||
        'Unable to start instant payment right now.';
      setErrorMsg(String(msg));
    } finally {
      setSubmitting(false);
    }
  };

  if (paystackUrl) {
    return (
      <Modal visible={visible} animationType="slide" onRequestClose={() => setPaystackUrl(null)}>
        <View className="flex-1 bg-white dark:bg-[#121212]">
          <View className="flex-row items-center justify-between border-b border-gray-200 px-4 pb-3 pt-12 dark:border-gray-800">
            <Text className="text-base font-bold text-[#1C1C1E] dark:text-white">
              Complete Payment
            </Text>
            <TouchableOpacity
              onPress={() => {
                setPaystackUrl(null);
              }}
              className="rounded-full bg-gray-100 p-2 dark:bg-gray-800"
            >
              <Ionicons name="close" size={20} color={isDark ? '#FFF' : '#1C1C1E'} />
            </TouchableOpacity>
          </View>
          <WebView
            source={{ uri: paystackUrl }}
            onNavigationStateChange={(navState) => {
              const url = navState.url || '';
              if (
                !handledRedirectRef.current &&
                (url.includes('payment/callback') ||
                  url.includes('berrystamp.com/manage-order') ||
                  url.includes('trxref=') ||
                  url.includes('reference=') ||
                  url.includes('payment-success'))
              ) {
                handledRedirectRef.current = true;
                setPaystackUrl(null);
                onClose();
                onSuccess(activeOrderId);
              }
            }}
          />
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="max-h-[88%] rounded-t-[28px] bg-white px-5 pb-8 pt-5 dark:bg-[#1C1C1E]">
            <View className="mb-4 flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <View className="h-8 w-8 items-center justify-center rounded-full bg-[#EFEBF9] dark:bg-[#2C254A]">
                  <Ionicons name="flash" size={16} color="#3E2F8A" />
                </View>
                <Text className="text-lg font-extrabold text-[#1C1C1E] dark:text-white">
                  Confirm Order
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                className="h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E]"
              >
                <Ionicons name="close" size={18} color={isDark ? '#FFF' : '#1C1C1E'} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Items recap */}
              <View className="mb-4 rounded-2xl border border-[#ECECEF] bg-[#FAFAFC] p-3 dark:border-[#2C2C2E] dark:bg-[#252528]">
                {items.map((item, idx) => (
                  <View
                    key={`${item.designId}-${item.mockItemId}-${idx}`}
                    className={`flex-row items-center ${idx > 0 ? 'mt-2.5 border-t border-[#ECECEF] pt-2.5 dark:border-[#333]' : ''}`}
                  >
                    <View className="mr-3 h-12 w-12 overflow-hidden rounded-xl bg-gray-200 dark:bg-gray-700">
                      {item.imageUrl ? (
                        <Image
                          source={{ uri: item.imageUrl }}
                          style={{ width: '100%', height: '100%' }}
                          contentFit="cover"
                        />
                      ) : null}
                    </View>
                    <View className="flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-sm font-bold text-[#1C1C1E] dark:text-white"
                      >
                        {item.title}
                      </Text>
                      <Text className="mt-0.5 text-xs text-[#6B7280] dark:text-gray-400">
                        Qty: {item.quantity}
                        {item.colour ? ` • ${item.colour}` : ''}
                        {item.size ? ` • ${item.size}` : ''}
                      </Text>
                    </View>
                    <Text className="text-sm font-extrabold text-[#3E2F8A] dark:text-[#A993FF]">
                      {formatNaira(Number(item.unitPrice || 0) * Math.max(1, Number(item.quantity) || 1))}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Delivery Address */}
              <Text className="mb-1.5 text-xs font-semibold text-[#4B5563] dark:text-gray-300">
                Delivery Address
              </Text>
              <View className="mb-2 flex-row items-center rounded-xl border border-[#3E2F8A]/40 bg-white px-3.5 py-2.5 dark:border-[#5E4CBA] dark:bg-[#252528]">
                <Ionicons name="location-outline" size={18} color="#3E2F8A" />
                <TextInput
                  value={addressQuery}
                  onChangeText={handleAddressTextChange}
                  placeholder={locating ? 'Detecting current address...' : 'Search delivery address'}
                  placeholderTextColor={isDark ? '#888' : '#9CA3AF'}
                  className="ml-2.5 flex-1 text-sm text-[#1C1C1E] dark:text-white"
                />
                {(searchingAddress || locating) && (
                  <ActivityIndicator size="small" color="#3E2F8A" />
                )}
              </View>

              {suggestions.length > 0 && !selectedAddress && (
                <View className="mb-3 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white dark:border-[#333] dark:bg-[#252528]">
                  {suggestions.map((s, idx) => (
                    <TouchableOpacity
                      key={`${s.name}-${idx}`}
                      onPress={() => {
                        setSelectedAddress(s);
                        setAddressQuery(s.name);
                        setSuggestions([]);
                        setErrorMsg(null);
                      }}
                      className={`flex-row items-center px-3 py-2.5 ${idx > 0 ? 'border-t border-[#F3F4F6] dark:border-[#333]' : ''}`}
                    >
                      <Ionicons name="pin-outline" size={15} color="#6B7280" />
                      <Text
                        numberOfLines={2}
                        className="ml-2 flex-1 text-xs text-[#374151] dark:text-gray-200"
                      >
                        {s.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Phone Number */}
              <Text className="mb-1.5 mt-2 text-xs font-semibold text-[#4B5563] dark:text-gray-300">
                Phone Number
              </Text>
              <View className="mb-4 flex-row items-center rounded-xl border border-[#D1D5DB] bg-white px-3.5 py-2.5 dark:border-[#3A3A3C] dark:bg-[#252528]">
                <Ionicons name="call-outline" size={18} color="#6B7280" />
                <TextInput
                  value={phoneNumber}
                  onChangeText={(t) => {
                    setPhoneNumber(t);
                    setErrorMsg(null);
                  }}
                  keyboardType="phone-pad"
                  placeholder="e.g. 08012345678"
                  placeholderTextColor={isDark ? '#888' : '#9CA3AF'}
                  className="ml-2.5 flex-1 text-sm text-[#1C1C1E] dark:text-white"
                />
              </View>

              {/* Order Total */}
              <View className="mb-4 rounded-2xl bg-[#F4F1FC] p-4 dark:bg-[#262040]">
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-semibold text-[#374151] dark:text-gray-200">
                    Order Total
                  </Text>
                  <Text className="text-xl font-extrabold text-[#3E2F8A] dark:text-[#C5B8FF]">
                    {formatNaira(totalAmount)}
                  </Text>
                </View>
                <Text className="mt-1 text-xs font-medium text-[#5B4BB7] dark:text-[#A993FF]">
                  Includes design, printing &amp; delivery
                </Text>
              </View>

              {!!errorMsg && (
                <Text className="mb-3 text-xs font-semibold text-[#EB5757]">{errorMsg}</Text>
              )}

              <TouchableOpacity
                onPress={handlePayForOrder}
                disabled={submitting}
                className="items-center justify-center rounded-full bg-[#3E2F8A] py-4 shadow-md"
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="text-base font-bold text-white">Pay for Order</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
