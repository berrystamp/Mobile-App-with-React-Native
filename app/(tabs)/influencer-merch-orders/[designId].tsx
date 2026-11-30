import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';

import ApiService from '@/services/apiClient';
import { formatNaira } from '@/lib/currency';
import { resolveImageUri } from '@/lib/designs';

interface GroupedBatchOrder {
  id: number;
  title: string;
  customerName: string;
  customerAvatar?: string;
  status: string;
  paid: boolean;
  amount: number;
  quantity: number;
  colour?: string;
  size?: string;
  dueDate?: string;
}

export default function GroupedDesignOrdersScreen() {
  const router = useRouter();
  const isDark = useColorScheme() === 'dark';
  const { designId, designTitle } = useLocalSearchParams<{
    designId?: string;
    designTitle?: string;
  }>();

  const [orders, setOrders] = useState<GroupedBatchOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const loadGroupedOrders = useCallback(
    async (isRefresh = false) => {
      if (!designId) {
        setLoading(false);
        return;
      }
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        let rawList: any[] = [];
        try {
          const res = await ApiService.getPrinterGroupedOrders(Number(designId));
          rawList =
            res?.responseBody?.content ??
            res?.responseBody?.orders ??
            res?.responseBody ??
            res?.content ??
            (Array.isArray(res) ? res : []);
        } catch {
          const fallbackRes = await ApiService.getInfluencerMerchDesignOrders(designId, { page: 0, size: 50 });
          const allFallback: any[] =
            fallbackRes?.responseBody?.content ??
            fallbackRes?.responseBody ??
            [];
          rawList = allFallback;
        }

        const mapped: GroupedBatchOrder[] = (Array.isArray(rawList) ? rawList : []).map(
          (item: any) => {
            const customer =
              item?.customerProfile ||
              item?.customer ||
              item?.buyer ||
              item?.orderRequest?.customerProfile ||
              {};
            const customerName =
              `${customer?.firstName || ''} ${customer?.lastName || ''}`.trim() ||
              customer?.username ||
              item?.customerName ||
              'Customer';
            const printReq =
              item?.orderRequest?.printOrderRequest ||
              item?.printOrderRequest ||
              item?.orderRequest ||
              {};
            return {
              id: Number(item?.id ?? item?.orderId ?? 0),
              title: String(item?.title || designTitle || printReq?.designTitle || 'Influencer Merch'),
              customerName,
              customerAvatar: resolveImageUri(customer?.profilePicturePath || ''),
              status: String(item?.orderStatus || item?.status || 'ACTIVE').toUpperCase(),
              paid: Boolean(item?.paid),
              amount: Number(item?.totalAmount ?? item?.amount ?? 0),
              quantity: Number(printReq?.quantity ?? item?.quantity ?? 1),
              colour: printReq?.colour || item?.colour || '',
              size: printReq?.size || item?.size || '',
              dueDate: item?.deliveryDate ? String(item.deliveryDate).split('T')[0] : 'TBD',
            };
          },
        );

        setOrders(mapped.filter((o) => o.id > 0));
      } catch (err) {
        console.error('Failed to load grouped orders:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [designId, designTitle],
  );

  useFocusEffect(
    useCallback(() => {
      void loadGroupedOrders(false);
    }, [loadGroupedOrders]),
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.customerName.toLowerCase().includes(q) ||
        o.title.toLowerCase().includes(q) ||
        String(o.id).includes(q),
    );
  }, [orders, searchQuery]);

  const bg = isDark ? '#121212' : '#F8F8FB';
  const surface = isDark ? '#1C1C1E' : '#FFFFFF';
  const border = isDark ? '#2C2C2E' : '#E5E7EB';
  const textPrimary = isDark ? '#FFFFFF' : '#111827';
  const textMuted = isDark ? '#9CA3AF' : '#6B7280';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bg }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: surface, borderBottomColor: border }]}>
        <TouchableOpacity
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)/manage-order');
            }
          }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={[styles.backBtn, { backgroundColor: isDark ? '#2C2C2E' : '#F3F4F6' }]}
        >
          <Ionicons name="arrow-back" size={20} color={textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text numberOfLines={1} style={[styles.headerTitle, { color: textPrimary }]}>
            {designTitle || 'Grouped Design Orders'}
          </Text>
          <Text style={{ fontSize: 12, color: textMuted }}>
            {orders.length} customer order{orders.length === 1 ? '' : 's'}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadGroupedOrders(true)}
            tintColor="#3E2F8A"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.searchWrap, { backgroundColor: surface, borderColor: border }]}>
          <Ionicons name="search-outline" size={18} color={textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search customer or order ID..."
            placeholderTextColor={textMuted}
            style={[styles.searchInput, { color: textPrimary }]}
          />
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#3E2F8A" style={{ marginTop: 48 }} />
        ) : filtered.length === 0 ? (
          <View style={[styles.emptyState, { backgroundColor: surface, borderColor: border }]}>
            <Ionicons name="albums-outline" size={42} color={textMuted} />
            <Text style={[styles.emptyTitle, { color: textPrimary }]}>
              No orders for this design yet
            </Text>
          </View>
        ) : (
          filtered.map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.85}
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/order/[id]',
                  params: { id: String(item.id) },
                })
              }
              style={[styles.card, { backgroundColor: surface, borderColor: border }]}
            >
              <View style={styles.cardTopRow}>
                <View style={styles.userRow}>
                  {item.customerAvatar ? (
                    <Image
                      source={{ uri: item.customerAvatar }}
                      style={styles.avatar}
                      contentFit="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.avatar,
                        {
                          backgroundColor: '#EFEBF9',
                          alignItems: 'center',
                          justifyContent: 'center',
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#3E2F8A' }}>
                        {item.customerName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.username, { color: textPrimary }]}>
                      {item.customerName}
                    </Text>
                    <Text style={{ fontSize: 11, color: textMuted }}>
                      Order #{item.id}
                    </Text>
                  </View>
                </View>

                <View style={styles.statusBadge}>
                  <Text style={styles.statusText}>{item.status.replace(/_/g, ' ')}</Text>
                </View>
              </View>

              <Text style={[styles.itemTitle, { color: textPrimary }]}>{item.title}</Text>

              <View style={styles.metaGrid}>
                <View style={styles.metaCol}>
                  <Text style={[styles.metaLabel, { color: textMuted }]}>Quantity</Text>
                  <Text style={[styles.metaValue, { color: textPrimary }]}>{item.quantity}</Text>
                </View>
                <View style={styles.metaCol}>
                  <Text style={[styles.metaLabel, { color: textMuted }]}>Variant</Text>
                  <Text style={[styles.metaValue, { color: textPrimary }]}>
                    {[item.colour, item.size].filter(Boolean).join(' / ') || 'Standard'}
                  </Text>
                </View>
                <View style={styles.metaCol}>
                  <Text style={[styles.metaLabel, { color: textMuted }]}>Due Date</Text>
                  <Text style={[styles.metaValue, { color: textPrimary }]}>{item.dueDate}</Text>
                </View>
              </View>

              <View
                style={{
                  marginTop: 8,
                  paddingTop: 8,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: border,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#3E2F8A' }}>
                  {formatNaira(item.amount)}
                </Text>
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '800',
                    color: item.paid ? '#047857' : textMuted,
                  }}
                >
                  {item.paid ? 'PAYMENT VERIFIED' : 'NOT PAID YET'}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    height: 44,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  searchInput: { flex: 1, fontSize: 14, marginLeft: 8 },
  emptyState: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 32,
    padding: 32,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', marginTop: 12, textAlign: 'center' },
  card: {
    borderRadius: 14,
    marginBottom: 12,
    padding: 14,
    borderWidth: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, marginRight: 8 },
  avatar: { width: 32, height: 32, borderRadius: 16 },
  username: { fontSize: 13, fontWeight: '700' },
  statusBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: '#EFF6FF',
  },
  statusText: { fontSize: 10, fontWeight: '800', color: '#1D4ED8' },
  itemTitle: { fontSize: 14, fontWeight: '700', marginBottom: 8 },
  metaGrid: { flexDirection: 'row' },
  metaCol: { flex: 1 },
  metaLabel: { fontSize: 11, marginBottom: 2 },
  metaValue: { fontSize: 12, fontWeight: '600' },
});
