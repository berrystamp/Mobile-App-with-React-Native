import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View
} from 'react-native';

import type { CollectionItem, ReviewItem, TabType } from '@/components/shop/types';
import { fetchShopData, toAbsoluteImage, toCountLabel, unwrapList } from '@/components/shop/utils';
import { formatNaira } from '@/lib/currency';
import { isInfluencerDesign } from '@/lib/designs';
import { useShareAfterDismiss } from '@/hooks/use-share-after-dismiss';
import { resourceShareUrl, shareResourceLink } from '@/lib/sharing';
import { upsertLocalConversation } from '@/lib/localConversations';
import ApiService from '@/services/apiClient';
import { toProfileType, useAuthStore } from '@/store/authStore';
import * as ImagePicker from 'expo-image-picker';
import { Image as ExpoImage } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// ─── Constants ────────────────────────────────────────────────────────────────
const PRIMARY = '#4732A1';
const SPECIALIZATIONS = [
  'Geometry art', 'Abstract art', 'Line art', 'Illustration',
  'Contemporary art', 'Minimal art', 'Creative art', 'Animation',
  'Animal art', 'Potrait art', 'Fractal art', 'Fantasy art',
];
const DESIGN_CATEGORIES = [
  'Minimalist', 'Abstract', 'Conceptual', 'Fun & Playful',
  'Nature', 'Typography', 'Feminine', 'Masculine', 'Kiddies',
];
const SOCIAL_APPS = [
  { name: 'WhatsApp Status', icon: 'logo-whatsapp' as const, color: '#25D366' },
  { name: 'WhatsApp', icon: 'logo-whatsapp' as const, color: '#25D366' },
  { name: 'Snapchat', icon: 'logo-snapchat' as const, color: '#FFFC00' },
  { name: 'TikTok', icon: 'musical-notes' as const, color: '#010101' },
  { name: 'Instagram', icon: 'logo-instagram' as const, color: '#E1306C' },
  { name: 'Facebook', icon: 'logo-facebook' as const, color: '#1877F2' },
  { name: 'Messenger', icon: 'chatbubble-ellipses' as const, color: '#0084FF' },
];

// ─── Theme helper ─────────────────────────────────────────────────────────────
function useTheme(isDark: boolean) {
  return {
    background: isDark ? '#111113' : '#F6F6F8',
    surface: isDark ? '#1A1A1E' : '#FFFFFF',
    text: isDark ? '#F3F3F5' : '#282433',
    muted: isDark ? '#A9A9B1' : '#7A7687',
    border: isDark ? '#2B2B31' : '#E9E6F3',
    primary: PRIMARY,
    red: '#E53935',
    inputBg: isDark ? '#232328' : '#F3F3F7',
  };
}

// ─── Sheet handle ─────────────────────────────────────────────────────────────
// iOS must finish dismissing its modal before presenting the native share sheet.

function SheetHandle() {
  return <View style={{ width: 48, height: 4, borderRadius: 2, backgroundColor: '#CFCFD6', alignSelf: 'center', marginTop: 12, marginBottom: 8 }} />;
}

// ─── Sheet row action ─────────────────────────────────────────────────────────
function SheetRow({ label, icon, color, onPress }: { label: string; icon?: any; color?: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#EFEFF4' }}>
      {icon ? <Ionicons name={icon} size={20} color={color || '#444'} style={{ marginRight: 14 }} /> : null}
      <Text style={{ fontSize: 16, fontWeight: '500', color: color || '#1E2031' }}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── InfluencerBadge ──────────────────────────────────────────────────────────
// Shown on designs with Influencer Merch enabled (fixed pricing, direct
// checkout, an assigned printer, instant purchase — no negotiation needed).
function InfluencerBadge() {
  return (
    <View style={{ position: 'absolute', bottom: 6, left: 6, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#0050BA', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}>
      <MaterialCommunityIcons name="crown" size={12} color="#fff" />
      <Text style={{ fontSize: 11, fontWeight: '600', color: '#fff' }}>Influencer</Text>
    </View>
  );
}

// ─── DesignCard ───────────────────────────────────────────────────────────────
function DesignCard({ item, theme, readOnly, username, onMenu, onPress }: { item: any; theme: ReturnType<typeof useTheme>; readOnly: boolean; username: string; onMenu: () => void; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.88} style={{ width: '48.5%', borderRadius: 12, marginBottom: 12, backgroundColor: theme.surface, overflow: 'hidden' }}>
      <View style={{ position: 'relative' }}>
        {item.imagePath ? (
          <ExpoImage source={{ uri: item.imagePath }} style={{ width: '100%', height: 120, backgroundColor: theme.inputBg }} contentFit="cover" cachePolicy="memory-disk" transition={120} />
        ) : (
          <View style={{ width: '100%', height: 120, backgroundColor: theme.inputBg, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="image-outline" size={28} color={theme.muted} />
          </View>
        )}
        {item.locked && (
          <View style={{ position: 'absolute', top: 6, left: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.88)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="lock-closed" size={13} color={theme.primary} />
          </View>
        )}
        {item.influencerMerch ? <InfluencerBadge /> : null}
        {!readOnly && (
          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation?.();
              onMenu();
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="ellipsis-horizontal" size={16} color="#444" />
          </TouchableOpacity>
        )}
      </View>
      <View style={{ padding: 8 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: theme.text }} numberOfLines={1}>{item.title || 'Untitled'}</Text>
        <Text style={{ fontSize: 12, color: theme.muted, marginTop: 2 }} numberOfLines={1}>By {username}</Text>
        {item.price ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.primary }}>{formatNaira(item.price)}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {item.influencerMerch ? <MaterialCommunityIcons name="crown" size={13} color="#F9A70D" /> : null}
              {item.locked ? <Ionicons name="lock-closed" size={13} color={theme.primary} /> : null}
            </View>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

// ─── CollectionCard ───────────────────────────────────────────────────────────
function CollectionCard({ item, theme, onMenu, onPress, readOnly }: { item: CollectionItem; theme: ReturnType<typeof useTheme>; onMenu: () => void; onPress: () => void; readOnly: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.88} style={{ width: '48.5%', borderRadius: 12, marginBottom: 12, backgroundColor: theme.surface, overflow: 'hidden' }}>
      <View style={{ position: 'relative', width: '100%', height: 120, backgroundColor: theme.inputBg, alignItems: 'center', justifyContent: 'center' }}>
        {item.imagePath ? (
          <ExpoImage source={{ uri: item.imagePath }} style={{ width: '100%', height: '100%' }} contentFit="cover" cachePolicy="memory-disk" transition={120} />
        ) : (
          <Ionicons name="albums-outline" size={28} color={theme.muted} />
        )}
        {!readOnly && (
          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation?.();
              onMenu();
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="ellipsis-horizontal" size={16} color="#444" />
          </TouchableOpacity>
        )}
      </View>
      <View style={{ padding: 8 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: theme.text }} numberOfLines={1}>{item.name}</Text>
        <Text style={{ fontSize: 12, color: theme.muted, marginTop: 2 }}>{toCountLabel(item.designCount, 'design')}</Text>
      </View>
    </TouchableOpacity>
  );
}

// ─── QuickActionsSheet ────────────────────────────────────────────────────────
function QuickActionsSheet({ visible, theme, onClose, onCreateCollection, onUploadDesign }: { visible: boolean; theme: ReturnType<typeof useTheme>; onClose: () => void; onCreateCollection: () => void; onUploadDesign: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={S.backdrop} onPress={onClose}>
        <Pressable style={[S.sheet, { backgroundColor: theme.surface }]} onPress={(e) => e.stopPropagation()}>
          <SheetHandle />
          <Text style={[S.sheetTitle, { color: theme.text }]}>Quick Actions</Text>
          <SheetRow color={theme.text} label="Create Collection" icon="albums-outline" onPress={() => { onClose(); onCreateCollection(); }} />
          {/* <SheetRow color={theme.text} label="Upload Design" icon="cloud-upload-outline" onPress={() => { onClose(); onUploadDesign(); }} /> */}
          <View style={{ height: 10 }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── DesignMenuSheet ──────────────────────────────────────────────────────────
function DesignMenuSheet({ visible, theme, onClose, onUpdate, onAddToCollection, onInsights, onShare, onDelete }: {
  visible: boolean; theme: ReturnType<typeof useTheme>; onClose: () => void;
  onUpdate: () => void; onAddToCollection: () => void; onInsights: () => void; onShare: () => void; onDelete: () => void;
}) {
  const sharing = useShareAfterDismiss(visible);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onDismiss={sharing.onDismiss}>
      <Pressable style={S.backdrop} onPress={onClose}>
        <Pressable style={[S.sheet, { backgroundColor: theme.surface }]} onPress={(e) => e.stopPropagation()}>
          <SheetHandle />
          {/* <SheetRow color={theme.text} label="Update Design" icon="create-outline" onPress={() => { onClose(); onUpdate(); }} /> */}
          <SheetRow color={theme.text} label="Add to collection" icon="add-circle-outline" onPress={() => { onClose(); onAddToCollection(); }} />
          <SheetRow color={theme.text} label="View post insights" icon="bar-chart-outline" onPress={() => sharing.share(onInsights, onClose)} />
          <SheetRow color={theme.text} label="Share design" icon="share-social-outline" onPress={() => sharing.share(onShare, onClose)} />
          <SheetRow label="Delete Design" icon="trash-outline" color={theme.red} onPress={() => { onClose(); onDelete(); }} />
          <View style={{ height: 10 }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── CollectionMenuSheet ──────────────────────────────────────────────────────
function CollectionMenuSheet({ visible, theme, onClose, onUpdate, onShare, onDelete }: {
  visible: boolean; theme: ReturnType<typeof useTheme>; onClose: () => void;
  onUpdate: () => void; onShare: () => void; onDelete: () => void;
}) {
  const insets = useSafeAreaInsets();
  const sharing = useShareAfterDismiss(visible);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onDismiss={sharing.onDismiss}>
      <Pressable style={S.backdrop} onPress={onClose}>
        <Pressable style={[S.sheet, { backgroundColor: theme.surface, paddingBottom: Math.max(insets.bottom, 12) }]} onPress={(e) => e.stopPropagation()}>
          <SheetHandle />
          <SheetRow color={theme.text} label="Update Collection" icon="create-outline" onPress={() => { onClose(); onUpdate(); }} />
          <SheetRow color={theme.text} label="Share collection" icon="share-social-outline" onPress={() => sharing.share(onShare, onClose)} />
          <SheetRow label="Delete Collection" icon="trash-outline" color={theme.red} onPress={() => { onClose(); onDelete(); }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── DeleteConfirmModal ───────────────────────────────────────────────────────
function DeleteConfirmModal({ visible, theme, isDesign, loading, onClose, onConfirm }: {
  visible: boolean; theme: ReturnType<typeof useTheme>; isDesign: boolean; loading: boolean; onClose: () => void; onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={S.centerOverlay}>
        <View style={[S.centerCard, { backgroundColor: theme.surface }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text }}>Delete</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={theme.muted} /></TouchableOpacity>
          </View>
          <Text style={{ fontSize: 14, color: theme.muted, lineHeight: 20, marginBottom: 24 }}>
            {isDesign
              ? 'Are you sure you want to delete this design? The design will no longer be found in your shop.'
              : 'Are you sure you want to delete this collection? All designs inside will be unlinked.'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TouchableOpacity onPress={onClose} style={[S.outlineBtn, { flex: 1, borderColor: theme.border }]}>
              <Text style={{ color: theme.text, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onConfirm} disabled={loading} style={[S.filledBtn, { flex: 1, backgroundColor: theme.red }]}>
              {loading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Delete</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── PaymentPromptModal ───────────────────────────────────────────────────────
function PaymentPromptModal({ visible, theme, onClose, onAddNow }: { visible: boolean; theme: ReturnType<typeof useTheme>; onClose: () => void; onAddNow: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={S.centerOverlay}>
        <View style={[S.centerCard, { backgroundColor: theme.surface }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text }}>Payment</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={theme.muted} /></TouchableOpacity>
          </View>
          <Text style={{ fontSize: 14, color: theme.muted, lineHeight: 20, marginBottom: 24 }}>
            Add your payment details in order to get your shop visible to prospect customers.
          </Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TouchableOpacity onPress={onClose} style={[S.outlineBtn, { flex: 1, borderColor: theme.border }]}>
              <Text style={{ color: theme.muted, fontWeight: '600' }}>Do it later</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onAddNow} style={[S.filledBtn, { flex: 1, backgroundColor: theme.primary }]}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>Add Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── PostInsightSheet ─────────────────────────────────────────────────────────
function PostInsightSheet({ visible, theme, insight, loading, onClose }: { visible: boolean; theme: ReturnType<typeof useTheme>; insight: any; loading: boolean; onClose: () => void }) {
  const rawBody = insight?.responseBody?.insight || insight?.responseBody?.data || insight?.responseBody || insight?.data || insight?.insight || insight || {};
  const body = rawBody?.metrics || rawBody?.analytics || rawBody?.postInsight || rawBody?.insight || rawBody;
  const numberValue = (...values: any[]) => {
    const value = values.find((item) => item !== undefined && item !== null && item !== '');
    if (value === undefined) return null;
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric >= 0 ? numeric : null;
  };
  const accountReached = numberValue(body?.accountReached, body?.accountsReached, body?.accounts_reached, body?.reach, body?.totalAccountsReached, body?.totalReach);
  const postClicks = numberValue(body?.postClicks, body?.clicks, body?.profileClicks, body?.totalClicks, body?.linkClicks);
  const noOfSales = numberValue(body?.sales, body?.noOfSales, body?.numberOfSales, body?.totalSales, body?.salesCount);
  const totalImpressions = numberValue(body?.totalImpressions, body?.impressions, body?.views, body?.totalViews, body?.viewCount);
  const followersPct = numberValue(body?.followersReachedPercentage, body?.followersPercentage, body?.followersReachPercentage);
  const nonFollowersPct = numberValue(body?.nonFollowersReachedPercentage, body?.nonFollowersPercentage, body?.nonFollowersReachPercentage);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={S.backdrop} activeOpacity={1} onPress={onClose}>
        <View style={[S.sheet, { backgroundColor: theme.surface }]}>
          <SheetHandle />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text }}>Post Insight</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={theme.muted} /></TouchableOpacity>
          </View>
          {loading ? (
            <ActivityIndicator size="large" color={theme.primary} style={{ marginVertical: 32 }} />
          ) : !insight ? (
            <Text style={{ color: theme.muted, textAlign: 'center', padding: 24 }}>Post insights are unavailable. Please try again later.</Text>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ paddingHorizontal: 20 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 }}>Interaction & Analytics</Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 }}>
                  {[
                    { label: 'Account reached', value: accountReached },
                    { label: 'Post clicks', value: postClicks },
                    { label: 'No of Sales', value: noOfSales },
                  ].map((stat) => (
                    <View key={stat.label} style={{ flex: 1, alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 10, padding: 12, marginHorizontal: 4 }}>
                      <Text style={{ fontSize: 20, fontWeight: '800', color: theme.text }}>{stat.value ?? 'N/A'}</Text>
                      <Text style={{ fontSize: 11, color: theme.muted, textAlign: 'center', marginTop: 4 }}>{stat.label}</Text>
                    </View>
                  ))}
                </View>
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 }}>Impression & Discovery</Text>
                <View style={{ backgroundColor: theme.inputBg, borderRadius: 10, padding: 14, gap: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: theme.text, fontSize: 14 }}>Total impressions</Text>
                    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>{totalImpressions ?? 'N/A'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: theme.text, fontSize: 14 }}>Followers account reached</Text>
                    <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 14 }}>{followersPct == null ? 'N/A' : `${followersPct}%`}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: theme.text, fontSize: 14 }}>Non-followers account reached</Text>
                    <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 14 }}>{nonFollowersPct == null ? 'N/A' : `${nonFollowersPct}%`}</Text>
                  </View>
                </View>
              </View>
              <View style={{ height: 32 }} />
            </ScrollView>
          )}
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ─── ShareSheet ───────────────────────────────────────────────────────────────
function ShareSheet({ visible, theme, title, onClose, conversations }: { visible: boolean; theme: ReturnType<typeof useTheme>; title: string; onClose: () => void; conversations: any[] }) {
  const handleShare = async (platform?: string) => {
    onClose();
    await Share.share({ message: title });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={S.backdrop} activeOpacity={1} onPress={onClose}>
        <View style={[S.sheet, { backgroundColor: theme.surface }]}>
          <SheetHandle />
          <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: theme.text, marginBottom: 12 }}>Send to</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {conversations.slice(0, 8).map((c: any, i: number) => (
                <TouchableOpacity key={i} onPress={() => handleShare()} style={{ alignItems: 'center', marginRight: 16 }}>
                  {c.avatar ? (
                    <Image source={{ uri: c.avatar }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: theme.inputBg }} />
                  ) : (
                    <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: theme.inputBg, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="person" size={22} color={theme.muted} />
                    </View>
                  )}
                  <Text style={{ fontSize: 11, color: theme.muted, marginTop: 4, maxWidth: 52 }} numberOfLines={1}>{c.name || 'User'}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.border, marginHorizontal: 20, marginBottom: 12 }} />
          <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: theme.text, marginBottom: 12 }}>Share to</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {SOCIAL_APPS.map((app) => (
                <TouchableOpacity key={app.name} onPress={() => handleShare(app.name)} style={{ alignItems: 'center', marginRight: 20 }}>
                  <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: app.color + '22', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={app.icon} size={24} color={app.color} />
                  </View>
                  <Text style={{ fontSize: 11, color: theme.muted, marginTop: 4, maxWidth: 60, textAlign: 'center' }} numberOfLines={2}>{app.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={{ height: 24 }} />
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ─── AddToCollectionSheet ─────────────────────────────────────────────────────
function AddToCollectionSheet({ visible,collectionItems, theme, designId, onClose }: { visible: boolean; theme: ReturnType<typeof useTheme>;collectionItems:any; designId: string | number | null; onClose: () => void }) {
  const [selected, setSelected] = useState<string | number | null>(null);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState(false);


  const handleAdd = async () => {
    if (!selected || !designId) return;
    setAdding(true);
    try {
      await ApiService.addDesignToCollection({ designId, collectionId: selected });
      setToast(true);
      setTimeout(() => { setToast(false); onClose(); }, 2000);
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.responseMessage || e?.message || 'Failed to add to collection');
    } finally {
      setAdding(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={S.backdrop} activeOpacity={1} onPress={onClose}>
        <View style={[S.sheet, { backgroundColor: theme.surface, maxHeight: '80%' }]}>
          <SheetHandle />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 4 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text }}>Add to collection</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={theme.muted} /></TouchableOpacity>
          </View>
          <Text style={{ fontSize: 13, color: theme.muted, paddingHorizontal: 20, marginBottom: 16 }}>Select preferred collection to keep your design</Text>
          {loading ? (
            <ActivityIndicator size="large" color={theme.primary} style={{ marginVertical: 32 }} />
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} style={{ paddingHorizontal: 16 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {collectionItems.map((col:any) => (
                  <TouchableOpacity key={String(col.id)} onPress={() => setSelected(col.id)} style={{ width: '48%', borderRadius: 10, marginBottom: 12, borderWidth: 2, borderColor: selected === col.id ? theme.primary : 'transparent', overflow: 'hidden', backgroundColor: theme.inputBg }}>
                    {col.imagePath ? (
                      <Image source={{ uri: col.imagePath }} style={{ width: '100%', height: 90 }} resizeMode="contain" />
                    ) : (
                      <View style={{ width: '100%', height: 90, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="albums-outline" size={28} color={theme.muted} />
                      </View>
                    )}
                    <View style={{ padding: 8 }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text }} numberOfLines={1}>{col.name}</Text>
                      <Text style={{ fontSize: 11, color: theme.muted }}>{toCountLabel(col.designCount, 'design')}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ height: 10 }} />
            </ScrollView>
          )}
          <View style={{ paddingHorizontal: 20, paddingBottom: 24, paddingTop: 8 }}>
            <TouchableOpacity onPress={handleAdd} disabled={!selected || adding} style={[S.filledBtn, { backgroundColor: selected ? theme.primary : theme.muted }]}>
              {adding ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Add to collection</Text>}
            </TouchableOpacity>
          </View>
          {toast ? (
            <View style={{ position: 'absolute', bottom: 90, left: 20, right: 20, backgroundColor: '#1B8A4E', borderRadius: 10, flexDirection: 'row', alignItems: 'center', padding: 14 }}>
              <Ionicons name="checkmark-circle" size={20} color="#fff" style={{ marginRight: 10 }} />
              <Text style={{ color: '#fff', fontWeight: '600' }}>Design added to collection successfully!</Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ─── EditProfileSheet ─────────────────────────────────────────────────────────
function EditProfileSheet({ visible, theme, profile, onClose, onSaved }: { visible: boolean; theme: ReturnType<typeof useTheme>; profile: any; onClose: () => void; onSaved: (updated: any) => void }) {
  const [shopName, setShopName] = useState('');
  const [bio, setBio] = useState('');
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [selectedSpecs, setSelectedSpecs] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [previousVisible, setPreviousVisible] = useState(visible);
  const [previousProfile, setPreviousProfile] = useState(profile);

  if (visible !== previousVisible || (visible && profile !== previousProfile)) {
    setPreviousVisible(visible);
    setPreviousProfile(profile);
    if (visible && profile) {
      // Use fullName for shop brand name mapping if available
      setShopName(profile.fullName || profile.username || '');
      setBio(profile.bio || '');
      setSelectedSpecs(Array.isArray(profile.categories) ? profile.categories : []);
      setCoverUri(null);
      setAvatarUri(null);
    }
  }

  const pickImage = async (type: 'cover' | 'avatar') => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
    if (!result.canceled && result.assets[0]) {
      if (type === 'cover') setCoverUri(result.assets[0].uri);
      else setAvatarUri(result.assets[0].uri);
    }
  };

  const toggleSpec = (spec: string) => {
    setSelectedSpecs((prev) => prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]);
  };

 const handleSave = async () => {
  setSaving(true);
  try {
    let coverPath = profile?.cover || '';
    let avatarPath = profile?.avatar || '';
    if (coverUri) {
      const uploaded = await ApiService.uploadSingleFile(coverUri);
      coverPath = uploaded?.path || uploaded?.url || uploaded?.originalFilePath || coverUri;
    }
    if (avatarUri) {
      const uploaded = await ApiService.uploadSingleFile(avatarUri);
      avatarPath = uploaded?.path || uploaded?.url || uploaded?.originalFilePath || avatarUri;
    }
    await ApiService.updateMyProfile({
      name: shopName.trim(),
      bio: bio.trim(),
      categories: selectedSpecs,
      ...(coverPath ? { coverPic: coverPath.replace("https://berry-stamp-prod.s3.amazonaws.com/", "") } : {}),
      ...(avatarPath ? { profilePic: avatarPath.replace("https://berry-stamp-prod.s3.amazonaws.com/", "") } : {}),
    });

    // pass the locally-known new values straight back up
    onSaved({
      fullName: shopName.trim(),
      bio: bio.trim(),
      categories: selectedSpecs,
      cover: coverUri || profile?.cover,
      avatar: avatarUri || profile?.avatar,
    });
    onClose();
  } catch (e: any) {
    Alert.alert('Save failed', e?.response?.data?.responseMessage || e?.message || 'Please try again.');
  } finally {
    setSaving(false);
  }
};

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[S.backdrop, { justifyContent: 'flex-end' }]}>
        <View style={[S.sheet, { backgroundColor: theme.surface, maxHeight: '92%' }]}>
          <SheetHandle />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text }}>Edit Profile</Text>
            <TouchableOpacity onPress={handleSave} disabled={saving}>
              {saving ? <ActivityIndicator size="small" color={theme.primary} /> : <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 15 }}>Save</Text>}
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ paddingHorizontal: 20 }}>
            {/* Cover picker */}
            <TouchableOpacity onPress={() => pickImage('cover')} style={{ height: 120, borderRadius: 12, backgroundColor: theme.inputBg, alignItems: 'center', justifyContent: 'center', marginBottom: 16, overflow: 'hidden' }}>
              {coverUri || profile?.cover ? (
                <Image source={{ uri: coverUri || profile?.cover }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
              ) : null}
              <View style={{ position: 'absolute', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 20, padding: 8 }}>
                <Ionicons name="camera" size={22} color="#fff" />
              </View>
            </TouchableOpacity>
            {/* Avatar picker */}
            <TouchableOpacity onPress={() => pickImage('avatar')} style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: theme.inputBg, alignItems: 'center', justifyContent: 'center', marginBottom: 20, alignSelf: 'flex-start', overflow: 'hidden' }}>
              {avatarUri || profile?.avatar ? (
                <Image source={{ uri: avatarUri || profile?.avatar }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              ) : null}
              <View style={{ position: 'absolute', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 14, padding: 5 }}>
                <Ionicons name="camera" size={16} color="#fff" />
              </View>
            </TouchableOpacity>
            {/* Shop name */}
            <Text style={{ fontSize: 13, color: theme.muted, marginBottom: 6 }}>Shop name</Text>
            <TextInput
              value={shopName}
              onChangeText={setShopName}
              placeholder="Enter shop name"
              placeholderTextColor={theme.muted}
              style={{ backgroundColor: theme.inputBg, borderRadius: 10, padding: 12, color: theme.text, fontSize: 15, marginBottom: 16 }}
            />
            {/* Bio */}
            <Text style={{ fontSize: 13, color: theme.muted, marginBottom: 6 }}>Bio</Text>
            <TextInput
              value={bio}
              onChangeText={setBio}
              placeholder="Tell people about your shop..."
              placeholderTextColor={theme.muted}
              multiline
              numberOfLines={4}
              style={{ backgroundColor: theme.inputBg, borderRadius: 10, padding: 12, color: theme.text, fontSize: 15, minHeight: 90, textAlignVertical: 'top', marginBottom: 20 }}
            />
            {/* Specializations */}
            <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text, marginBottom: 12 }}>Add Specialization</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 32 }}>
              {SPECIALIZATIONS.map((spec) => {
                const active = selectedSpecs.includes(spec);
                return (
                  <TouchableOpacity key={spec} onPress={() => toggleSpec(spec)} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1.5, borderColor: active ? theme.primary : theme.border, backgroundColor: active ? theme.primary + '18' : 'transparent' }}>
                    <View style={{ width: 16, height: 16, borderRadius: 4, borderWidth: 1.5, borderColor: active ? theme.primary : theme.muted, backgroundColor: active ? theme.primary : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                      {active ? <Ionicons name="checkmark" size={10} color="#fff" /> : null}
                    </View>
                    <Text style={{ fontSize: 13, color: active ? theme.primary : theme.text }}>{spec}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ─── NewCollectionSheet ───────────────────────────────────────────────────────
function NewCollectionSheet({ visible, theme, onClose, onCreated }: { visible: boolean; theme: ReturnType<typeof useTheme>; onClose: () => void; onCreated: () => void }) {
  const [colName, setColName] = useState('');
  const [colDesc, setColDesc] = useState('');
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [previousVisible, setPreviousVisible] = useState(visible);

  if (visible !== previousVisible) {
    setPreviousVisible(visible);
    if (!visible) {
      setColName('');
      setColDesc('');
      setCoverUri(null);
    }
  }

  const pickCover = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
    if (!result.canceled && result.assets[0]) setCoverUri(result.assets[0].uri);
  };

  const handleCreate = async () => {
    if (!colName.trim()) { Alert.alert('Required', 'Please enter a collection name.'); return; }
    setCreating(true);
    try {
      let imagePath = '';
      if (coverUri) {
        const uploaded = await ApiService.uploadSingleFile(coverUri);
        imagePath = uploaded?.path || uploaded?.url || uploaded?.originalFilePath || '';
      }
      await ApiService.createCollection({ name: colName.trim(), description: colDesc.trim(),  picture: imagePath });
      onCreated();
      onClose();
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.responseMessage || e?.message || 'Failed to create collection.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[S.backdrop, { justifyContent: 'flex-end' }]}>
        <View style={[S.sheet, { backgroundColor: theme.surface, maxHeight: '85%' }]}>
          <SheetHandle />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 4 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text }}>New Collection</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={theme.muted} /></TouchableOpacity>
          </View>
          <Text style={{ fontSize: 13, color: theme.muted, paddingHorizontal: 20, marginBottom: 16 }}>Organise your designs into a collection.</Text>
          <ScrollView showsVerticalScrollIndicator={false} style={{ paddingHorizontal: 20 }}>
            <TextInput value={colName} onChangeText={setColName} placeholder="Enter collection name" placeholderTextColor={theme.muted} style={{ backgroundColor: theme.inputBg, borderRadius: 10, padding: 12, color: theme.text, fontSize: 15, marginBottom: 14 }} />
            <TextInput value={colDesc} onChangeText={setColDesc} placeholder="Add description (optional)" placeholderTextColor={theme.muted} multiline numberOfLines={3} style={{ backgroundColor: theme.inputBg, borderRadius: 10, padding: 12, color: theme.text, fontSize: 15, minHeight: 80, textAlignVertical: 'top', marginBottom: 14 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 10, padding: 12, marginBottom: 12 }}>
              <Ionicons name="image-outline" size={20} color={theme.muted} style={{ marginRight: 10 }} />
              <Text style={{ flex: 1, color: theme.text, fontSize: 14 }}>Collection Cover{coverUri ? ' (1)' : ''}</Text>
              <TouchableOpacity onPress={pickCover} style={{ backgroundColor: theme.primary, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Upload</Text>
              </TouchableOpacity>
            </View>
            {coverUri ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 10, padding: 10, marginBottom: 12 }}>
                <Image source={{ uri: coverUri }} style={{ width: 40, height: 40, borderRadius: 6, marginRight: 10 }} />
                <Text style={{ flex: 1, color: theme.text, fontSize: 13 }} numberOfLines={1}>{coverUri.split('/').pop()}</Text>
                <TouchableOpacity onPress={() => setCoverUri(null)}><Ionicons name="close-circle" size={20} color={theme.muted} /></TouchableOpacity>
              </View>
            ) : null}
            <TouchableOpacity onPress={handleCreate} disabled={creating} style={[S.filledBtn, { backgroundColor: theme.primary, marginBottom: 32 }]}>
              {creating ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Create Collection</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ─── UpdateCollectionSheet ────────────────────────────────────────────────────
function UpdateCollectionSheet({ visible, theme, collection, onClose, onUpdated }: { visible: boolean; theme: ReturnType<typeof useTheme>; collection: CollectionItem | null; onClose: () => void; onUpdated: () => void }) {
  const [colName, setColName] = useState(collection?.name || '');
  const [colDesc, setColDesc] = useState('');
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pickCover = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
    if (!result.canceled && result.assets[0]) setCoverUri(result.assets[0].uri);
  };

  const handleSave = async () => {
    if (!colName.trim()) { Alert.alert('Required', 'Please enter a collection name.'); return; }
    if (!collection) return;
    setSaving(true);
    try {
      let imagePath = collection.imagePath || '';
      if (coverUri) {
        const uploaded = await ApiService.uploadSingleFile(coverUri);
        imagePath = uploaded?.path || uploaded?.url || uploaded?.originalFilePath || imagePath;
      }
      await ApiService.updateCollection(collection.id, { name: colName.trim(), description: colDesc.trim(), ...(imagePath ? { picture: imagePath } : {}) });
      onUpdated();
      onClose();
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.responseMessage || e?.message || 'Failed to update collection.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[S.backdrop, { justifyContent: 'flex-end' }]}>
        <View style={[S.sheet, { backgroundColor: theme.surface, maxHeight: '85%' }]}>
          <SheetHandle />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 4 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text }}>Update Collection</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={theme.muted} /></TouchableOpacity>
          </View>
          <Text style={{ fontSize: 13, color: theme.muted, paddingHorizontal: 20, marginBottom: 16 }}>Edit your collection details.</Text>
          <ScrollView showsVerticalScrollIndicator={false} style={{ paddingHorizontal: 20 }}>
            <TextInput value={colName} onChangeText={setColName} placeholder="Collection name" placeholderTextColor={theme.muted} style={{ backgroundColor: theme.inputBg, borderRadius: 10, padding: 12, color: theme.text, fontSize: 15, marginBottom: 14 }} />
            <TextInput value={colDesc} onChangeText={setColDesc} placeholder="Add description (optional)" placeholderTextColor={theme.muted} multiline numberOfLines={3} style={{ backgroundColor: theme.inputBg, borderRadius: 10, padding: 12, color: theme.text, fontSize: 15, minHeight: 80, textAlignVertical: 'top', marginBottom: 14 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 10, padding: 12, marginBottom: 12 }}>
              <Ionicons name="image-outline" size={20} color={theme.muted} style={{ marginRight: 10 }} />
              <Text style={{ flex: 1, color: theme.text, fontSize: 14 }}>Collection Cover{coverUri ? ' (1)' : ''}</Text>
              <TouchableOpacity onPress={pickCover} style={{ backgroundColor: theme.primary, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Upload</Text>
              </TouchableOpacity>
            </View>
            {coverUri ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 10, padding: 10, marginBottom: 12 }}>
                <Image source={{ uri: coverUri }} style={{ width: 40, height: 40, borderRadius: 6, marginRight: 10 }} />
                <Text style={{ flex: 1, color: theme.text, fontSize: 13 }} numberOfLines={1}>{coverUri.split('/').pop()}</Text>
                <TouchableOpacity onPress={() => setCoverUri(null)}><Ionicons name="close-circle" size={20} color={theme.muted} /></TouchableOpacity>
              </View>
            ) : null}
            <TouchableOpacity onPress={handleSave} disabled={saving} style={[S.filledBtn, { backgroundColor: theme.primary, marginBottom: 32 }]}>
              {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Save Changes</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ─── MoveToCollectionSheet ────────────────────────────────────────────────────
function MoveToCollectionSheet({ visible, theme, designId, fromCollectionId, onClose, onMoved }: { visible: boolean; theme: ReturnType<typeof useTheme>; designId: string | number | null; fromCollectionId: string | number | null; onClose: () => void; onMoved: () => void }) {
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [selected, setSelected] = useState<string | number | null>(null);
  const [loading, setLoading] = useState(false);
  const [moving, setMoving] = useState(false);

  React.useEffect(() => {
    if (!visible) return;
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return ApiService.getMyCollections(0, 50);
      })
      .then((res) => {
        if (!active) return;
        const list = unwrapList(res);
        setCollections(list
          .filter((item: any) => String(item?.id) !== String(fromCollectionId))
          .map((item: any) => ({
            id: item?.id,
            name: item?.name || item?.title || 'Untitled',
            description: item?.description || '',
            imagePath: toAbsoluteImage(
              item?.coverImage?.url ||
                item?.coverImage?.originalUrl ||
                item?.picture ||
                item?.imagePath ||
                item?.coverPath ||
                '',
            ),
            designCount: Number(
              Array.isArray(item?.designs)
                ? item.designs.length
                : item?.designCount || 0,
            ),
          })));
      })
      .catch(() => {})
          .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
  }, [visible, fromCollectionId]);

      const handleClose = () => {
        setSelected(null);
        onClose();
      };

  const handleMove = async () => {
    if (!selected || !designId || !fromCollectionId) return;
    setMoving(true);
    try {
      await ApiService.moveDesignToCollection({ designIds: [designId], fromCollectionId, newCollectionId: selected });
      onMoved();
      handleClose();
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.responseMessage || e?.message || 'Failed to move design');
    } finally {
      setMoving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <TouchableOpacity style={S.backdrop} activeOpacity={1} onPress={handleClose}>
        <View style={[S.sheet, { backgroundColor: theme.surface, maxHeight: '80%' }]}>
          <SheetHandle />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 4 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text }}>Move to collection</Text>
            <TouchableOpacity onPress={handleClose}><Ionicons name="close" size={22} color={theme.muted} /></TouchableOpacity>
          </View>
          <Text style={{ fontSize: 13, color: theme.muted, paddingHorizontal: 20, marginBottom: 16 }}>Select a different collection to move this design to</Text>
          {loading ? (
            <ActivityIndicator size="large" color={theme.primary} style={{ marginVertical: 32 }} />
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} style={{ paddingHorizontal: 16 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {collections.length === 0 ? (
                  <Text style={{ color: theme.muted, textAlign: 'center', width: '100%', marginTop: 16 }}>No other collections available.</Text>
                ) : collections.map((col) => (
                  <TouchableOpacity key={String(col.id)} onPress={() => setSelected(col.id)} style={{ width: '48%', borderRadius: 10, marginBottom: 12, borderWidth: 2, borderColor: selected === col.id ? theme.primary : 'transparent', overflow: 'hidden', backgroundColor: theme.inputBg }}>
                    {col.imagePath ? (
                      <Image source={{ uri: col.imagePath }} style={{ width: '100%', height: 90 }} resizeMode="contain" />
                    ) : (
                      <View style={{ width: '100%', height: 90, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="albums-outline" size={28} color={theme.muted} />
                      </View>
                    )}
                    <View style={{ padding: 8 }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text }} numberOfLines={1}>{col.name}</Text>
                      <Text style={{ fontSize: 11, color: theme.muted }}>{toCountLabel(col.designCount, 'design')}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ height: 10 }} />
            </ScrollView>
          )}
          <View style={{ paddingHorizontal: 20, paddingBottom: 24, paddingTop: 8 }}>
            <TouchableOpacity onPress={handleMove} disabled={!selected || moving} style={[S.filledBtn, { backgroundColor: selected ? theme.primary : theme.muted }]}>
              {moving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Move design</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ─── CategoriesChips ──────────────────────────────────────────────────────────
function CategoriesChips({ categories, theme }: { categories: string[]; theme: ReturnType<typeof useTheme> }) {
  const COLLAPSED_COUNT = 3;
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? categories : categories.slice(0, COLLAPSED_COUNT);
  const hasMore = categories.length > COLLAPSED_COUNT;
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {visible.map((cat) => (
          <View key={cat} style={{ paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, backgroundColor: theme.primary + '18', borderWidth: 1, borderColor: theme.primary + '44' }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: theme.primary }}>{cat}</Text>
          </View>
        ))}
      </View>
      {hasMore ? (
        <TouchableOpacity onPress={() => setExpanded((v) => !v)} style={{ marginTop: 6 }}>
          <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '600' }}>
            {expanded ? 'See Less' : `See More (${categories.length - COLLAPSED_COUNT} more)`}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// ─── FollowersScreen (modal overlay) ─────────────────────────────────────────
function FollowersScreen({ visible, theme, profileId, currentProfileId, initialTab, onClose }: { visible: boolean; theme: ReturnType<typeof useTheme>; profileId: number; currentProfileId?: number; initialTab: 'followers' | 'following'; onClose: () => void }) {
  const [tab, setTab] = useState<'followers' | 'following'>(initialTab);
  const [previousInitialTab, setPreviousInitialTab] = useState(initialTab);
  if (previousInitialTab !== initialTab) {
    setPreviousInitialTab(initialTab);
    setTab(initialTab);
  }
  const [followers, setFollowers] = useState<any[]>([]);
  const [following, setFollowing] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  React.useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const load = async () => {
      await Promise.resolve();
      if (cancelled) return;
      setLoading(true);
      try {
        const [frs, fing] = await Promise.all([
          ApiService.getFollowers(profileId, 0, 100).catch(() => ({ responseBody: { content: [] } })),
          ApiService.getFollowing(profileId, 0, 100).catch(() => ({ responseBody: { content: [] } })),
        ]);
        if (cancelled) return;
      const unwrap = (r: any) => { const b = r?.responseBody || r || {}; return Array.isArray(b) ? b : Array.isArray(b?.content) ? b.content : []; };
      setFollowers(unwrap(frs));
      setFollowing(unwrap(fing));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [visible, profileId, initialTab]);

  const list = (tab === 'followers' ? followers : following).filter((u: any) => {
    const name = String(u?.username || u?.fullName || u?.name || '').toLowerCase();
    return !search || name.includes(search.toLowerCase());
  });

 

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 56, paddingBottom: 12 }}>
          <TouchableOpacity onPress={onClose} style={{ marginRight: 12 }}><Ionicons name="arrow-back" size={22} color={theme.text} /></TouchableOpacity>
          <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text, flex: 1 }}>Followers & Following</Text>
        </View>
        <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 }}>
            <Ionicons name="search" size={18} color={theme.muted} style={{ marginRight: 8 }} />
            <TextInput value={search} onChangeText={setSearch} placeholder="Search profile" placeholderTextColor={theme.muted} style={{ flex: 1, color: theme.text, fontSize: 15 }} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: theme.border, marginHorizontal: 16 }}>
          {(['followers', 'following'] as const).map((t) => (
            <TouchableOpacity key={t} onPress={() => setTab(t)} style={{ flex: 1, alignItems: 'center', paddingBottom: 10 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: tab === t ? theme.text : theme.muted, textTransform: 'capitalize' }}>{t}</Text>
              {tab === t ? <View style={{ height: 2, width: '100%', backgroundColor: theme.primary, marginTop: 8 }} /> : null}
            </TouchableOpacity>
          ))}
        </View>
        {loading ? (
          <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            data={list}
            keyExtractor={(item, i) => String(item?.id || item?.profileId || i)}
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12 }}
            renderItem={({ item }) => {
              const id = item?.id || item?.profileId;
              const name = item?.userName || item?.username || item?.fullName || item?.name || 'User';
              const avatar = toAbsoluteImage(
                item?.profileImage?.url ||
                  item?.profilePic ||
                  item?.profilePicturePath ||
                  item?.avatar,
              );


              return (
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
                  {avatar ? (
                    <Image source={{ uri: avatar }} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: theme.inputBg, marginRight: 12 }} />
                  ) : (
                    <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: theme.inputBg, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                      <Ionicons name="person" size={20} color={theme.muted} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '600', color: theme.text }}>{name}</Text>
                  </View>

                 
                </View>
              );
            }}
            ListEmptyComponent={<Text style={{ textAlign: 'center', color: theme.muted, marginTop: 32 }}>No {tab} found.</Text>}
          />
        )}
      </View>
    </Modal>
  );
}

// ─── CollectionDetailScreen (modal overlay) ───────────────────────────────────
function CollectionDetailScreen({ visible, theme, collection, username, readOnly, onClose, onRefresh, onShareDesign, onShareCollection }: { visible: boolean; theme: ReturnType<typeof useTheme>; collection: CollectionItem | null; username: string; readOnly: boolean; onClose: () => void; onRefresh: () => void; onShareDesign: (design: any) => void; onShareCollection?: (collection: CollectionItem) => void }) {
  const router = useRouter();
  const [designs, setDesigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [menuDesign, setMenuDesign] = useState<any | null>(null);
  const sharing = useShareAfterDismiss(Boolean(menuDesign));
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showMoveSheet, setShowMoveSheet] = useState(false);
  const [moveDesignId, setMoveDesignId] = useState<string | number | null>(null);
  const [showInsight, setShowInsight] = useState(false);
  const [insightData, setInsightData] = useState<any>(null);
  const [insightLoading, setInsightLoading] = useState(false);

  const loadDesigns = () => {
    if (!collection) return;
    setLoading(true);
    ApiService.getCollectionDesigns(collection.id, 0, 40)
      .then((res: any) => {
        const body = res?.responseBody || res?.data || res || {};
        const list = Array.isArray(body) ? body : Array.isArray(body?.content) ? body.content : Array.isArray(body?.items) ? body.items : [];
        setDesigns(list.map((d: any) => {
          const stableMock = Array.isArray(d?.mocks)
            ? [...d.mocks].sort((a: any, b: any) => Number(a?.id || 0) - Number(b?.id || 0))[0]
            : null;
          const stableImage =
            d?.imageUrlFront ||
            d?.coverImage?.url ||
            d?.frontImageUrl ||
            d?.imagePath ||
            d?.imageUrl ||
            d?.coverImageUrl ||
            stableMock?.imageUrl ||
            stableMock?.image?.url ||
            stableMock?.imagePath ||
            '';
          return {
            ...d,
            _imageUri: toAbsoluteImage(stableImage),
          };
        }));
      })
      .catch(() => setDesigns([]))
      .finally(() => setLoading(false));
  };

  React.useEffect(() => {
    if (!visible || !collection) return;
    const timeout = setTimeout(loadDesigns, 0);
    return () => clearTimeout(timeout);
  }, [visible, collection]);

  const handleInsights = async (design: any) => {
    setInsightLoading(true);
    setShowInsight(true);
    try {
      const data = await ApiService.getDesignInsights(design.id);
      setInsightData(data);
    } catch { setInsightData(null); }
    finally { setInsightLoading(false); }
  };

  const handleShare = (design: any) => { onShareDesign(design); };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await ApiService.deleteCustomDesign(deleteTarget.id);
      setDesigns((prev) => prev.filter((d) => String(d.id) !== String(deleteTarget.id)));
      setDeleteTarget(null);
      onRefresh();
    } catch (e: any) {
      const msg = e?.response?.data?.responseMessage || e?.response?.data?.message || e?.message || 'Failed to delete';
      Alert.alert('Error', msg);
    } finally {
      setDeleting(false);
    }
  };

  if (!collection) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 56, paddingBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={onClose} style={{ marginRight: 12 }}><Ionicons name="arrow-back" size={22} color={theme.text} /></TouchableOpacity>
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text }}>Collection</Text>
          </View>
          {onShareCollection && collection ? (
            <TouchableOpacity
              onPress={() => onShareCollection(collection)}
              style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.inputBg, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 }}
            >
              <Ionicons name="share-social-outline" size={16} color={theme.primary} style={{ marginRight: 6 }} />
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.primary }}>Share</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          {collection.imagePath ? (
            <View style={{ width: '100%', height: 200, backgroundColor: theme.inputBg, alignItems: 'center', justifyContent: 'center' }}>
              <Image source={{ uri: collection.imagePath }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
            </View>
          ) : (
            <View style={{ width: '100%', height: 200, backgroundColor: theme.inputBg, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="albums-outline" size={48} color={theme.muted} />
            </View>
          )}
          <View style={{ padding: 16 }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: theme.text, marginBottom: 4 }}>{collection.name}</Text>
            {collection.description ? <Text style={{ fontSize: 14, fontWeight: '300', color: theme.muted, marginBottom: 4 }}>{collection.description}</Text> : null}
            <Text style={{ fontSize: 14, color: theme.muted, marginBottom: 16 }}>{toCountLabel(collection.designCount, 'design')} found in this collection</Text>
            {loading ? (
              <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 32 }} />
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {designs.map((design) => (
                  <View key={String(design.id)} style={{ width: '48.5%', borderRadius: 12, marginBottom: 12, backgroundColor: theme.surface, overflow: 'hidden' }}>
                    <View style={{ position: 'relative' }}>
                      <View style={{ width: '100%', height: 110, backgroundColor: theme.inputBg, alignItems: 'center', justifyContent: 'center' }}>
                        {design._imageUri ? (
                          <ExpoImage source={{ uri: design._imageUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" cachePolicy="memory-disk" transition={120} />
                        ) : (
                          <Ionicons name="image-outline" size={24} color={theme.muted} />
                        )}
                      </View>
                      {/* Only show menu button for owner */}
                      {!readOnly && (
                        <TouchableOpacity onPress={() => setMenuDesign(design)} style={{ position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' }}>
                          <Ionicons name="ellipsis-horizontal" size={16} color="#444" />
                        </TouchableOpacity>
                      )}
                    </View>
                    <View style={{ padding: 8 }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text }} numberOfLines={1}>{design.title || design.name || 'Untitled'}</Text>
                      <Text style={{ fontSize: 11, color: theme.muted }}>By {username}</Text>
                    </View>
                  </View>
                ))}
                {designs.length === 0 ? <Text style={{ color: theme.muted, textAlign: 'center', width: '100%', marginTop: 24 }}>No designs in this collection.</Text> : null}
              </View>
            )}
          </View>
        </ScrollView>

        {/* Design menu — owner only */}
        {!readOnly && (
          <Modal visible={Boolean(menuDesign)} transparent animationType="slide" onRequestClose={() => setMenuDesign(null)} onDismiss={sharing.onDismiss}>
            <Pressable style={S.backdrop} onPress={() => setMenuDesign(null)}>
              <Pressable style={[S.sheet, { backgroundColor: theme.surface }]} onPress={(e) => e.stopPropagation()}>
                <SheetHandle />
                {/* <SheetRow color={theme.text} label="Update Design" icon="create-outline"
                  onPress={() => { const d = menuDesign; setMenuDesign(null); router.push({ pathname: '/upload-design', params: { designId: String(d?.id) } }); }} /> */}
                <SheetRow color={theme.text} label="Move to collection" icon="albums-outline"
                  onPress={() => { const d = menuDesign; setMenuDesign(null); setMoveDesignId(d?.id); setShowMoveSheet(true); }} />
                <SheetRow color={theme.text} label="View post insights" icon="bar-chart-outline"
                  onPress={() => { const d = menuDesign; sharing.share(() => handleInsights(d), () => setMenuDesign(null)); }} />
                <SheetRow color={theme.text} label="Share design" icon="share-social-outline"
                  onPress={() => { const d = menuDesign; sharing.share(() => handleShare(d), () => setMenuDesign(null)); }} />
                <SheetRow label="Delete Design" icon="trash-outline" color={theme.red}
                  onPress={() => { setDeleteTarget(menuDesign); setMenuDesign(null); }} />
                <View style={{ height: 10 }} />
              </Pressable>
            </Pressable>
          </Modal>
        )}

        <DeleteConfirmModal
          visible={Boolean(deleteTarget)}
          theme={theme}
          isDesign
          loading={deleting}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />

        <PostInsightSheet
          visible={showInsight}
          theme={theme}
          insight={insightData}
          loading={insightLoading}
          onClose={() => { setShowInsight(false); setInsightData(null); }}
        />

        <MoveToCollectionSheet
          visible={showMoveSheet}
          theme={theme}
          designId={moveDesignId}
          fromCollectionId={collection.id}
          onClose={() => setShowMoveSheet(false)}
          onMoved={() => { loadDesigns(); onRefresh(); }}
        />
      </View>
    </Modal>
  );
}

// ─── Main MyShopScreen ────────────────────────────────────────────────────────
export default function MyShopScreen() {
  const router = useRouter();
  const { profileId, collectionId } = useLocalSearchParams<{ profileId?: string; collectionId?: string }>();
  const role = useAuthStore((state) => state.role);
  const activeRole = toProfileType(role);
  const readOnly = Boolean(profileId);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = useTheme(isDark);
  const insets = useSafeAreaInsets();

  // ── Data state ──
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [shop, setShop] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<TabType>('designs');
  const [bioExpanded, setBioExpanded] = useState(false);

  // ── Modal/sheet visibility ──
  const [showPaymentPrompt, setShowPaymentPrompt] = useState(false);
  const [showQuickActions, setShowQuickActions] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showNewCollection, setShowNewCollection] = useState(false);
  const [showUpdateCollection, setShowUpdateCollection] = useState(false);
  const [showFollowers, setShowFollowers] = useState(false);
  const [followersInitialTab, setFollowersInitialTab] = useState<'followers' | 'following'>('followers');

  // ── Design menu state ──
  const [designMenuTarget, setDesignMenuTarget] = useState<any | null>(null);
  const [collectionMenuTarget, setCollectionMenuTarget] = useState<CollectionItem | null>(null);
  const [showDesignMenu, setShowDesignMenu] = useState(false);
  const [showCollectionMenu, setShowCollectionMenu] = useState(false);

  // ── Action sheets ──
  const [showAddToCollection, setShowAddToCollection] = useState(false);
  const [addToCollectionDesignId, setAddToCollectionDesignId] = useState<string | number | null>(null);
  const [showInsight, setShowInsight] = useState(false);
  const [insightData, setInsightData] = useState<any>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [shareTitle, setShareTitle] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string | number; type: 'design' | 'collection' } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // ── Collection detail ──
  const [collectionDetail, setCollectionDetail] = useState<CollectionItem | null>(null);
  const [showCollectionDetail, setShowCollectionDetail] = useState(false);
  const [dismissedCollectionLink, setDismissedCollectionLink] = useState<string | null>(null);

  // ── Follow ──
  const [followLoading, setFollowLoading] = useState(false);
  const [galleryUploading, setGalleryUploading] = useState(false);

  // ── Load ──
  const loadShop = useCallback(async (isRefresh = false) => {
    try {
      if (!isRefresh) setLoading(true);
      const data = await fetchShopData(activeRole, profileId ? Number(profileId) : undefined);
      setShop(data);
      const urls = [
        data?.profile?.avatar,
        data?.profile?.cover,
        ...(data?.designs || []).map((d: any) => d?.imagePath),
        ...(data?.collections || []).map((c: any) => c?.imagePath),
      ].filter((u: any): u is string => Boolean(u && typeof u === 'string' && u.startsWith('http')));
      if (urls.length > 0) {
        ExpoImage.prefetch(Array.from(new Set(urls)).slice(0, 40), 'memory-disk').catch(() => {});
      }
      if (data.shouldPromptPayment && !readOnly && (activeRole === 'DESIGNER' || activeRole === 'PRINTER')) {
        setShowPaymentPrompt(true);
      }
    } catch (error: any) {
      Alert.alert('Unable to load shop', error?.response?.data?.responseMessage || error?.message || 'Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeRole, profileId, readOnly]);

  useFocusEffect(useCallback(() => { loadShop(); }, [loadShop]));

  const onRefresh = useCallback(() => { setRefreshing(true); loadShop(true); }, [loadShop]);

  // ── Derived data ──
  const isPrinterShop = useMemo(
    () =>
      String(shop?.profile?.profileType || (!readOnly ? activeRole : '')).toUpperCase() ===
      'PRINTER',
    [shop?.profile?.profileType, readOnly, activeRole],
  );

  const designItems: any[] = useMemo(() =>
    (shop?.designs || []).map((item: any) => {
      const isLocked = Boolean(item.locked || item.printerId || item.printer?.id || item.openForCustomization === false);
      return {
        id: item.id,
        title: item.title || item.name || 'Untitled design',
        imagePath: toAbsoluteImage(item.imagePath || item.frontImageUrl || item.mocks?.[0]?.imagePath),
        price: item.amount || item.price || 0,
        type: 'design',
        locked: isLocked,
        influencerMerch: isInfluencerDesign(item),
      };
    }), [shop?.designs]);

  const collectionItems: CollectionItem[] = useMemo(() =>
    (shop?.collections || []).map((item: any) => ({
      id: item.id,
      name: item.name,
      imagePath: toAbsoluteImage(item.imagePath || item.picture || item.coverPath || ''),
      designCount: item.designCount,
    })), [shop?.collections]);

  const collectionLinkKey = `${profileId}:${collectionId}`;
  const linkedCollection = collectionId && dismissedCollectionLink !== collectionLinkKey
    ? collectionItems.find((item) => String(item.id) === collectionId) ?? null
    : null;

  // ── Handlers ──
  const handleDesignMenu = (item: any) => { setDesignMenuTarget(item); setShowDesignMenu(true); };
  const handleCollectionMenu = (item: CollectionItem) => { setCollectionMenuTarget(item); setShowCollectionMenu(true); };

  const handleDesignInsights = async (item: any) => {
    setInsightLoading(true);
    setShowInsight(true);
    try {
      const data = await ApiService.getDesignInsights(item.id);
      setInsightData(data);
    } catch { setInsightData(null); }
    finally { setInsightLoading(false); }
  };

  const shareResource = useCallback(async (title: string, type: 'design' | 'collection' | 'profile', id?: string | number) => {
    let resourceUrl: string;
    try {
      if (id == null || String(id).trim() === '') {
        throw new Error('This item is unavailable. Please refresh and try again.');
      }
      resourceUrl = resourceShareUrl(type, id, shop?.profile?.profileId ?? profileId, shop?.profile?.profileType);
    } catch (error: any) {
      if (error?.message) {
        Alert.alert('Share failed', error.message);
      }
      return;
    }

    const fullMessage = `${title}\n${resourceUrl}`;
    try {
      await shareResourceLink(title, resourceUrl);
    } catch (error: any) {
      if (error?.message && !String(error.message).toLowerCase().includes('cancel')) {
        setShareTitle(fullMessage);
        setShowShare(true);
      }
    }
  }, [shop, profileId]);

  const handleShareDesign = useCallback((design: any) => {
    shareResource(
      `Check out "${design?.title || design?.name || 'this design'}" on Berrystamp.`,
      'design',
      design?.id,
    );
  }, [shareResource]);

  const handleShareCollection = useCallback((collection: any) => {
    shareResource(
      `Check out "${collection?.name || 'this collection'}" collection on Berrystamp.`,
      'collection',
      collection?.id,
    );
  }, [shareResource]);

  const handleShareProfile = useCallback((shopProfile: any) => {
    shareResource(
      `Check out ${shopProfile?.fullName || shopProfile?.username || 'this'}'s shop on Berrystamp.`,
      'profile',
      shopProfile?.profileId,
    );
  }, [shareResource]);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'design') {
        await ApiService.deleteCustomDesign(deleteTarget.id);
        setShop((prev: any) => ({ ...prev, designs: (prev?.designs || []).filter((d: any) => String(d.id) !== String(deleteTarget.id)) }));
      } else {
        await ApiService.deleteCollection(deleteTarget.id);
        setShop((prev: any) => ({ ...prev, collections: (prev?.collections || []).filter((d: any) => String(d.id) !== String(deleteTarget.id)) }));
      }
      setShowDeleteConfirm(false);
      setDeleteTarget(null);
    } catch (e: any) {
      Alert.alert('Delete failed', e?.response?.data?.responseMessage || e?.message || 'Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!readOnly || !shop?.profile?.profileId || followLoading) return;
    setFollowLoading(true);
    try {
      if (shop.profile.isFollowing) {
        await ApiService.unfollowProfile(shop.profile.profileId);
      } else {
        await ApiService.followProfile(shop.profile.profileId);
      }
      setShop((prev: any) => ({
        ...prev,
        profile: {
          ...prev.profile,
          isFollowing: !prev.profile.isFollowing,
          followers: Math.max(0, Number(prev.profile.followers || 0) + (prev.profile.isFollowing ? -1 : 1)),
        },
      }));
    } catch (e: any) {
      Alert.alert(shop?.profile?.isFollowing ? 'Unable to unfollow' : 'Unable to follow', e?.response?.data?.responseMessage || e?.message || 'Please try again.');
    } finally {
      setFollowLoading(false);
    }
  };

  const handleMessageArtist = async () => {
    if (!readOnly || !shop?.profile?.profileId) return;
    const conversationId = await upsertLocalConversation({
      participantId: shop.profile.profileId,
      name: shop.profile.username,
      role: 'Designer',
      initialMessages: [{
        id: `msg-${Date.now()}`,
        type: 'text',
        text: `Hi ${shop.profile.username}, I would like to ask about your designs.`,
        author: 'me',
        createdAt: new Date().toISOString(),
        status: 'sent',
      }],
    });
    router.push({ pathname: '/chat', params: { localConversationId: conversationId, participantId: String(shop.profile.profileId), participantName: shop.profile.username, participantRole: 'Designer' } });
  };

  const handleUploadWork = async () => {
    if (galleryUploading) return;
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });
      if (picked.canceled || !picked.assets?.[0]?.uri) return;
      setGalleryUploading(true);
      const uploaded: any = await ApiService.uploadSingleFile(picked.assets[0].uri);
      const url = String(uploaded?.url || uploaded?.originalUrl || uploaded?.path || uploaded?.originalFilePath || '').trim();
      if (!url) throw new Error('Upload failed. Please try again.');
      await ApiService.addToGallery(url);
      await loadShop(true);
    } catch (e: any) {
      Alert.alert('Unable to upload work', e?.response?.data?.responseMessage || e?.message || 'Please try again.');
    } finally {
      setGalleryUploading(false);
    }
  };

  const handleRemoveWork = (id: string | number) => {
    Alert.alert('Remove work', 'Remove this image from your work gallery?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await ApiService.removeFromGallery(id);
            await loadShop(true);
          } catch (e: any) {
            Alert.alert('Unable to remove', e?.response?.data?.responseMessage || e?.message || 'Please try again.');
          }
        },
      },
    ]);
  };

  if (loading && !shop) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  const profile = shop?.profile;
  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: readOnly ? 20 : 100 }}
      >
        {/* ── Cover ── */}
        <View style={{ height: 180, position: 'relative' }}>
          {profile?.cover ? (
            <Image source={{ uri: profile.cover }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
          ) : (
            <View style={{ width: '100%', height: '100%', backgroundColor: theme.primary + '44' }} />
          )}
          <View style={{ position: 'absolute', top: insets.top + 12, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
            <TouchableOpacity onPress={() => router.back()} style={S.iconBtn}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Avatar row ── */}
        <View style={{ paddingHorizontal: 16, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: -36 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 3, borderColor: theme.surface, overflow: 'hidden', backgroundColor: theme.inputBg }}>
            {profile?.avatar ? (
              <Image source={{ uri: profile.avatar }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="person" size={32} color={theme.muted} />
              </View>
            )}
          </View>
          <TouchableOpacity onPress={() => router.push({ pathname: '/shop-reviews', params: { profileId: String(profile?.profileId) } })} style={{ backgroundColor: theme.primary + '18', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 4 }}>
            <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '600' }}>{toCountLabel(profile?.reviews || 0, 'review')}</Text>
          </TouchableOpacity>
        </View>

        {/* ── Profile info ── */}
        <View style={{ paddingHorizontal: 16, marginTop: 10 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: theme.text }}>{profile?.fullName || 'My Shop'}</Text>
          {/* Stars */}
          <View style={{ flexDirection: 'row', marginTop: 4, marginBottom: 8 }}>
            {[1,2,3,4,5].map((s) => {
              const r = Number(profile?.rating || 0);
              const filled = r >= s;
              const half = !filled && r >= s - 0.5;
              return <Ionicons key={s} name={filled ? 'star' : half ? 'star-half' : 'star-outline'} size={16} color={r > 0 ? '#F5B301' : theme.muted} style={{ marginRight: 2 }} />;
            })}
            {isPrinterShop && Number(profile?.rating || 0) > 0 ? <Text style={{ color: theme.muted, fontSize: 13, marginLeft: 4 }}>{Number(profile.rating).toFixed(1)}</Text> : null}
          </View>
          {/* Stats row */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
            <Text style={{ color: theme.text, fontSize: 13 }}>{isPrinterShop ? toCountLabel(profile?.uploads || 0, 'Work') : `${profile?.reviews || 0} Reviews`}</Text>
            <Text style={{ color: theme.muted, marginHorizontal: 6 }}>|</Text>
            <TouchableOpacity onPress={() => { setFollowersInitialTab('followers'); setShowFollowers(true); }}>
              <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '600' }}>{profile?.followers || 0} Followers</Text>
            </TouchableOpacity>
            <Text style={{ color: theme.muted, marginHorizontal: 6 }}>|</Text>
            <TouchableOpacity onPress={() => { setFollowersInitialTab('following'); setShowFollowers(true); }}>
              <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '600' }}>{profile?.following || 0} Following</Text>
            </TouchableOpacity>
          </View>
          {isPrinterShop ? (
            <View style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontSize: 13, fontWeight: '600' }}>Printer</Text>
                <Text style={{ color: theme.muted, marginHorizontal: 6 }}>|</Text>
                <Text style={{ color: '#2E9F4D', fontSize: 13, fontWeight: '600' }}>{Number(profile?.jobSuccess || 0)}% Job Success</Text>
              </View>
              {profile?.location ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                  <Ionicons name="location-outline" size={15} color={theme.primary} />
                  <Text style={{ color: theme.text, fontSize: 13, flex: 1 }}>{profile.location}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
          {/* Bio */}
          {profile?.bio ? (
            <View style={{ marginBottom: 12 }}>
              <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20 }} numberOfLines={bioExpanded ? undefined : 2}>{profile.bio}</Text>
              {/* <TouchableOpacity onPress={() => setBioExpanded((v) => !v)}>
                <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '600', marginTop: 2 }}>{bioExpanded ? 'See Less' : 'See More'}</Text>
              </TouchableOpacity> */}
            </View>
          ) : null}
          {/* Categories */}
          {Array.isArray(profile?.categories) && profile.categories.length > 0 ? (
            <CategoriesChips categories={profile.categories} theme={theme} />
          ) : null}
          {/* Action buttons */}
          {!readOnly ? (
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
              <TouchableOpacity onPress={() => setShowEditProfile(true)} style={[S.outlineBtn, { flex: 1, borderColor: theme.border }]}>
                <Text style={{ color: theme.text, fontWeight: '600', fontSize: 14 }}>Edit Shop Profile</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleShareProfile(profile)} style={[S.filledBtn, { flex: 1, backgroundColor: theme.primary }]}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Share Profile</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
              <TouchableOpacity onPress={handleMessageArtist} style={[S.outlineBtn, { flex: 1, borderColor: theme.border }]}>
                <Ionicons name="mail-outline" size={16} color={theme.primary} style={{ marginRight: 6 }} />
                <Text style={{ color: theme.primary, fontWeight: '600', fontSize: 14 }}>Message</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleFollowToggle} disabled={followLoading} style={[S.filledBtn, { flex: 1, backgroundColor: shop?.profile?.isFollowing ? theme.surface : theme.primary, borderWidth: 1, borderColor: theme.primary }]}>
                {followLoading ? <ActivityIndicator size="small" color={shop?.profile?.isFollowing ? theme.primary : '#fff'} /> : <Text style={{ color: shop?.profile?.isFollowing ? theme.primary : '#fff', fontWeight: '700', fontSize: 14 }}>{shop?.profile?.isFollowing ? 'Following' : 'Follow'}</Text>}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {isPrinterShop ? (
          <View style={{ paddingHorizontal: 16, paddingTop: 4, gap: 14 }}>
            {!readOnly && (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity onPress={() => router.push('/manage-order' as any)} style={[S.outlineBtn, { flex: 1, borderColor: theme.border }]}>
                  <Text style={{ color: theme.text, fontWeight: '600', fontSize: 13 }}>Print Orders</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push('/influencer-merch-orders' as any)} style={[S.outlineBtn, { flex: 1, borderColor: theme.border }]}>
                  <MaterialCommunityIcons name="crown" size={15} color="#F9A70D" style={{ marginRight: 5 }} />
                  <Text style={{ color: theme.text, fontWeight: '600', fontSize: 13 }}>Influencer Jobs</Text>
                </TouchableOpacity>
              </View>
            )}

            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: theme.border, paddingBottom: 10, marginBottom: 14 }}>
                <Text style={{ fontSize: 17, fontWeight: '700', color: theme.text }}>Work Gallery</Text>
                {!readOnly ? (
                  <TouchableOpacity onPress={handleUploadWork} disabled={galleryUploading} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.primary, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, opacity: galleryUploading ? 0.7 : 1 }}>
                    {galleryUploading ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="add" size={16} color="#fff" />}
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13, marginLeft: 4 }}>Upload work</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {!(shop?.gallery?.length) ? (
                <Text style={{ textAlign: 'center', color: theme.muted, marginVertical: 24 }}>No work uploaded yet.</Text>
              ) : (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
                  {shop.gallery.map((g: any) => (
                    <TouchableOpacity
                      key={String(g.id)}
                      activeOpacity={0.85}
                      onLongPress={!readOnly ? () => handleRemoveWork(g.id) : undefined}
                      style={{ width: '33.333%', aspectRatio: 1, padding: 3 }}
                    >
                      <ExpoImage source={{ uri: g.imageUrl }} style={{ width: '100%', height: '100%', borderRadius: 8, backgroundColor: theme.inputBg }} contentFit="cover" cachePolicy="memory-disk" transition={120} />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <View style={{ backgroundColor: theme.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: theme.border }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: theme.text }}>Reviews ({shop?.reviews?.length || 0})</Text>
                <TouchableOpacity onPress={() => router.push({ pathname: '/shop-reviews', params: { profileId: String(profile?.profileId) } })}>
                  <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '600' }}>See all</Text>
                </TouchableOpacity>
              </View>
              {!shop?.reviews?.length ? (
                <Text style={{ color: theme.muted, fontSize: 13 }}>No customer reviews yet.</Text>
              ) : (
                <View style={{ gap: 12 }}>
                  {shop.reviews.slice(0, 4).map((rev: ReviewItem) => (
                    <View key={String(rev.id)} style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: 10 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text }}>{rev.author}</Text>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#F59E0B' }}>{"★".repeat(Math.max(1, Math.min(5, Math.round(rev.stars || 5))))}</Text>
                      </View>
                      <Text style={{ fontSize: 13, color: theme.muted, lineHeight: 18 }}>{rev.comment}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        ) : (
          <>
            {/* ── Tabs ── */}
            <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: theme.border, marginHorizontal: 16 }}>
              {(['designs', 'collections'] as TabType[]).map((t) => (
                <TouchableOpacity key={t} onPress={() => setActiveTab(t)} style={{ flex: 1, alignItems: 'center', paddingBottom: 10 }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: activeTab === t ? theme.text : theme.muted }}>{t === 'designs' ? 'Design' : 'Collection'}</Text>
                  {activeTab === t ? <View style={{ height: 2, width: '100%', backgroundColor: theme.primary, marginTop: 8 }} /> : null}
                </TouchableOpacity>
              ))}
            </View>

            {/* ── Grid ── */}
            <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
              {activeTab === 'designs' ? (
                designItems.length === 0 ? (
                  <Text style={{ textAlign: 'center', color: theme.muted, marginTop: 32 }}>No designs uploaded yet.</Text>
                ) : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                    {designItems.map((item) => (
                      <DesignCard
                        key={String(item.id)}
                        item={item}
                        readOnly={readOnly}
                        theme={theme}
                        username={profile?.fullName || profile?.username || 'designer'}
                        onMenu={() => handleDesignMenu(item)}
                        onPress={() => router.push({ pathname: '/products', params: { designId: String(item.id) } })}
                      />
                    ))}
                  </View>
                )
              ) : (
                collectionItems.length === 0 ? (
                  <Text style={{ textAlign: 'center', color: theme.muted, marginTop: 32 }}>No collections yet.</Text>
                ) : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                    {collectionItems.map((item) => (
                      <CollectionCard
                        key={String(item.id)}
                        item={item}
                        readOnly={readOnly}
                        theme={theme}
                        onMenu={() => handleCollectionMenu(item)}
                        onPress={() => { setCollectionDetail(item); setShowCollectionDetail(true); }}
                      />
                    ))}
                  </View>
                )
              )}
            </View>
          </>
        )}


      </ScrollView>

      {/* ── FAB ── */}
      {!readOnly && !isPrinterShop ? (
        <TouchableOpacity onPress={() => setShowQuickActions(true)} style={{ position: 'absolute', bottom: insets.bottom + 24, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 8 }}>
          <Ionicons name="add" size={28} color="#fff" />
        </TouchableOpacity>
      ) : null}

      {/* ── Sheets & Modals ── */}
      <QuickActionsSheet
        visible={showQuickActions}
        theme={theme}
        onClose={() => setShowQuickActions(false)}
        onCreateCollection={() => setShowNewCollection(true)}
        onUploadDesign={() => { router.push('/upload-design' as any); }}
      />

      <DesignMenuSheet
        visible={showDesignMenu}
        theme={theme}
        onClose={() => setShowDesignMenu(false)}
        onUpdate={() => { if (designMenuTarget) router.push({ pathname: '/upload-design', params: { designId: String(designMenuTarget.id) } }); }}
        onAddToCollection={() => { if (designMenuTarget) { setAddToCollectionDesignId(designMenuTarget.id); setShowAddToCollection(true); } }}
        onInsights={() => { if (designMenuTarget) handleDesignInsights(designMenuTarget); }}
        onShare={() => { if (designMenuTarget) handleShareDesign(designMenuTarget); }}
        onDelete={() => { if (designMenuTarget) { setDeleteTarget({ id: designMenuTarget.id, type: 'design' }); setShowDeleteConfirm(true); } }}
      />

      <CollectionMenuSheet
        visible={showCollectionMenu}
        theme={theme}
        onClose={() => setShowCollectionMenu(false)}
        onUpdate={() => { if (collectionMenuTarget) setShowUpdateCollection(true); }}
        onShare={() => { if (collectionMenuTarget) handleShareCollection(collectionMenuTarget); }}
        onDelete={() => { if (collectionMenuTarget) { setDeleteTarget({ id: collectionMenuTarget.id, type: 'collection' }); setShowDeleteConfirm(true); } }}
      />

      <AddToCollectionSheet
        visible={showAddToCollection}
        theme={theme}
        collectionItems={collectionItems}
        designId={addToCollectionDesignId}
        onClose={() => setShowAddToCollection(false)}
      />

      <PostInsightSheet
        visible={showInsight}
        theme={theme}
        insight={insightData}
        loading={insightLoading}
        onClose={() => { setShowInsight(false); setInsightData(null); }}
      />

      <ShareSheet
        visible={showShare}
        theme={theme}
        title={shareTitle}
        conversations={shop?.followers || []}
        onClose={() => setShowShare(false)}
      />

      <DeleteConfirmModal
        visible={showDeleteConfirm}
        theme={theme}
        isDesign={deleteTarget?.type === 'design'}
        loading={deleting}
        onClose={() => { setShowDeleteConfirm(false); setDeleteTarget(null); }}
        onConfirm={handleDeleteConfirm}
      />

      <PaymentPromptModal
        visible={showPaymentPrompt}
        theme={theme}
        onClose={() => setShowPaymentPrompt(false)}
        onAddNow={() => { setShowPaymentPrompt(false); router.push('/payment-details'); }}
      />

      <EditProfileSheet
        visible={showEditProfile}
        theme={theme}
        profile={profile}
        onClose={() => setShowEditProfile(false)}
       onSaved={(updated) => {
    setShop((prev: any) => ({
      ...prev,
      profile: { ...prev.profile, ...updated },
    }));
    loadShop(true); // background sync, doesn't block UI
  }}
      />

      <NewCollectionSheet
        visible={showNewCollection}
        theme={theme}
        onClose={() => setShowNewCollection(false)}
        onCreated={() => loadShop()}
      />

      <UpdateCollectionSheet
        key={`${showUpdateCollection}-${collectionMenuTarget?.id ?? ''}`}
        visible={showUpdateCollection}
        theme={theme}
        collection={collectionMenuTarget}
        onClose={() => setShowUpdateCollection(false)}
        onUpdated={() => loadShop()}
      />

    <FollowersScreen
    visible={showFollowers}
    theme={theme}
    profileId={profile?.profileId || 0}
    // Passing current user's ID to hide their own follow button
    currentProfileId={!readOnly ? profile?.profileId : undefined} 
    initialTab={followersInitialTab}
    onClose={() => setShowFollowers(false)}
    />

      <CollectionDetailScreen
        visible={showCollectionDetail || Boolean(linkedCollection)}
        theme={theme}
        collection={showCollectionDetail ? collectionDetail : linkedCollection}
        username={profile?.fullName || profile?.username || 'designer'}
        readOnly={readOnly}
        onClose={() => { setShowCollectionDetail(false); setDismissedCollectionLink(collectionLinkKey); }}
        onRefresh={() => loadShop()}
        onShareDesign={handleShareDesign}
        onShareCollection={handleShareCollection}
      />
    </View>
  );
}

// ─── Shared styles ────────────────────────────────────────────────────────────
const S = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.3)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 8 },
  sheetTitle: { fontSize: 16, fontWeight: '700', paddingHorizontal: 20, marginBottom: 8 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  centerOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.3)', padding: 20 },
  centerCard: { width: '100%', maxWidth: 420, borderRadius: 18, padding: 20 },
  outlineBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderRadius: 10, paddingVertical: 13 },
  filledBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingVertical: 13 },
});

