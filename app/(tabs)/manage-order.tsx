import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';

import ApiService from '@/services/apiClient';
import { useAuthStore, toProfileType } from '@/store/authStore';
import { useAppAlert } from '@/components/common/AppAlert';
import {
  normalizeManageOrderListResponse,
  normalizePrinterGroupedOrdersToManageItems,
} from '@/lib/orders';
import { formatNaira } from '@/lib/currency';
import type { ManageOrderItem } from '@/types';

const WEB_TABS = [
  { key: 'All Orders', label: 'All Orders' },
  { key: 'Active Orders', label: 'Active Orders' },
  { key: 'Completed', label: 'Completed' },
  { key: 'Cancelled', label: 'Cancelled' },
] as const;

type FilterTab = (typeof WEB_TABS)[number]['key'];

function getStatusBadgeColors(rawStatus: string, status: string, isDark: boolean) {
  const key = (rawStatus || status || '').toUpperCase();
  if (key.includes('COMPLETED') || key.includes('DELIVERED')) {
    return {
      bg: isDark ? '#064E3B' : '#ECFDF5',
      text: isDark ? '#6EE7B7' : '#047857',
      border: isDark ? '#047857' : '#A7F3D0',
    };
  }
  if (key === 'ACTIVE' || key === 'IN_PROGRESS') {
    return {
      bg: isDark ? '#1E3A8A' : '#EFF6FF',
      text: isDark ? '#93C5FD' : '#1D4ED8',
      border: isDark ? '#1D4ED8' : '#BFDBFE',
    };
  }
  if (
    key.includes('CANCEL') ||
    key.includes('REJECT') ||
    key.includes('DECLIN')
  ) {
    return {
      bg: isDark ? '#7F1D1D' : '#FEF2F2',
      text: isDark ? '#FCA5A5' : '#B91C1C',
      border: isDark ? '#991B1B' : '#FECACA',
    };
  }
  return {
    bg: isDark ? '#451A03' : '#FFFBEB',
    text: isDark ? '#FCD34D' : '#B45309',
    border: isDark ? '#92400E' : '#FDE68A',
  };
}

function matchesTab(item: ManageOrderItem, tab: FilterTab): boolean {
  const raw = (item.rawStatus || item.status || '').toUpperCase();
  if (tab === 'All Orders') return true;
  if (tab === 'Completed') {
    return raw === 'COMPLETED' || raw === 'DELIVERED' || item.status === 'Completed';
  }
  if (tab === 'Cancelled') {
    return (
      raw === 'CANCELLED' ||
      raw === 'CANCELED' ||
      raw === 'REJECTED' ||
      raw === 'DECLINED' ||
      item.status === 'Canceled'
    );
  }
  // Active Orders includes REVIEW, ACTIVE, PICKUP_REQUESTED, DELIVER_REQUESTED, AWAITING_CONFIRMATION
  return !matchesTab(item, 'Completed') && !matchesTab(item, 'Cancelled');
}

export default function ManageOrderScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === 'dark';
  const role = useAuthStore((s) => s.role);
  const profileType = toProfileType(role);
  const isPrinter = profileType === 'PRINTER';
  const { element: alertElement } = useAppAlert();

  const [orders, setOrders] = useState<ManageOrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>('All Orders');
  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState<Date | null>(null);
  const [toDate, setToDate] = useState<Date | null>(null);
  const [pickerTarget, setPickerTarget] = useState<'from' | 'to' | null>(null);

  const loadOrders = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        const [ordersRes, groupedRes] = await Promise.all([
          ApiService.getManageOrders({ profileType, page: 0, size: 100 }),
          isPrinter
            ? ApiService.getPrinterGroupedDesigns({ page: 0, size: 50 }).catch(() => null)
            : Promise.resolve(null),
        ]);

        const normalizedOrders = normalizeManageOrderListResponse(ordersRes);
        const groupedResult =
          isPrinter && groupedRes
            ? normalizePrinterGroupedOrdersToManageItems(groupedRes)
            : { groupedDesignItems: [] as ManageOrderItem[], groupedOrderIds: new Set<string>() };

        const groupedDesignIds = new Set<string>();
        groupedResult.groupedDesignItems.forEach((g) => {
          if (g.groupedDesignId != null) groupedDesignIds.add(String(g.groupedDesignId));
        });

        const ungroupedOrders = normalizedOrders.filter((o) => {
          if (groupedResult.groupedOrderIds.has(String(o.id))) return false;
          if (
            isPrinter &&
            o.influencerMerch &&
            groupedResult.groupedDesignItems.length > 0 &&
            groupedDesignIds.size > 0
          ) {
            return false;
          }
          return true;
        });

        setOrders([...groupedResult.groupedDesignItems, ...ungroupedOrders]);
      } catch (err) {
        console.error('Failed to fetch manage orders:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isPrinter, profileType],
  );

  useFocusEffect(
    useCallback(() => {
      void loadOrders(false);
    }, [loadOrders]),
  );

  const tabCounts = useMemo(() => {
    const counts: Record<FilterTab, number> = {
      'All Orders': orders.length,
      'Active Orders': 0,
      Completed: 0,
      Cancelled: 0,
    };
    orders.forEach((o) => {
      if (matchesTab(o, 'Completed')) counts.Completed += 1;
      else if (matchesTab(o, 'Cancelled')) counts.Cancelled += 1;
      else counts['Active Orders'] += 1;
    });
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((item) => {
      if (!matchesTab(item, activeTab)) return false;

      if (q) {
        const haystack = [
          item.title,
          item.customerName,
          item.shopName,
          item.code,
          String(item.id),
          item.rawStatus,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (fromDate || toDate) {
        const rawDateStr = (item as any).createdAt || item.dueOn;
        const parsedDate =
          rawDateStr && rawDateStr !== 'TBD' ? new Date(rawDateStr) : null;
        if (parsedDate && !Number.isNaN(parsedDate.getTime())) {
          if (fromDate) {
            const start = new Date(fromDate);
            start.setHours(0, 0, 0, 0);
            if (parsedDate < start) return false;
          }
          if (toDate) {
            const end = new Date(toDate);
            end.setHours(23, 59, 59, 999);
            if (parsedDate > end) return false;
          }
        }
      }

      return true;
    });
  }, [orders, activeTab, searchQuery, fromDate, toDate]);

  const handlePressOrder = (item: ManageOrderItem) => {
    if (item.isGroupedDesign && item.groupedDesignId) {
      router.push({
        pathname: '/(tabs)/influencer-merch-orders/[designId]',
        params: {
          designId: String(item.groupedDesignId),
          designTitle: item.title,
        },
      });
      return;
    }
    router.push({
      pathname: '/(tabs)/order/[id]',
      params: { id: String(item.id) },
    });
  };

  const bg = isDark ? '#121212' : '#F8F8FB';
  const surface = isDark ? '#1C1C1E' : '#FFFFFF';
  const border = isDark ? '#2C2C2E' : '#E5E7EB';
  const textPrimary = isDark ? '#FFFFFF' : '#111827';
  const textMuted = isDark ? '#9CA3AF' : '#6B7280';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bg }]} edges={['top']}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: surface, borderBottomColor: border },
        ]}
      >
        <TouchableOpacity
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)');
            }
          }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={[
            styles.iconBtn,
            { backgroundColor: isDark ? '#2C2C2E' : '#F3F4F6' },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: textPrimary }]}>
          Manage Orders
        </Text>
        <View style={styles.countChip}>
          <Text style={styles.countChipText}>{orders.length}</Text>
        </View>
      </View>

      {/* Web-style Underline Tabs */}
      <View
        style={[
          styles.tabsBar,
          { backgroundColor: surface, borderBottomColor: border },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContent}
        >
          {WEB_TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[
                  styles.tabItem,
                  active && styles.tabItemActive,
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: active ? '#3E2F8A' : textMuted },
                    active && styles.tabTextActive,
                  ]}
                >
                  {tab.label} ({tabCounts[tab.key]})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: 60 + Math.max(insets.bottom, 20) + 32,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadOrders(true)}
            tintColor="#3E2F8A"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Search + Date Filters */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: surface, borderColor: border },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search order title, client, ID..."
            placeholderTextColor={textMuted}
            style={[styles.searchInput, { color: textPrimary }]}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.dateRow}>
          <TouchableOpacity
            onPress={() => setPickerTarget('from')}
            style={[
              styles.dateField,
              { backgroundColor: surface, borderColor: border },
            ]}
          >
            <Ionicons name="calendar-outline" size={15} color={textMuted} />
            <Text style={[styles.dateText, { color: fromDate ? textPrimary : textMuted }]}>
              {fromDate ? `From: ${fromDate.toISOString().split('T')[0]}` : 'From Date'}
            </Text>
            {fromDate && (
              <TouchableOpacity onPress={() => setFromDate(null)}>
                <Ionicons name="close" size={14} color={textMuted} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setPickerTarget('to')}
            style={[
              styles.dateField,
              { backgroundColor: surface, borderColor: border },
            ]}
          >
            <Ionicons name="calendar-outline" size={15} color={textMuted} />
            <Text style={[styles.dateText, { color: toDate ? textPrimary : textMuted }]}>
              {toDate ? `To: ${toDate.toISOString().split('T')[0]}` : 'To Date'}
            </Text>
            {toDate && (
              <TouchableOpacity onPress={() => setToDate(null)}>
                <Ionicons name="close" size={14} color={textMuted} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </View>

        {isPrinter && (
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/influencer-merch-orders')}
            style={[
              styles.influencerBanner,
              { backgroundColor: isDark ? '#251E42' : '#F4F1FC' },
            ]}
          >
            <Ionicons name="sparkles" size={18} color="#3E2F8A" />
            <Text
              style={[
                styles.influencerBannerText,
                { color: isDark ? '#D5CBFF' : '#3E2F8A' },
              ]}
            >
              View Influencer Merch Design Batches
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#3E2F8A" />
          </TouchableOpacity>
        )}

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#3E2F8A"
            style={{ marginTop: 48 }}
          />
        ) : filteredOrders.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: surface, borderColor: border },
            ]}
          >
            <Ionicons name="receipt-outline" size={44} color="#9CA3AF" />
            <Text style={[styles.emptyTitle, { color: textPrimary }]}>
              No orders found
            </Text>
            <Text style={[styles.emptySubtitle, { color: textMuted }]}>
              Orders matching your selected filter will appear here.
            </Text>
          </View>
        ) : (
          filteredOrders.map((item) => {
            const rawLabel = (item.rawStatus || item.status || 'REVIEW').toUpperCase();
            const badge = getStatusBadgeColors(rawLabel, item.status, isDark);

            return (
              <TouchableOpacity
                key={`${item.isGroupedDesign ? 'grp' : 'ord'}-${item.id}`}
                activeOpacity={0.85}
                onPress={() => handlePressOrder(item)}
                style={[
                  styles.orderCard,
                  { backgroundColor: surface, borderColor: border },
                ]}
              >
                {/* Row 1: Order Title + Influencer badge + StatusChip */}
                <View style={styles.cardTopRow}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <View style={styles.titleRow}>
                      <Text
                        numberOfLines={1}
                        style={[styles.cardTitle, { color: textPrimary }]}
                      >
                        {item.title}
                      </Text>
                      {(item.influencerMerch || item.isGroupedDesign) && (
                        <View style={styles.influencerTag}>
                          <Text style={styles.influencerTagText}>Influencer</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.counterparty, { color: textMuted }]}>
                      {(isPrinter ? item.customerName || item.shopName : item.shopName) ||
                        (isPrinter ? 'Customer' : 'Berrystamp')}{' '}
                      • #{item.code || item.id}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusChip,
                      { backgroundColor: badge.bg, borderColor: badge.border },
                    ]}
                  >
                    <Text style={[styles.statusChipText, { color: badge.text }]}>
                      {item.isGroupedDesign
                        ? `${item.orderCount || 1} Orders`
                        : rawLabel.replace(/_/g, ' ')}
                    </Text>
                  </View>
                </View>

                {/* Row 2: Due date, Amount & Payment Verification Pill */}
                <View style={[styles.cardBottomRow, { borderTopColor: border }]}>
                  <View>
                    <Text style={[styles.metaLabel, { color: textMuted }]}>
                      Due On: {item.dueOn || 'TBD'}
                    </Text>
                    <Text style={[styles.amountText, { color: '#3E2F8A' }]}>
                      {item.isGroupedDesign
                        ? `Tap to view ${item.orderCount || 1} orders`
                        : formatNaira(Number(item.amount || 0))}
                    </Text>
                  </View>

                  {!item.isGroupedDesign && (
                    <View
                      style={[
                        styles.paidPill,
                        {
                          backgroundColor: item.paid
                            ? isDark
                              ? '#064E3B'
                              : '#ECFDF5'
                            : isDark
                              ? '#27272A'
                              : '#F3F4F6',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.paidPillText,
                          {
                            color: item.paid
                              ? isDark
                                ? '#6EE7B7'
                                : '#047857'
                              : textMuted,
                          },
                        ]}
                      >
                        {item.paid ? 'PAYMENT VERIFIED' : 'NOT PAID YET'}
                      </Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {pickerTarget && (
        <DateTimePicker
          value={(pickerTarget === 'from' ? fromDate : toDate) || new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(_e, selected) => {
            if (selected) {
              if (pickerTarget === 'from') setFromDate(selected);
              else setToDate(selected);
            }
            setPickerTarget(null);
          }}
        />
      )}

      {alertElement}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    marginLeft: 12,
  },
  countChip: {
    backgroundColor: '#EFEBF9',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countChipText: {
    color: '#3E2F8A',
    fontSize: 13,
    fontWeight: '700',
  },
  tabsBar: {
    borderBottomWidth: 1,
  },
  tabsContent: {
    paddingHorizontal: 16,
    gap: 20,
  },
  tabItem: {
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: '#3E2F8A',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    fontWeight: '800',
  },
  scroll: { flex: 1 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    marginLeft: 8,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  dateField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    height: 40,
    paddingHorizontal: 10,
  },
  dateText: {
    flex: 1,
    fontSize: 12,
    marginLeft: 6,
  },
  influencerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  influencerBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCard: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 28,
    padding: 32,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 10,
  },
  emptySubtitle: {
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  orderCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    flexShrink: 1,
  },
  influencerTag: {
    backgroundColor: '#FEF3C7',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  influencerTagText: {
    color: '#92400E',
    fontSize: 10,
    fontWeight: '700',
  },
  counterparty: {
    fontSize: 12,
    fontWeight: '500',
  },
  statusChip: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusChipText: {
    fontSize: 10,
    fontWeight: '800',
  },
  cardBottomRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  metaLabel: {
    fontSize: 11,
    marginBottom: 2,
  },
  amountText: {
    fontSize: 15,
    fontWeight: '800',
  },
  paidPill: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  paidPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
});
