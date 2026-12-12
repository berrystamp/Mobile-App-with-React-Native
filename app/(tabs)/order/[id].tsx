import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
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

import { useAppAlert } from '@/components/common/AppAlert';
import BottomSheetModal from '@/components/common/BottomSheetModal';
import { formatNaira } from '@/lib/currency';
import { useFileUpload } from '@/hooks/useFileUpload';
import { getMemoryMyProfileId, normalizeMessagesResponse } from '@/lib/messages';
import {
  AUTOGRAPH_PAGE,
  buildAutographHtml,
  buildDeliveryNoteHtml,
  DELIVERY_NOTE_PAGE,
  shareHtmlAsPdf,
} from '@/lib/orderDocuments';
import { resolveOrderAmounts } from '@/lib/orders';
import ApiService from '@/services/apiClient';
import { toProfileType, useAuthStore } from '@/store/authStore';

const DISPUTE_TYPES = [
  { value: 'PAYMENT_ISSUES', label: 'Payment issues' },
  { value: 'UNRESPONSIVE_VENDOR', label: 'Unresponsive vendor' },
  { value: 'FRAUDULENT_ACT', label: 'Fraudulent act' },
  { value: 'VIOLATION_OF_TERMS', label: 'Violation of terms' },
] as const;

const MAX_REVIEWS = 5;
const countdownLabels = ['Days', 'Hours', 'Mins', 'Secs'];

const toList = (response: any): any[] => {
  const body = response?.responseBody ?? response?.data ?? response;
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.content)) return body.content;
  return [];
};

const getDeadline = (order: any): Date | null => {
  const day = String(order?.deliveryDate || order?.dateOfDelivery || '').slice(0, 10);
  if (!day) return null;
  const created = new Date(order?.createdDate || order?.createdAt || '');
  if (Number.isNaN(created.getTime())) {
    const fallback = new Date(`${day}T23:59:59`);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const deadline = new Date(
    `${day}T${pad(created.getUTCHours())}:${pad(created.getUTCMinutes())}:${pad(created.getUTCSeconds())}Z`,
  );
  return Number.isNaN(deadline.getTime()) ? null : deadline;
};

const getCountdownParts = (deadline: Date | null): string[] => {
  if (!deadline) return ['00', '00', '00', '00'];
  const absDiff = Math.abs(deadline.getTime() - Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  return [
    pad(Math.floor(absDiff / 86400000)),
    pad(Math.floor((absDiff % 86400000) / 3600000)),
    pad(Math.floor((absDiff % 3600000) / 60000)),
    pad(Math.floor((absDiff % 60000) / 1000)),
  ];
};

const formatDate = (value?: string) => {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleDateString();
};

const formatBytes = (size?: number) => {
  const n = Number(size || 0);
  if (!n) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
};

const statusMeta = (status: string) => {
  switch (status) {
    case 'COMPLETED':
      return { label: 'COMPLETED', color: '#2E7D32', bg: '#E8F5E9' };
    case 'CANCELLED':
    case 'CANCELED':
    case 'TERMINATED':
    case 'REJECTED':
    case 'DECLINED':
      return { label: status === 'REJECTED' ? 'REJECTED' : 'CANCELLED', color: '#D32F2F', bg: '#FDECEA' };
    case 'ACTIVE':
    case 'IN_PROGRESS':
      return { label: 'ACTIVE', color: '#F57C00', bg: '#FFF3E0' };
    case 'AWAITING_CONFIRMATION':
      return { label: 'AWAITING CONFIRMATION', color: '#1565C0', bg: '#E3F2FD' };
    case 'DELIVER_REQUESTED':
      return { label: 'DELIVERY REQUESTED', color: '#1565C0', bg: '#E3F2FD' };
    case 'PICKUP_REQUESTED':
      return { label: 'PICKUP REQUESTED', color: '#1565C0', bg: '#E3F2FD' };
    default:
      return { label: status || 'REVIEW', color: '#4D44B5', bg: '#EDEAFB' };
  }
};

type Theme = {
  bg: string; card: string; text: string; sub: string; border: string; accent: string; danger: string; input: string;
};
const ThemeCtx = React.createContext<Theme>({
  bg: '#fff', card: '#fff', text: '#000', sub: '#666', border: '#eee', accent: '#4D44B5', danger: '#E5484D', input: '#f4f4f4',
});

function Card({ children, style }: { children: React.ReactNode; style?: any }) {
  const theme = useContext(ThemeCtx);
  return <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }, style]}>{children}</View>;
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  const theme = useContext(ThemeCtx);
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: theme.sub }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: theme.text, fontWeight: bold ? '800' : '600' }]}>{value}</Text>
    </View>
  );
}

function Info({ text }: { text: string }) {
  const theme = useContext(ThemeCtx);
  return <Text style={{ color: theme.sub, fontSize: 13, textAlign: 'center', fontWeight: '600' }}>{text}</Text>;
}

function Btn({
  label,
  onPress,
  kind = 'primary',
  loading: isBusy,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const theme = useContext(ThemeCtx);
  const color = kind === 'primary' ? '#FFFFFF' : kind === 'danger' ? theme.danger : theme.accent;
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={disabled || isBusy}
      onPress={onPress}
      style={[
        styles.btn,
        kind === 'primary'
          ? { backgroundColor: theme.accent }
          : { borderWidth: 1, borderColor: kind === 'danger' ? theme.danger : theme.accent },
        (disabled || isBusy) && { opacity: 0.5 },
      ]}
    >
      {isBusy ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={16} color={color} style={{ marginRight: 6 }} /> : null}
          <Text style={[styles.btnText, { color }]}>{label}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

function OrderDetailScreen() {
  const isDark = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const role = toProfileType(useAuthStore((state) => state.role));
  const { show: showAlert, element: alertElement } = useAppAlert();
  const { uploadFile, uploading: uploadingDeliverable } = useFileUpload();

  const isCustomer = role === 'CUSTOMER';
  const isPrinterRole = role === 'PRINTER';
  const isDesignerRole = role === 'DESIGNER';

  const [order, setOrder] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [designs, setDesigns] = useState<any[]>([]);
  const [designsLoading, setDesignsLoading] = useState(false);
  const [uploads, setUploads] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [showMockup, setShowMockup] = useState(false);
  const [expandedReview, setExpandedReview] = useState<number | null>(0);
  const [viewImage, setViewImage] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<string[]>(['00', '00', '00', '00']);
  const [busy, setBusy] = useState<string | null>(null);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewComment, setReviewComment] = useState('');
  const [approvedOpen, setApprovedOpen] = useState(false);
  const [logisticsOpen, setLogisticsOpen] = useState(false);
  const [logisticsAck, setLogisticsAck] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [disputeType, setDisputeType] = useState<string>(DISPUTE_TYPES[0].value);
  const [disputeComment, setDisputeComment] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const theme = useMemo(
    () => ({
      bg: isDark ? '#0B0B0F' : '#F6F5F9',
      card: isDark ? '#17171D' : '#FFFFFF',
      text: isDark ? '#F3F3F3' : '#1A1A1A',
      sub: isDark ? '#A6A1B1' : '#6B6775',
      border: isDark ? '#2A2A33' : '#ECE9F3',
      accent: '#4D44B5',
      danger: '#E5484D',
      input: isDark ? '#1F1F27' : '#F4F3F8',
    }),
    [isDark],
  );

  const orderType = String(
    order?.orderRequest?.orderType ||
      (order?.orderRequest?.printRequest?.id || order?.orderRequest?.printRequest?.mockName ? 'PRINT' : 'DESIGN'),
  ).toUpperCase();
  const isPrint = orderType === 'PRINT';
  const status: string = order?.orderStatus || '';
  const request = order?.orderRequest || {};
  const printRequest = request?.printRequest || {};
  const customerProfile = request?.customerProfile || {};
  const providerProfile = request?.providerProfile || {};
  const myProfileId = isCustomer ? customerProfile?.id : providerProfile?.id;
  const recipientId = isCustomer ? providerProfile?.id : customerProfile?.id;

  const loadOrder = useCallback(
    async (silent = false) => {
      if (!id) return;
      try {
        if (!silent) setLoading(true);
        const response = await ApiService.getManageOrderById(id, toProfileType(role));
        setOrder(response?.responseBody || response?.data || response || null);
      } catch (error: any) {
        showAlert({
          type: 'error',
          title: 'Unable to load order',
          message: error?.response?.data?.responseMessage || error?.message || 'Please try again.',
        });
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, role],
  );

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const loadDesigns = useCallback(async () => {
    if (!order?.id || isPrint) return;
    try {
      setDesignsLoading(true);
      setDesigns(toList(await ApiService.getOrderCustomDesigns(order.id)));
    } catch {
      setDesigns([]);
    } finally {
      setDesignsLoading(false);
    }
  }, [order?.id, isPrint]);

  useEffect(() => {
    loadDesigns();
  }, [loadDesigns]);

  useEffect(() => {
    if (!order?.id || !isPrint || !isPrinterRole) return;
    ApiService.getOrderDesignUploads(order.id)
      .then((res) => setUploads(toList(res)))
      .catch(() => setUploads([]));
  }, [order?.id, isPrint, isPrinterRole]);

  const loadMessages = useCallback(async () => {
    if (!order?.id) return;
    try {
      const response = await ApiService.getOrderConversationMessages(order.id);
      const mine = Number(myProfileId || getMemoryMyProfileId(role) || 0);
      setMessages(normalizeMessagesResponse(response, mine));
    } catch {
      /* keep previous messages */
    }
  }, [order?.id, myProfileId, role]);

  useEffect(() => {
    loadMessages();
    const timer = setInterval(loadMessages, 10000);
    return () => clearInterval(timer);
  }, [loadMessages]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadOrder(true), loadMessages(), loadDesigns()]);
    } finally {
      setRefreshing(false);
    }
  }, [loadOrder, loadMessages, loadDesigns]);

  const deadline = useMemo(() => getDeadline(order), [order]);
  const hideCountdown = ['COMPLETED', 'CANCELLED', 'CANCELED', 'REJECTED'].includes(status);
  const isOverdue = Boolean(deadline && !hideCountdown && deadline.getTime() < Date.now());
  useEffect(() => {
    if (!deadline || hideCountdown) return;
    const tick = () => setTimeLeft(getCountdownParts(deadline));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadline, hideCountdown]);

  const run = async (key: string, task: () => Promise<any>, successTitle: string, successMessage: string) => {
    if (busy) return;
    setBusy(key);
    try {
      await task();
      showAlert({ type: 'success', title: successTitle, message: successMessage });
      await loadOrder(true);
      await loadDesigns();
    } catch (e: any) {
      showAlert({
        type: 'error',
        title: 'Action failed',
        message: e?.response?.data?.responseMessage || e?.message || 'Please try again.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleProviderDeliver = () =>
    run(
      'deliver',
      () => ApiService.deliverOrder(order.id),
      'Order delivered',
      isPrint
        ? 'Order has been delivered. You will be notified when the customer accepts delivery.'
        : 'Order marked as complete.',
    );

  const handleCustomerConfirm = () =>
    run('confirm', () => ApiService.confirmOrder(order.id), 'Order confirmed', 'Order confirmed.');

  const handleContactLogistics = () => setLogisticsOpen(true);

  const handleRequestDispatch = async () => {
    if (!order?.id || busy) return;
    setBusy('logistics');
    try {
      await ApiService.requestLogistics(order.id, 'DELIVERY');
      setLogisticsOpen(false);
      setLogisticsAck(true);
      showAlert({
        type: 'success',
        title: 'Dispatch requested',
        message: 'Berrystamp dispatch has been notified for delivery.',
      });
      await loadOrder(true);
    } catch (e: any) {
      showAlert({
        type: 'error',
        title: 'Logistics request failed',
        message: e?.response?.data?.responseMessage || e?.message || 'Unable to request Berrystamp dispatch right now.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleUploadDesignerDeliverable = async () => {
    if (!order?.id || busy || uploadingDeliverable) return;
    try {
      const ImagePicker = require('expo-image-picker') as typeof import('expo-image-picker');
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showAlert({
          type: 'warning',
          title: 'Permission required',
          message: 'Please allow media library access to upload your design.',
        });
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.9,
      });
      if (picked.canceled || !picked.assets?.[0]?.uri) return;

      setBusy('upload-design');
      const uploaded = await uploadFile(picked.assets[0].uri);
      if (!uploaded?.path) {
        throw new Error('Could not resolve uploaded file path.');
      }
      await ApiService.uploadOrderDesign(order.id, uploaded.path);
      showAlert({
        type: 'success',
        title: 'Design uploaded',
        message: 'Your deliverable was uploaded for client review.',
      });
      await loadDesigns();
      await loadOrder(true);
    } catch (e: any) {
      showAlert({
        type: 'error',
        title: 'Upload failed',
        message: e?.response?.data?.responseMessage || e?.message || 'Unable to upload design.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleSubmitReview = async () => {
    const latest = designs[0];
    if (!latest?.id || !reviewComment.trim()) {
      showAlert({ type: 'warning', title: 'Feedback required', message: 'Please write your feedback for the designer.' });
      return;
    }
    setBusy('review');
    try {
      await ApiService.reviewOrderCustomDesign(order.id, latest.id, reviewComment.trim());
      setReviewOpen(false);
      setReviewComment('');
      showAlert({ type: 'success', title: 'Review sent', message: 'Your feedback was sent to the designer.' });
      await loadDesigns();
      await loadOrder(true);
    } catch (e: any) {
      showAlert({
        type: 'error',
        title: 'Review not sent',
        message: e?.response?.data?.responseMessage || e?.message || 'Please try again.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleTerminate = async () => {
    setBusy('cancel');
    try {
      await ApiService.cancelOrderByCustomer(order.id, {
        comment: disputeComment.trim() || 'No comment provided',
        disputeType,
      });
      setCancelOpen(false);
      setDisputeComment('');
      showAlert({ type: 'success', title: 'Order cancelled', message: 'Your cancellation was submitted.' });
      await loadOrder(true);
    } catch (e: any) {
      showAlert({
        type: 'error',
        title: 'Failed',
        message: e?.response?.data?.responseMessage || e?.message || 'Could not cancel order.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadAutograph = async () => {
    if (busy) return;
    setBusy('autograph');
    try {
      let message: string | undefined;
      const designId = printRequest?.designId;
      if (designId) {
        try {
          const res = await ApiService.fetchDesignById(Number(designId));
          const body = res?.responseBody ?? res?.data ?? res;
          message = body?.autographMessage || undefined;
        } catch {
          message = undefined;
        }
      }
      await shareHtmlAsPdf(
        buildAutographHtml(order, message),
        `Digital-Autograph-${String(order.id).padStart(6, '0')}`,
        AUTOGRAPH_PAGE.width,
        AUTOGRAPH_PAGE.height,
      );
    } catch (e: any) {
      showAlert({
        type: 'error',
        title: 'Download failed',
        message: e?.message || 'Could not generate the digital autograph.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleDeliveryNote = async () => {
    if (busy) return;
    setBusy('note');
    try {
      await shareHtmlAsPdf(
        buildDeliveryNoteHtml(order),
        `delivery-note-${order.id}`,
        DELIVERY_NOTE_PAGE.width,
        DELIVERY_NOTE_PAGE.height,
      );
    } catch (e: any) {
      showAlert({
        type: 'error',
        title: 'Delivery note failed',
        message: e?.message || 'Failed to generate delivery note, please try again.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleSend = async () => {
    if (status === 'COMPLETED') return;
    const content = draft.trim();
    if (!content || sending || !order?.id) return;
    if (!recipientId) {
      showAlert({ type: 'error', title: 'Message not sent', message: 'No recipient found for this order.' });
      return;
    }
    setSending(true);
    try {
      await ApiService.sendOrderMessage(order.id, {
        toProfileId: Number(recipientId),
        content,
        chatType: 'DIRECT',
      });
      setDraft('');
      await loadMessages();
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
    } catch (e: any) {
      showAlert({
        type: 'error',
        title: 'Message not sent',
        message: e?.response?.data?.responseMessage || e?.message || 'Please try again.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/manage-order');
    }
  }, []);

  if (loading && !order) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <TouchableOpacity
          onPress={handleBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={{ padding: 16, alignSelf: 'flex-start' }}
        >
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <TouchableOpacity
          onPress={handleBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={{ padding: 16, alignSelf: 'flex-start' }}
        >
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <View style={styles.center}>
          <Text style={{ color: theme.text, fontSize: 16 }}>Order not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const meta = statusMeta(status);
  const amounts = resolveOrderAmounts(order, isPrint);
  const deliveryAddress =
    typeof printRequest?.deliveryAddress === 'string'
      ? printRequest.deliveryAddress
      : printRequest?.deliveryAddress?.address || printRequest?.deliveryAddress?.name || 'N/A';
  const mockupUrl = printRequest?.mockItemUrl || '';
  const designImage =
    printRequest?.designCoverImage?.url ||
    printRequest?.designFrontImageUrl ||
    printRequest?.designCoverImage?.previewUrl ||
    '';
  const counterpartName = isCustomer ? providerProfile?.name : customerProfile?.name;
  const counterpartLabel = isCustomer ? (isPrint ? 'Printer' : 'Designer') : 'Customer';
  const latestDesign = designs[0];

  const renderActions = () => {
    if (isCustomer) {
      if (status === 'REVIEW') return <Info text={isPrint ? 'Printer order review' : 'Design order in review'} />;
      if (status === 'REJECTED') return <Info text={isPrint ? 'Printer order rejected' : 'Design order rejected'} />;
      if (status === 'CANCELLED' || status === 'CANCELED') return <Info text={isPrint ? 'Print order cancelled' : 'Design order cancelled'} />;
      if (status === 'COMPLETED') return <Btn label="Review Order" kind="secondary" onPress={() => setApprovedOpen(true)} />;
      if (isPrint) {
        if (status === 'ACTIVE') return <Info text="Waiting for printer to deliver order" />;
        return <Btn label="Confirm Delivery" loading={busy === 'confirm'} onPress={handleCustomerConfirm} />;
      }
      if (designsLoading) return <ActivityIndicator color={theme.accent} />;
      return (
        <View style={{ gap: 10 }}>
          <Btn
            label="Review Design"
            kind="secondary"
            disabled={
              (status !== 'ACTIVE' && status !== 'AWAITING_CONFIRMATION') ||
              designs.length === 0 ||
              !!latestDesign?.review ||
              designs.length > MAX_REVIEWS
            }
            onPress={() => setReviewOpen(true)}
          />
          <Btn
            label="Approve Order"
            loading={busy === 'confirm'}
            disabled={status !== 'AWAITING_CONFIRMATION' || designs.length < 1}
            onPress={handleCustomerConfirm}
          />
          {order.orderRequest?.customDesignRequest?.isReferenceDesign ? (
            <Text style={{ color: theme.accent, fontSize: 12, textAlign: 'center' }}>
              You have only a maximum of {MAX_REVIEWS} times to review this order.
            </Text>
          ) : null}
        </View>
      );
    }

    if (isPrinterRole) {
      if (status === 'REVIEW') return <Info text="Printer: Order review" />;
      if (status === 'REJECTED') return <Info text="Printer: Order rejected" />;
      if (status === 'CANCELLED' || status === 'CANCELED') return <Info text="Printer: Order cancelled" />;
      const note = <Btn label="Delivery Note" kind="secondary" icon="download-outline" loading={busy === 'note'} onPress={handleDeliveryNote} />;
      if (status === 'COMPLETED') return <View style={{ gap: 10 }}>{note}<Info text="Printer: Order completed" /></View>;
      if (status === 'AWAITING_CONFIRMATION') return <View style={{ gap: 10 }}>{note}<Info text="Printer: Awaiting confirmation" /></View>;
      if (status === 'DELIVER_REQUESTED') {
        return (
          <View style={{ gap: 10 }}>
            {note}
            <Btn label="Deliver Order" loading={busy === 'deliver'} onPress={handleProviderDeliver} />
          </View>
        );
      }
      return (
        <View style={{ gap: 10 }}>
          {note}
          {logisticsAck ? (
            <Btn label="Deliver Order" loading={busy === 'deliver'} onPress={handleProviderDeliver} />
          ) : (
            <Btn label="Contact Logistics" onPress={handleContactLogistics} />
          )}
        </View>
      );
    }

    if (status === 'CANCELLED' || status === 'CANCELED') return <Info text="Designer: Order cancelled" />;
    if (status === 'REVIEW') return <Info text="Designer: Order review" />;
    if (status === 'REJECTED') return <Info text="Designer: Order rejected" />;
    if (status === 'COMPLETED') return <Info text="Designer: Order completed" />;
    if (status === 'AWAITING_CONFIRMATION') return <Info text="Waiting for customer to accept order" />;
    return (
      <View style={{ gap: 8 }}>
        <Btn
          label="Mark as Complete"
          loading={busy === 'deliver'}
          disabled={designsLoading || designs.length === 0}
          onPress={handleProviderDeliver}
        />
        {!designsLoading && designs.length === 0 ? (
          <Info text="Upload your design on the web app first, then mark this order as complete here." />
        ) : null}
      </View>
    );
  };

  const renderDesignSection = () => {
    if (isPrint) {
      return (
        <Card>
          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Design</Text>
            <TouchableOpacity onPress={() => setShowMockup((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ color: theme.accent, fontSize: 13, fontWeight: '600' }}>
                {showMockup ? 'Hide' : 'Show'} Mockup & preference
              </Text>
              <Ionicons name={showMockup ? 'chevron-up' : 'chevron-down'} size={16} color={theme.accent} style={{ marginLeft: 4 }} />
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <TouchableOpacity disabled={!designImage} onPress={() => setViewImage(designImage)}>
              {designImage ? (
                <Image source={{ uri: designImage }} style={[styles.designImg, { backgroundColor: theme.input }]} contentFit="contain" />
              ) : (
                <View style={[styles.designImg, styles.center, { backgroundColor: theme.input }]}>
                  <Ionicons name="image-outline" size={28} color={theme.sub} />
                </View>
              )}
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontSize: 17, fontWeight: '700' }}>{printRequest?.mockName || order.title}</Text>
            </View>
          </View>
          {showMockup ? (
            <View style={{ marginTop: 16, gap: 8 }}>
              {mockupUrl ? (
                <TouchableOpacity onPress={() => setViewImage(mockupUrl)}>
                  <Image source={{ uri: mockupUrl }} style={[styles.mockImg, { backgroundColor: theme.input }]} contentFit="contain" />
                </TouchableOpacity>
              ) : null}
              <Row label="Mockup item" value={printRequest?.mockName || 'N/A'} />
              <Row label="Item source" value={printRequest?.sourceOfItem || 'N/A'} />
              <Row label="Printing type" value="Recommended" />
              <Row label="Colour" value={printRequest?.colour || 'N/A'} />
              <Row label="Size" value={printRequest?.size || 'N/A'} />
              <Row label="Quantity" value={String(printRequest?.quantity ?? 'N/A')} />
            </View>
          ) : null}
          {isPrinterRole ? (
            <View style={{ marginTop: 16 }}>
              <Text style={{ color: theme.text, fontWeight: '700', marginBottom: 8 }}>Design files</Text>
              {uploads.length === 0 ? (
                <Text style={{ color: theme.sub, fontSize: 13 }}>No design files available.</Text>
              ) : (
                uploads.map((u: any, i: number) => {
                  const file = u?.fileUpload || {};
                  const isImage = String(file?.contentType || '').startsWith('image/');
                  return (
                    <TouchableOpacity
                      key={String(u?.id ?? i)}
                      disabled={!isImage}
                      onPress={() => setViewImage(file?.url)}
                      style={[styles.fileRow, { borderColor: theme.border }]}
                    >
                      {isImage && file?.url ? (
                        <Image source={{ uri: file.url }} style={{ width: 44, height: 44, borderRadius: 8 }} contentFit="cover" />
                      ) : (
                        <Ionicons name="document-outline" size={28} color={theme.sub} />
                      )}
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '600' }}>{file?.name || 'Design file'}</Text>
                        <Text style={{ color: theme.sub, fontSize: 12 }}>{formatBytes(file?.size)}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          ) : null}
        </Card>
      );
    }

    return (
      <>
        {isCustomer && latestDesign ? (
          <Card>
            <View style={styles.sectionHead}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Design</Text>
              <TouchableOpacity onPress={() => setShowMockup((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ color: theme.accent, fontSize: 13, fontWeight: '600' }}>{showMockup ? 'Collapse' : 'Show Mockup'}</Text>
                <Ionicons name={showMockup ? 'chevron-up' : 'chevron-down'} size={16} color={theme.accent} style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: theme.sub, marginBottom: 10 }}>{latestDesign?.name}</Text>
            {latestDesign?.coverImage?.url ? (
              <TouchableOpacity onPress={() => setViewImage(latestDesign.coverImage.url)}>
                <Image source={{ uri: latestDesign.coverImage.url }} style={[styles.designImg, { backgroundColor: theme.input }]} contentFit="contain" />
              </TouchableOpacity>
            ) : null}
            {showMockup ? (
              <View style={{ marginTop: 14 }}>
                <Text style={{ color: theme.text, fontWeight: '700', marginBottom: 8 }}>Mockups</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {(Array.isArray(latestDesign?.mocks) ? latestDesign.mocks : []).map((m: any, i: number) => (
                    <TouchableOpacity key={String(m?.id ?? i)} onPress={() => setViewImage(m?.image?.url)}>
                      <Image source={{ uri: m?.image?.url }} style={[styles.thumb, { backgroundColor: theme.input }]} contentFit="cover" />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null}
          </Card>
        ) : null}

        <Card>
          <View style={styles.sectionHead}>
            <View>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                {isCustomer ? 'Reviews' : 'Received reviews'}
              </Text>
              <Text style={{ color: theme.sub, fontSize: 12, marginTop: 2 }}>
                {isCustomer ? 'You can only review this order 5 times' : 'Your client can only review this order 5 times'}
              </Text>
            </View>
            <Text style={{ color: theme.accent, fontWeight: '700' }}>{designs.length}/{MAX_REVIEWS} used</Text>
          </View>
          {designsLoading ? (
            <ActivityIndicator color={theme.accent} />
          ) : designs.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 14 }}>
              <Ionicons name="chatbox-ellipses-outline" size={34} color={theme.sub} />
              <Text style={{ color: theme.text, fontWeight: '700', marginTop: 6 }}>No review yet</Text>
              <Text style={{ color: theme.sub, fontSize: 12, marginTop: 2 }}>
                {isCustomer ? 'You have not made any review on the design' : 'No design has been reviewed yet'}
              </Text>
            </View>
          ) : (
            designs.map((design: any, index: number) => {
              const open = expandedReview === index;
              return (
                <View key={String(design?.id ?? index)} style={[styles.reviewItem, { borderColor: theme.border }]}>
                  <TouchableOpacity activeOpacity={0.8} onPress={() => setExpandedReview(open ? null : index)} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {design?.coverImage?.url ? (
                      <Image source={{ uri: design.coverImage.url }} style={{ width: 56, height: 56, borderRadius: 10 }} contentFit="cover" />
                    ) : null}
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={{ color: theme.text, fontWeight: '700' }}>Review {index + 1}</Text>
                      <Text numberOfLines={open ? undefined : 2} style={{ color: theme.sub, fontSize: 13, marginTop: 2 }}>
                        {design?.review?.comment || 'No comment yet'}
                      </Text>
                    </View>
                    <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={theme.accent} />
                  </TouchableOpacity>
                  {open ? (
                    <View style={{ marginTop: 12 }}>
                      <Text style={{ color: theme.text, fontWeight: '700', marginBottom: 8 }}>Mockups</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        {(Array.isArray(design?.mocks) ? design.mocks : []).map((m: any, i: number) => (
                          <TouchableOpacity key={String(m?.id ?? i)} onPress={() => setViewImage(m?.image?.url)}>
                            <Image source={{ uri: m?.image?.url }} style={[styles.thumb, { backgroundColor: theme.input }]} contentFit="cover" />
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </Card>
      </>
    );
  };

  const renderChat = () => {
    const isChatDisabled = status === 'COMPLETED';
    return (
      <Card>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Chat Room</Text>
          <Text style={{ color: theme.sub, fontSize: 12 }}>{counterpartName || ''}</Text>
        </View>
        <View style={{ maxHeight: 320, minHeight: 80 }}>
          <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
            {messages.length === 0 ? (
              <Text style={{ color: theme.sub, textAlign: 'center', paddingVertical: 18 }}>No messages yet.</Text>
            ) : (
              messages.map((m: any) => {
                const mine = m.author === 'me';
                const imageUri: string | undefined =
                  m.imageUrl ||
                  (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(String(m.text || '')) && String(m.text).startsWith('http') ? m.text : undefined);
                return (
                  <View key={String(m.id)} style={{ alignItems: mine ? 'flex-end' : 'flex-start', marginBottom: 8 }}>
                    <View
                      style={{
                        maxWidth: '82%',
                        borderRadius: 14,
                        padding: 10,
                        backgroundColor: mine ? theme.accent : theme.input,
                      }}
                    >
                      {imageUri ? (
                        <TouchableOpacity onPress={() => setViewImage(imageUri)}>
                          <Image source={{ uri: imageUri }} style={{ width: 160, height: 160, borderRadius: 8 }} contentFit="cover" />
                        </TouchableOpacity>
                      ) : (
                        <Text style={{ color: mine ? '#fff' : theme.text, fontSize: 14 }}>{m.text}</Text>
                      )}
                      <Text style={{ color: mine ? '#ffffffaa' : theme.sub, fontSize: 10, marginTop: 4, textAlign: 'right' }}>
                        {m.createdAtLabel}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
        {isChatDisabled ? (
          <View style={[styles.chatInputRow, { backgroundColor: theme.input, opacity: 0.7, paddingVertical: 12 }]}>
            <Ionicons name="lock-closed-outline" size={16} color={theme.sub} style={{ marginRight: 8 }} />
            <Text style={{ color: theme.sub, fontSize: 13, flex: 1 }}>
              Chat is disabled because this order has been completed.
            </Text>
          </View>
        ) : (
          <View style={[styles.chatInputRow, { backgroundColor: theme.input }]}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Type a message..."
              placeholderTextColor={theme.sub}
              style={{ flex: 1, color: theme.text, paddingVertical: 8, maxHeight: 90 }}
              multiline
              onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 300)}
            />
            <TouchableOpacity onPress={handleSend} disabled={sending || !draft.trim()} style={{ padding: 6, opacity: sending || !draft.trim() ? 0.4 : 1 }}>
              {sending ? <ActivityIndicator size="small" color={theme.accent} /> : <Ionicons name="send" size={20} color={theme.accent} />}
            </TouchableOpacity>
          </View>
        )}
      </Card>
    );
  };

  const canTerminate = isCustomer && (status === 'REVIEW' || status === 'ACTIVE');
  const showAutograph = isCustomer && isPrint && status === 'COMPLETED' && order?.paid;

  return (
    <ThemeCtx.Provider value={theme}>
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: theme.bg }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text numberOfLines={1} style={[styles.headerTitle, { color: theme.text }]}>{order.title || 'Order'}</Text>
        <View style={[styles.chip, { backgroundColor: meta.bg }]}>
          <Text style={{ color: meta.color, fontSize: 10, fontWeight: '800' }}>{meta.label}</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.accent} />}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: Math.max(insets.bottom, Platform.OS === 'android' ? 48 : 20) + 32,
            gap: 14,
          }}
        >
          <Card>
            <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 10 }]}>Order details</Text>
            <Row label="Description" value={order.description || 'N/A'} />
            <Row label={`${counterpartLabel}:`} value={counterpartName || 'N/A'} />
            <Row label="Order date" value={formatDate(order.createdDate || order.createdAt)} />
            <Row label="Expected delivery date" value={String(order.deliveryDate || '').slice(0, 10) || 'N/A'} />
            <Row label="Design amount" value={formatNaira(amounts.design)} />
            {isPrint ? (
              <>
                <Row label="Printing amount" value={formatNaira(amounts.printing)} />
                <Row label="Delivery amount" value={formatNaira(amounts.delivery)} />
                {order.itemProvidedByCustomer ? <Row label="Pickup amount" value={formatNaira(amounts.pickup)} /> : null}
                <Row label="Delivery address" value={deliveryAddress} />
              </>
            ) : null}
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <Row label="Total amount" value={formatNaira(amounts.total)} bold />
            <Row label="Payment status" value={order.paid ? 'PAID' : 'UNPAID'} bold />
          </Card>

          <Card>
            {renderActions()}
            {!hideCountdown && deadline ? (
              <View style={{ marginTop: 16 }}>
                <Text style={{ textAlign: 'center', color: isOverdue ? theme.danger : theme.sub, fontSize: 11, letterSpacing: 1.5, fontWeight: '700', marginBottom: 10 }}>
                  {isOverdue ? 'OVERDUE BY' : 'TIME REMAINING'}
                </Text>
                <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
                  {timeLeft.map((part, i) => (
                    <View key={countdownLabels[i]} style={[styles.timeBox, { backgroundColor: isOverdue ? (isDark ? '#3B1219' : '#FDECEA') : theme.input }]}>
                      <Text style={{ color: isOverdue ? theme.danger : theme.accent, fontSize: 20, fontWeight: '800' }}>{part}</Text>
                      <Text style={{ color: isOverdue ? theme.danger : theme.sub, fontSize: 9, fontWeight: '700' }}>{countdownLabels[i].toUpperCase()}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </Card>

          {renderDesignSection()}
          {renderChat()}

          {canTerminate ? (
            <Btn label="Terminate Order" kind="danger" onPress={() => setCancelOpen(true)} />
          ) : null}

          {showAutograph ? (
            <Card style={{ alignItems: 'center', gap: 10 }}>
              <Ionicons name="ribbon-outline" size={30} color={theme.sub} />
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16 }}>Digital Autograph</Text>
              <View style={{ backgroundColor: '#FEF3C7', borderRadius: 10, padding: 12 }}>
                <Text style={{ color: '#92400E', fontSize: 12, textAlign: 'center', lineHeight: 18 }}>
                  Digital Autograph: (Design ownership is issued to the customer. No artist can sell this design to another customer, securing your brand identity and exclusivity of your design.)
                </Text>
              </View>
              <View style={{ alignSelf: 'stretch' }}>
                <Btn label="Download Autograph" icon="download-outline" loading={busy === 'autograph'} onPress={handleDownloadAutograph} />
              </View>
              <Text style={{ color: '#2563EB', fontSize: 12 }}>Your digital proof of purchase</Text>
            </Card>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {alertElement}

      <Modal visible={!!viewImage} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setViewImage(null)}>
        <Pressable style={styles.viewer} onPress={() => setViewImage(null)}>
          {viewImage ? <Image source={{ uri: viewImage }} style={{ width: '100%', height: '80%' }} contentFit="contain" /> : null}
          <Text style={{ color: '#fff', marginTop: 12 }}>Tap anywhere to close</Text>
        </Pressable>
      </Modal>

      <BottomSheetModal
        visible={logisticsOpen}
        onClose={() => {
          setLogisticsOpen(false);
        }}
      >
        <View style={{ alignItems: 'center', gap: 10 }}>
          <Ionicons name="bicycle-outline" size={44} color={theme.accent} />
          <Text style={{ color: theme.text, fontSize: 18, fontWeight: '800' }}>Contact logistics</Text>
          <Text style={{ color: theme.sub, textAlign: 'center', marginBottom: 4 }}>
            Request Berrystamp dispatch to deliver this order, or arrange local delivery directly.
          </Text>
          <View style={{ alignSelf: 'stretch', gap: 10 }}>
            <Btn
              label="Get Berrystamp dispatch"
              loading={busy === 'logistics'}
              onPress={handleRequestDispatch}
            />
            <Btn
              label="Use local logistics"
              kind="secondary"
              onPress={() => {
                setLogisticsOpen(false);
                setLogisticsAck(true);
              }}
            />
          </View>
        </View>
      </BottomSheetModal>

      <BottomSheetModal visible={reviewOpen} onClose={() => setReviewOpen(false)}>
        <Text style={{ color: theme.text, fontSize: 16, fontWeight: '700', marginBottom: 12 }}>
          Please write your feedback message to the designer
        </Text>
        <TextInput
          value={reviewComment}
          onChangeText={setReviewComment}
          placeholder="Write message"
          placeholderTextColor={theme.sub}
          multiline
          style={[styles.textarea, { backgroundColor: theme.input, color: theme.text }]}
        />
        <Btn label="Send Review" loading={busy === 'review'} onPress={handleSubmitReview} />
      </BottomSheetModal>

      <BottomSheetModal visible={cancelOpen} onClose={() => setCancelOpen(false)}>
        <Text style={{ color: theme.text, fontSize: 16, fontWeight: '700', marginBottom: 4 }}>You are about to cancel this order</Text>
        <Text style={{ color: theme.sub, fontSize: 13, marginBottom: 12 }}>
          This action cannot be undone and you will not be refunded upon order termination.
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {DISPUTE_TYPES.map((d) => (
            <TouchableOpacity
              key={d.value}
              onPress={() => setDisputeType(d.value)}
              style={[
                styles.pill,
                { borderColor: disputeType === d.value ? theme.accent : theme.border, backgroundColor: disputeType === d.value ? theme.accent + '22' : 'transparent' },
              ]}
            >
              <Text style={{ color: disputeType === d.value ? theme.accent : theme.text, fontSize: 12, fontWeight: '600' }}>{d.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TextInput
          value={disputeComment}
          onChangeText={setDisputeComment}
          placeholder="Describe the issue (optional)"
          placeholderTextColor={theme.sub}
          multiline
          style={[styles.textarea, { backgroundColor: theme.input, color: theme.text, height: 90 }]}
        />
        <Btn label="Cancel Order" kind="danger" loading={busy === 'cancel'} onPress={handleTerminate} />
      </BottomSheetModal>

      <BottomSheetModal visible={approvedOpen} onClose={() => setApprovedOpen(false)}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Ionicons name="thumbs-up" size={56} color={theme.sub} />
          <Text style={{ color: theme.text, fontSize: 20, fontWeight: '800' }}>Thank you</Text>
          <Text style={{ color: theme.sub, textAlign: 'center', marginBottom: 8 }}>
            Please, kindly take a few minutes to rate and review your experience with the {isPrint ? 'printer' : 'designer'}.
          </Text>
          <View style={{ alignSelf: 'stretch', gap: 10 }}>
            <Btn
              label="Rate Now"
              onPress={() => {
                setApprovedOpen(false);
                router.push({
                  pathname: '/shop-reviews',
                  params: {
                    profileId: String(providerProfile?.id ?? ''),
                    canRate: '1',
                    providerName: String(providerProfile?.name ?? (isPrint ? 'Printer' : 'Designer')),
                  },
                });
              }}
            />
            <Btn label="Back to Home" kind="secondary" onPress={() => { setApprovedOpen(false); router.replace('/(tabs)'); }} />
          </View>
        </View>
      </BottomSheetModal>
    </SafeAreaView>
    </ThemeCtx.Provider>
  );
}

class OrderPageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected error loading order.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#FFFFFF' }}>
          <Ionicons name="alert-circle-outline" size={48} color="#E5484D" />
          <Text style={{ fontSize: 17, fontWeight: '700', marginTop: 12, color: '#111827', textAlign: 'center' }}>
            Unable to display order page
          </Text>
          <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 6, textAlign: 'center' }}>
            {this.state.message}
          </Text>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 20 }}>
            <TouchableOpacity
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace('/(tabs)/manage-order');
              }}
              style={{ borderWidth: 1, borderColor: '#4D44B5', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12 }}
            >
              <Text style={{ color: '#4D44B5', fontWeight: '700' }}>Go Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => this.setState({ hasError: false, message: '' })}
              style={{ backgroundColor: '#4D44B5', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12 }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Retry</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

export default function OrderDetailRoute() {
  return (
    <OrderPageErrorBoundary>
      <OrderDetailScreen />
    </OrderPageErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 10 },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '700' },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 5, gap: 12 },
  rowLabel: { fontSize: 13, flex: 0.45 },
  rowValue: { fontSize: 13, flex: 0.55, textAlign: 'right' },
  divider: { height: 1, marginVertical: 8 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 18 },
  btnText: { fontSize: 15, fontWeight: '700' },
  designImg: { width: 120, height: 100, borderRadius: 12 },
  mockImg: { width: '100%', height: 200, borderRadius: 12 },
  thumb: { width: 88, height: 88, borderRadius: 10, marginRight: 10 },
  fileRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 8, marginBottom: 8 },
  reviewItem: { borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 10 },
  chatInputRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 12, marginTop: 12 },
  timeBox: { alignItems: 'center', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, minWidth: 56 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
  textarea: { borderRadius: 12, padding: 12, height: 140, textAlignVertical: 'top', marginBottom: 14 },
  pill: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
});
