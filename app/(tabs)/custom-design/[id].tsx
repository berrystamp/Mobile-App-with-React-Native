import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppAlert } from '@/components/common/AppAlert';
import BottomSheetModal from '@/components/common/BottomSheetModal';
import PrintPreferencesModal, { type PrintPreferencesResult } from '@/components/PrintPreferencesModal';
import { formatNaira } from '@/lib/currency';
import { STANDARD_SIZES } from '@/lib/designs';
import ApiService from '@/services/apiClient';

const BASE_URL = 'https://berrystamp-backend-production.up.railway.app';

const toImageUrl = (path?: string) => {
  if (!path || path === 'string') return null;
  if (path.startsWith('http') || path.startsWith('file:')) return path;
  return `${BASE_URL}/${path.replace(/^\/+/, '')}`;
};

export default function CustomDesignDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === 'dark';
  const { id, openPrint } = useLocalSearchParams<{ id?: string; openPrint?: string }>();
  const { show: showAlert, element: alertElement } = useAppAlert();

  const [design, setDesign] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('M');
  const [quantity, setQuantity] = useState(1);

  const theme = useMemo(
    () => ({
      bg: isDark ? '#121212' : '#F8F8FB',
      surface: isDark ? '#1E1E1E' : '#FFFFFF',
      text: isDark ? '#FFFFFF' : '#2D273A',
      subtext: isDark ? '#A0A0A0' : '#7B7696',
      border: isDark ? '#2A2A2A' : '#EDEAF5',
      input: isDark ? '#262626' : '#F2F0FB',
      primary: '#4A34A5',
      danger: '#E5484D',
    }),
    [isDark],
  );

  const loadDesign = useCallback(
    async (isRefresh = false) => {
      if (!id) return;
      try {
        const res = await ApiService.getCustomDesignById(id);
        const body = res?.responseBody || res?.data || res || null;
        setDesign(body);
        if (!isRefresh && openPrint === '1' && body) {
          setPrintModalOpen(true);
        }
      } catch (err: any) {
        showAlert({
          type: 'error',
          title: 'Unable to load design',
          message: err?.response?.data?.responseMessage || err?.message || 'Could not load custom design details.',
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, openPrint],
  );

  useFocusEffect(
    useCallback(() => {
      void loadDesign();
    }, [loadDesign]),
  );

  const images = useMemo(() => {
    if (!design) return [];
    const candidates = [
      design?.finalDesign?.url,
      design?.finalDesign?.originalUrl,
      design?.coverImage?.url,
      design?.coverImage?.originalUrl,
      design?.imageUrlFront,
      design?.frontImageUrl,
      design?.imagePath,
      design?.imageUrl,
      design?.imageUrlBack,
      design?.imageUrlLeft,
      design?.imageUrlRight,
      ...(Array.isArray(design?.designs) ? design.designs.map((d: any) => d?.url || d?.imageUrl) : []),
      ...(Array.isArray(design?.mocks) ? design.mocks.map((m: any) => m?.imagePath || m?.imageUrl || m?.url) : []),
    ]
      .map((p) => toImageUrl(p))
      .filter((u): u is string => Boolean(u));
    return Array.from(new Set(candidates));
  }, [design]);

  const activeImage = images[selectedImageIdx] || images[0] || null;
  const price = Number(design?.amount ?? design?.price ?? 0);
  const title = design?.name || design?.title || 'Custom Design';
  const isCompleted = Boolean(design?.completed || design?.finalDesign || design?.status === 'ACTIVE');
  const statusLabel = design?.finalDesign
    ? 'Final Design'
    : design?.completed
      ? 'Completed'
      : design?.status || 'In Progress';

  const handlePrintContinue = (result: PrintPreferencesResult) => {
    setPrintModalOpen(false);
    if (!design?.id) return;
    const firstMock = Array.isArray(design?.mocks) && design.mocks.length > 0 ? design.mocks[0] : null;
    const cartItems = [
      {
        id: String(design.id),
        designId: Number(design.id),
        mockId: Number(firstMock?.id ?? design?.mockId ?? 0),
        customDesign: true,
        name: title,
        imageUrl: activeImage || '',
        price: price > 0 ? price : Number(result.estimatedAmount || 0),
        quantity,
        colour: design?.colour || 'Default',
        size: selectedSize,
        variantText: selectedSize,
      },
    ];
    router.push({
      pathname: '/(tabs)/select-printer',
      params: {
        cartItems: JSON.stringify(cartItems),
        dateOfDelivery: result.dateOfDelivery,
        deliveryAddress: JSON.stringify(result.deliveryAddress),
        hasOwnItem: String(result.hasOwnItem),
        ...(result.estimatedAmount ? { estimatedAmount: result.estimatedAmount } : {}),
        ...(result.pickupAddress ? { pickupAddress: JSON.stringify(result.pickupAddress) } : {}),
      },
    });
  };

  const handleDeleteDesign = async () => {
    if (!design?.id || deleting) return;
    setMenuOpen(false);
    setDeleting(true);
    try {
      await ApiService.deleteCustomerCustomDesign(design.id);
      showAlert({
        type: 'success',
        title: 'Design deleted',
        message: 'Your custom design has been deleted.',
      });
      setTimeout(() => {
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/custom-design');
      }, 450);
    } catch (err: any) {
      showAlert({
        type: 'error',
        title: 'Delete failed',
        message: err?.response?.data?.responseMessage || err?.message || 'Could not delete custom design.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      {alertElement}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 }}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/custom-design'))}
          style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 17, fontWeight: '700', color: theme.text }} numberOfLines={1}>
          Custom Design
        </Text>
        <TouchableOpacity
          onPress={() => setMenuOpen(true)}
          disabled={!design || deleting}
          style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="ellipsis-vertical" size={20} color={theme.text} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : !design ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Text style={{ color: theme.text, fontSize: 16, fontWeight: '600' }}>Custom design not found.</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadDesign(true);
              }}
              tintColor={theme.primary}
            />
          }
          contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 20) + 28, gap: 16 }}
        >
          <View style={{ backgroundColor: theme.surface, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: theme.border }}>
            <View style={{ height: 280, backgroundColor: theme.input, alignItems: 'center', justifyContent: 'center' }}>
              {activeImage ? (
                <Image source={{ uri: activeImage }} style={{ width: '100%', height: '100%' }} contentFit="contain" />
              ) : (
                <Image
                  source={isDark ? require('@/assets/logo02.png') : require('@/assets/logo01.png')}
                  style={{ width: 110, height: 110 }}
                  contentFit="contain"
                />
              )}
            </View>
            {images.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: 12, gap: 10 }}>
                {images.map((uri, index) => (
                  <TouchableOpacity
                    key={`${uri}-${index}`}
                    onPress={() => setSelectedImageIdx(index)}
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 10,
                      overflow: 'hidden',
                      borderWidth: 2,
                      borderColor: selectedImageIdx === index ? theme.primary : 'transparent',
                    }}
                  >
                    <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : null}
          </View>

          <View style={{ backgroundColor: theme.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: theme.border, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <Text style={{ fontSize: 20, fontWeight: '800', color: theme.text, flex: 1 }}>{title}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.input, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: isCompleted ? '#22B573' : '#F59E0B' }} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>{statusLabel}</Text>
              </View>
            </View>

            {price > 0 ? (
              <Text style={{ fontSize: 18, fontWeight: '800', color: theme.primary }}>{formatNaira(price)}</Text>
            ) : null}

            {design?.theme ? (
              <Text style={{ fontSize: 13, color: theme.subtext }}>Theme: {String(design.theme)}</Text>
            ) : null}
            {design?.designFor ? (
              <Text style={{ fontSize: 13, color: theme.subtext }}>Designed for: {String(design.designFor)}</Text>
            ) : null}
            {design?.description ? (
              <Text style={{ fontSize: 14, color: theme.text, lineHeight: 20, marginTop: 4 }}>{String(design.description)}</Text>
            ) : null}
          </View>

          <View style={{ backgroundColor: theme.surface, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: theme.border, gap: 12 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }}>Print Options</Text>
            <View>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.subtext, marginBottom: 8 }}>Size</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {STANDARD_SIZES.map((sz) => {
                  const active = selectedSize === sz;
                  return (
                    <TouchableOpacity
                      key={sz}
                      onPress={() => setSelectedSize(sz)}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: active ? theme.primary : theme.border,
                        backgroundColor: active ? `${theme.primary}18` : 'transparent',
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: active ? theme.primary : theme.text }}>{sz}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: theme.subtext }}>Quantity</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <TouchableOpacity
                  onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                  style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: theme.input, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="remove" size={18} color={theme.text} />
                </TouchableOpacity>
                <Text style={{ fontSize: 16, fontWeight: '700', color: theme.text, minWidth: 24, textAlign: 'center' }}>{quantity}</Text>
                <TouchableOpacity
                  onPress={() => setQuantity((q) => q + 1)}
                  style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: theme.input, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="add" size={18} color={theme.text} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => setPrintModalOpen(true)}
            style={{
              backgroundColor: theme.primary,
              borderRadius: 28,
              paddingVertical: 15,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Ionicons name="print-outline" size={20} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>Request to Print</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      <BottomSheetModal visible={menuOpen} onClose={() => setMenuOpen(false)}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: theme.text, marginBottom: 12 }}>Design Options</Text>
        <TouchableOpacity
          onPress={() => {
            setMenuOpen(false);
            setPrintModalOpen(true);
          }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.border }}
        >
          <Ionicons name="print-outline" size={20} color={theme.text} />
          <Text style={{ fontSize: 15, fontWeight: '600', color: theme.text }}>Print Design</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleDeleteDesign}
          disabled={deleting}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}
        >
          <Ionicons name="trash-outline" size={20} color={theme.danger} />
          <Text style={{ fontSize: 15, fontWeight: '600', color: theme.danger }}>
            {deleting ? 'Deleting...' : 'Delete Design'}
          </Text>
        </TouchableOpacity>
      </BottomSheetModal>

      <PrintPreferencesModal
        visible={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        onContinue={handlePrintContinue}
      />
    </SafeAreaView>
  );
}
