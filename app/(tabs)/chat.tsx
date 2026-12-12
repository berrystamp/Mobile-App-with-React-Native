import { resolveOrderAmounts } from "@/lib/orders";
import { paymentCallbackUrl } from "@/lib/sharing";
import BottomSheetModal from "@/components/common/BottomSheetModal";
import { getAccountProfile } from '@/lib/accountProfile';
import { toProfileType, useAuthStore } from '@/store/authStore';
import { useAppAlert } from "@/components/common/AppAlert";
import { AvatarBadge } from "@/components/messages/AvatarBadge";
import { useFileUpload } from "@/hooks/useFileUpload";
import { ENV } from "@/lib/config/env";
import {
    getBackendMessageId,
    getCachedConversationMessages,
    getCachedOrderDetail,
    getMemoryConversationMessages,
    getMemoryConversations,
    getMemoryMyProfileId,
    markConversationReadLocally,
    normalizeConversationsResponse,
    normalizeMessagesResponse,
    setCachedConversationMessages,
    setCachedOrderDetail,
    setMemoryMyProfileId,
    type ChatMessageDto,
    type ConversationSummaryDto,
} from "@/lib/messages";
import ApiService from "@/services/apiClient";
import { useConversationStore } from '@/store/conversationStore';
import { Feather, Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    ActivityIndicator,
    Keyboard,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    useColorScheme,
    View,
} from "react-native";
import {
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

const IMAGE_FILE_PATTERN = /\.(png|jpe?g|gif|webp|bmp|heic|heif|svg)(\?.*)?$/i;

const formatMessageTime = (value?: string | number | Date) => {
  if (!value) return "Now";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Now";
  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

const formatDateLabel = (value?: string) => {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US");
};

const formatDateForApi = (date: Date) => date.toISOString().slice(0, 10);

const formatCurrency = (value?: string | number, showZero: boolean = false) => {
  if (value === undefined || value === null || value === "") {
    return showZero ? "\u20a60" : "N/A";
  }
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "N/A";
  if (!numeric && !showZero) return "N/A";
  return `\u20a6${numeric.toLocaleString()}`;
};

const resolveImageUri = (value?: string) => {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("file://") ||
    trimmed.startsWith("content://") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed;
  }
  const normalizedPath = trimmed.replace(/^\/+/, "");
  return `${ENV.BASE_URL}/${normalizedPath}`;
};

const isImageContent = (text?: string) => {
  const trimmed = String(text || "").trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  return (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("file://") ||
    trimmed.startsWith("content://") ||
    trimmed.startsWith("data:image/") ||
    IMAGE_FILE_PATTERN.test(trimmed)
  );
};

const getMessageOrderId = (
  message?: Partial<ChatMessageDto & { raw?: any }>,
) => {
  const raw = message?.raw || {};
  const idList = [
    raw?.messageIdentifier,
    message?.messageIdentifier,
    raw?.orderId,
    raw?.order?.id,
    raw?.orderRequest?.order?.id,
    raw?.orderRequest?.id,
    raw?.content,
    message?.text,
  ];

  const value = idList.find((item) => {
    if (item === undefined || item === null) return false;
    const trimmed = String(item).trim();
    if (!/^\d+$/.test(trimmed)) return false;
    const numeric = Number(trimmed);
    return Number.isFinite(numeric) && numeric > 0;
  });

  return value ? String(value).trim() : "";
};

const getMessageKey = (
  message: ChatMessageDto & { imageUrl?: string },
  index: number,
) => {
  return [
    message.id,
    message.messageIdentifier,
    message.conversationId,
    message.chatType,
    message.raw?.createdDate ||
      message.raw?.createdAt ||
      message.raw?.timestamp,
    index,
  ]
    .filter(Boolean)
    .join("-");
};

const isReviewStatus = (status?: string) => {
  const normalized = String(status || "").toUpperCase();
  return (
    normalized === "REVIEW" ||
    normalized === "IN_REVIEW" ||
    normalized === "AWAITING_CONFIRMATION"
  );
};

const isRejectedStatus = (status?: string) =>
  String(status || "").toUpperCase() === "REJECTED";

const isAcceptedStatus = (status?: string) => {
  const normalized = String(status || "").toUpperCase();
  return (
    normalized === "ACTIVE" ||
    normalized === "CONFIRMED" ||
    normalized === "COMPLETED"
  );
};

const normalizeOrderDetail = (raw: any) => {
  if (!raw) return null;
  const body = raw?.responseBody || raw?.data || raw || {};
  const req =
    body?.orderRequest ||
    (body?.customDesignRequest || body?.printRequest ? body : {});
  const printReq = req?.printRequest || {};
  const customReq = req?.customDesignRequest || {};

  const deliveryAmount = Number(
    body.deliveryAmount ??
      body.deliveryFee ??
      req?.deliveryAmount ??
      req?.deliveryFee ??
      0,
  );
  const printingAmountRaw = Number(body.printingAmount ?? body.printingFee ?? body.printAmount ?? 0);
  const pickupAmount = Number(body.pickupAmount ?? body.itemPickupAmount ?? 0);

  const hasPrintReq = Boolean(
    printReq?.id ||
      printReq?.mockName ||
      printReq?.mockId ||
      printReq?.sourceOfItem ||
      printReq?.size ||
      printReq?.colour ||
      printingAmountRaw > 0 ||
      req?.providerProfile?.profileType === "PRINTER",
  );
  const hasCustomReq = Boolean(
    customReq?.id ||
      customReq?.theme ||
      customReq?.purpose ||
      (Array.isArray(customReq?.mockTypes) && customReq.mockTypes.length > 0) ||
      req?.providerProfile?.profileType === "DESIGNER",
  );
  
  const isPrintOrder =
    String(req?.orderType || body.orderType || "").toUpperCase() === "PRINT" ||
    (!req?.orderType && !body.orderType && hasPrintReq);
  const resolvedAmounts = resolveOrderAmounts(
    { ...body, printingAmount: printingAmountRaw, deliveryAmount, pickupAmount },
    isPrintOrder,
  );
  const printingAmount = resolvedAmounts.printing;

  const coverImageUrl =
    printReq?.mockItemUrl ||
    printReq?.designCoverImage?.url ||
    printReq?.designCoverImage?.previewUrl ||
    printReq?.designFrontImageUrl ||
    customReq?.image?.url ||
    customReq?.imageUrlFront ||
    "";
    
  return {
    id: body.id,
    title: body.title || req?.title || "",
    description: body.description || "",
    printingAmount,
    designAmount: body.designAmount || 0,
    pickupAmount,
    deliveryAmount,
    totalAmount: body.totalAmount || 0,
    orderStatus: body.orderStatus || "REVIEW",
    deliveryDate: body.deliveryDate || "",
    itemProvidedByCustomer: body.itemProvidedByCustomer || false,
    ref: body.ref || "",
    orderRequestId: req?.id || body?.orderRequestId,
    orderType: String(req?.orderType || body.orderType || (hasPrintReq ? "PRINT" : hasCustomReq ? "DESIGN" : "")).toUpperCase(),
    budgetAmount: req?.budgetAmount || 0,
    dateOfDelivery: req?.dateOfDelivery || "",
    
    // Custom Design Specific
    purpose: customReq?.purpose || "",
    theme: customReq?.theme || "",
    mockTypes: Array.isArray(customReq?.mockTypes) ? customReq.mockTypes : [],
    
    // Print Request Specific
    mockName: printReq?.mockName || "",
    quantity: printReq?.quantity || 0,
    colour: printReq?.colour || "",
    size: printReq?.size || "",
    sourceOfItem: printReq?.sourceOfItem || "",
    deliveryAddress:
      printReq?.deliveryAddress?.address ||
      printReq?.deliveryAddress?.name ||
      (typeof printReq?.deliveryAddress === "string" ? printReq.deliveryAddress : ""),
    mockItemUrl: resolveImageUri(printReq?.mockItemUrl || ""),
    designFrontImageUrl: resolveImageUri(
      printReq?.designFrontImageUrl ||
        printReq?.designCoverImage?.url ||
        printReq?.designCoverImage?.previewUrl ||
        "",
    ),

    coverImageUrl: resolveImageUri(coverImageUrl),
    customerProfile: req?.customerProfile || null,
    providerProfile: req?.providerProfile || null,
    conversationId: req?.conversationId || null,
    hasOffer: Boolean(
      body.id &&
      (body.title ||
        body.totalAmount ||
        body.designAmount ||
        body.printingAmount),
    ),
  };
};

const ChatSkeleton = () => (
  <View className="w-full flex-1 pt-4">
    {[1, 2, 3, 4, 5, 6].map((i) => (
      <View
        key={i}
        className={`w-full my-2 flex-row ${i % 2 === 0 ? "justify-end" : "justify-start"}`}
      >
        {i % 2 !== 0 && (
          <View className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 mr-2 self-end mb-1" />
        )}
        <View
          className={`h-12 rounded-2xl ${
            i % 2 === 0
              ? "bg-indigo-100 dark:bg-indigo-900/40 w-48 rounded-br-sm"
              : "bg-slate-200 dark:bg-slate-700 w-32 rounded-bl-sm"
          }`}
        />
      </View>
    ))}
  </View>
);

export default function ChatScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  const themeIconColor = isDark ? "#f1f5f9" : "#0f172a";
  const themeSecondaryIconColor = isDark ? "#94a3b8" : "#64748b";
  const scrollViewRef = useRef<ScrollView>(null);
  const { uploadFile, uploading } = useFileUpload();
  const { show: showAlert, element: alertElement } = useAppAlert();

  const {
    conversationId,
    participantId,
    participantName,
    participantRole,
    orderId,
  } = useLocalSearchParams<{
    conversationId?: string;
    participantId?: string;
    participantName?: string;
    participantRole?: string;
    orderId?: string;
    isDesigner?: string;
  }>();

  const [conversation, setConversation] = useState<ConversationSummaryDto>({
    id: String(conversationId || "new-conversation"),
    source: "backend",
    name: participantName || "Conversation",
    role: participantRole === "Printers" ? "Printers" : "Designer",
    avatarColor: "#A9D8FF",
    avatarEmoji: "\u2728",
    avatarInitials:
      String(participantName || "C")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || "")
        .join("") || "C",
    lastMessage: "",
    unreadCount: 0,
    updatedAtLabel: "Now",
    participantId: participantId ? Number(participantId) : undefined,
    participants: [],
  });

  const initialCachedMessages = useMemo(
    () => getMemoryConversationMessages(conversationId),
    [conversationId],
  );

  const [isLoading, setIsLoading] = useState(
    !initialCachedMessages || initialCachedMessages.length === 0,
  );
  const [isInitialLoad, setIsInitialLoad] = useState(true); 
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const offerScrollRef = useRef<ScrollView>(null);
  const offerFieldY = useRef<Record<string, number>>({});
  const fieldProps = (key: string) => ({
    onLayout: (e: any) => {
      offerFieldY.current[key] = e.nativeEvent.layout.y;
    },
    onFocus: () => {
      setTimeout(() => {
        offerScrollRef.current?.scrollTo({
          y: Math.max((offerFieldY.current[key] ?? 0) - 24, 0),
          animated: true,
        });
      }, 250);
    },
  });
  
  const [messages, setMessages] = useState<(ChatMessageDto & { imageUrl?: string })[]>(
    initialCachedMessages || [],
  );
  const [draft, setDraft] = useState("");
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [showActions, setShowActions] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showReportReasons, setShowReportReasons] = useState(false);
  const [showReportSuccess, setShowReportSuccess] = useState(false);

  const [orderRequestDetail, setOrderRequestDetail] = useState<any>(() =>
    orderId ? getCachedOrderDetail(`REQ_${orderId}`) || getCachedOrderDetail(`ORD_${orderId}`) : null,
  );
  const [orderDetailsByMessageId, setOrderDetailsByMessageId] = useState<Record<string, any>>(() => {
    const map: Record<string, any> = {};
    (initialCachedMessages || []).forEach((m) => {
      if (m.chatType === "ORDER") {
        const oid = getMessageOrderId(m);
        const cached = oid ? getCachedOrderDetail(`ORD_${oid}`) : null;
        if (cached) map[m.id] = cached;
      }
    });
    return map;
  });
  const [orderRequestDetailsByMessageId, setOrderRequestDetailsByMessageId] = useState<Record<string, any>>(() => {
    const map: Record<string, any> = {};
    (initialCachedMessages || []).forEach((m) => {
      if (m.chatType === "ORDER_REQUEST") {
        const oid = getMessageOrderId(m);
        const cached = oid ? getCachedOrderDetail(`REQ_${oid}`) : null;
        if (cached) map[m.id] = cached;
      }
    });
    return map;
  });
  const [hydratingOrders, setHydratingOrders] = useState(false);

  const [showProductDetails, setShowProductDetails] = useState(false);
  const [showCreateOrder, setShowCreateOrder] = useState(false);
  const [showOrderDetails, setShowOrderDetails] = useState(false);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<any>(null);
  const [selectedOrderRequest, setSelectedOrderRequest] = useState<any>(null);
  const [showOrderSuccess, setShowOrderSuccess] = useState(false);

  const [showPaystackWebView, setShowPaystackWebView] = useState(false);
  const [paystackUrl, setPaystackUrl] = useState("");
  const [paystackOrderId, setPaystackOrderId] = useState<string | number | null>(null);
  const [initializingPayment, setInitializingPayment] = useState(false);
  const [showPaymentMethodModal, setShowPaymentMethodModal] = useState(false);
  const [sponsoredPaymentLink, setSponsoredPaymentLink] = useState<string | null>(null);
  const [generatingSponsored, setGeneratingSponsored] = useState(false);
  const [copiedSponsoredLink, setCopiedSponsoredLink] = useState(false);

  const [orderTitle, setOrderTitle] = useState("");
  const [orderDescription, setOrderDescription] = useState("");
  const [orderAmount, setOrderAmount] = useState("");
  const [orderDeliveryAmount, setOrderDeliveryAmount] = useState("");
  const [orderPickupAmount, setOrderPickupAmount] = useState("");
  const [itemProvidedByCustomer, setItemProvidedByCustomer] = useState(false);
  const [orderDeliveryDate, setOrderDeliveryDate] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [failedOrderImages, setFailedOrderImages] = useState<Record<string, boolean>>({});

  const normalizeChatMessages = useCallback(
    (
      messagesRes: any,
      myId?: number,
      selectedConversation?: ConversationSummaryDto,
    ) => {
      return normalizeMessagesResponse(messagesRes, myId).map((item) => {
        const senderId = item.sender?.id || item.sender?.userId;
        const receiverId = item.receiver?.id || item.receiver?.userId;
        const otherProfileId =
          selectedConversation?.participantId || participantId;
        const resolvedAuthor =
          Number(senderId) === Number(otherProfileId)
            ? "other"
            : Number(receiverId) === Number(otherProfileId)
              ? "me"
              : item.author;
        const imageUrl = isImageContent(item.text)
          ? resolveImageUri(item.text)
          : undefined;

        return {
          ...item,
          author: resolvedAuthor,
          imageUrl,
        } as ChatMessageDto & { imageUrl?: string };
      });
    },
    [participantId],
  );

  const lastReadMessage = useRef<string | null>(null);
  const markUnreadAsRead = useCallback(
    async (items: (ChatMessageDto & { imageUrl?: string })[], myProfileId?: number) => {
      if (!conversationId || !items.length) {
        return items;
      }
      const latest = items[items.length - 1];
      const messageId = getBackendMessageId(latest?.raw) || latest?.id;
      const latestTimestamp =
        latest?.raw?.createdAt ||
        latest?.raw?.timestamp ||
        latest?.readDateTime;
      markConversationReadLocally(conversationId, messageId, latestTimestamp);

      if (messageId) {
        const key = `${conversationId}:${messageId}`;
        if (lastReadMessage.current !== key) {
          lastReadMessage.current = key;
          void (async () => {
            try {
              await ApiService.markMessageAsRead(String(messageId)).catch(() => {});
              const unreadIncomingIds = items
                .filter((m) => m.author === "other" && m.status !== "seen")
                .map((m) => getBackendMessageId(m.raw) || m.id)
                .filter((id): id is string => Boolean(id && String(id) !== String(messageId)));
              if (unreadIncomingIds.length > 0) {
                const pending = unreadIncomingIds.slice(-40);
                for (let i = 0; i < pending.length; i += 10) {
                  await Promise.allSettled(
                    pending.slice(i, i + 10).map((id) => ApiService.markMessageAsRead(String(id))),
                  );
                }
              }
              const response = await ApiService.getConversations(0, 80);
              useConversationStore.getState().setResponse(response);
              normalizeConversationsResponse(response, myProfileId);
            } catch {
              // Non-blocking background read sync
            }
          })();
        }
      }
      return items.map((m) => ({ ...m, status: "seen" as const }));
    },
    [conversationId],
  );

  const currentProfileType = useAuthStore((state) => toProfileType(state.role));

  const isDesigner = currentProfileType === "DESIGNER";
  const isPrinter = currentProfileType === "PRINTER";
  const isCustomer = currentProfileType === "CUSTOMER";
  const isProvider = isDesigner || isPrinter;
  const isPrintDetail = (detail: any) => {
    if (!detail) return isPrinter;
    if (
      detail?.providerProfile?.profileType === "PRINTER" ||
      Number(detail?.printingAmount || 0) > 0 ||
      Boolean(detail?.mockName || detail?.sourceOfItem)
    ) {
      return true;
    }
    if (detail?.orderType) return String(detail.orderType).toUpperCase().includes("PRINT");
    return isPrinter;
  };

  const displayMessages = useMemo(() => {
    const seenOrderCards = new Set<string>();
    return messages.filter((message) => {
      if (message.chatType !== "ORDER" && message.chatType !== "ORDER_REQUEST")
        return true;
      const orderKey =
        getMessageOrderId(message) || message.messageIdentifier || message.id;
      const dedupeKey = `${message.chatType}-${orderKey}`;
      if (seenOrderCards.has(dedupeKey)) return false;
      seenOrderCards.add(dedupeKey);
      return true;
    });
  }, [messages]);

  // Load Initial Details (Cache-first + Background Revalidation)
  useEffect(() => {
    let cancelled = false;

    const hydrateOrdersForMessages = async (
      msgList: (ChatMessageDto & { imageUrl?: string })[],
    ) => {
      const orderMessages = msgList.filter(
        (m) => m.chatType === "ORDER" || m.chatType === "ORDER_REQUEST",
      );
      if (!orderMessages.length) return;
      setHydratingOrders(true);
      try {
        const results = await Promise.allSettled(
          orderMessages.map(async (m) => {
            const oid = getMessageOrderId(m);
            if (!oid || !Number.isFinite(Number(oid))) return null;
            const cachePrefix = m.chatType === "ORDER_REQUEST" ? "REQ_" : "ORD_";
            const cached = getCachedOrderDetail(`${cachePrefix}${oid}`);
            if (cached) {
              if (m.chatType === "ORDER") {
                setOrderDetailsByMessageId((prev) => ({ ...prev, [m.id]: cached }));
              } else {
                setOrderRequestDetailsByMessageId((prev) => ({ ...prev, [m.id]: cached }));
              }
            }
            const res =
              m.chatType === "ORDER_REQUEST"
                ? await ApiService.getOrderRequestById(oid).catch(() => ApiService.getOrderById(oid))
                : await ApiService.getOrderById(oid).catch(() => ApiService.getOrderRequestById(oid));
            const detail = normalizeOrderDetail(res);
            if (detail) {
              setCachedOrderDetail(`${cachePrefix}${oid}`, detail);
            }
            return {
              messageId: m.id,
              data: detail,
              type: m.chatType,
            };
          }),
        );

        if (cancelled) return;
        const nextOrders: Record<string, any> = {};
        const nextRequests: Record<string, any> = {};

        results.forEach((r) => {
          if (r.status === "fulfilled" && r.value?.data) {
            if (r.value.type === "ORDER") {
              nextOrders[r.value.messageId] = r.value.data;
            } else if (r.value.type === "ORDER_REQUEST") {
              nextRequests[r.value.messageId] = r.value.data;
            }
          }
        });

        if (Object.keys(nextOrders).length > 0) {
          setOrderDetailsByMessageId((prev) => ({ ...prev, ...nextOrders }));
        }
        if (Object.keys(nextRequests).length > 0) {
          setOrderRequestDetailsByMessageId((prev) => ({ ...prev, ...nextRequests }));
        }
      } finally {
        if (!cancelled) setHydratingOrders(false);
      }
    };

    const load = async () => {
      const activeRole = useAuthStore.getState().role;
      try {
        // 1. Show cached conversation metadata & messages immediately if available
        const cachedConvos = getMemoryConversations(activeRole);
        const cachedSelected = cachedConvos?.find(
          (item) =>
            (conversationId && item.id === String(conversationId)) ||
            (participantId && Number(item.participantId) === Number(participantId)),
        );
        if (cachedSelected) {
          setConversation((c) => ({ ...c, ...cachedSelected }));
        }

        if (conversationId) {
          const storedMsgs = await getCachedConversationMessages(conversationId);
          if (!cancelled && storedMsgs && storedMsgs.length > 0) {
            setMessages(storedMsgs);
            setIsLoading(false);
          }
        }

        // 2. Resolve myId from memory/storage while fetching messages in parallel
        let myId = getMemoryMyProfileId(activeRole);
        const messagesPromise = conversationId
          ? ApiService.getConversationMessages(String(conversationId), 0, 100)
          : participantId
            ? ApiService.getConversationMessagesByProfile(String(participantId), 0, 100)
            : Promise.resolve([]);

        const [cachedUser, messagesRes] = await Promise.all([
          myId ? Promise.resolve(null) : ApiService.getCurrentUser().catch(() => null),
          messagesPromise,
        ]);

        if (cancelled) return;

        if (!myId && cachedUser) {
          const meObj = cachedUser?.responseBody || cachedUser;
          myId = getAccountProfile(meObj, activeRole)?.id;
          if (myId) setMemoryMyProfileId(myId, activeRole);
        }
        if (!myId) {
          const profileResponse = await ApiService.getMyProfile().catch(() => null);
          const me = profileResponse?.responseBody || profileResponse;
          myId = getAccountProfile(me, activeRole)?.id;
          if (myId) setMemoryMyProfileId(myId, activeRole);
        }

        if (cancelled) return;

        // 3. Render fresh messages immediately and update cache
        const normalized = normalizeChatMessages(messagesRes, myId, cachedSelected || conversation);
        const readMessages = await markUnreadAsRead(normalized, myId);
        if (!cancelled) {
          setMessages(readMessages);
          setIsLoading(false);
          const resolvedConvId = conversationId || readMessages[0]?.conversationId;
          if (resolvedConvId) {
            setCachedConversationMessages(resolvedConvId, readMessages);
          }
        }

        // 4. Hydrate order/request cards & conversation header in the background (non-blocking)
        void hydrateOrdersForMessages(readMessages);

        if (orderId) {
          void ApiService.getOrderRequestById(String(orderId))
            .catch(() => ApiService.getOrderById(String(orderId)))
            .then((req) => {
              if (cancelled) return;
              const detail = normalizeOrderDetail(req);
              if (detail) {
                setOrderRequestDetail(detail);
                setCachedOrderDetail(`REQ_${orderId}`, detail);
              }
            })
            .catch(() => {});
        }

        if (!cachedSelected && (conversationId || participantId)) {
          void (conversationId
            ? ApiService.getConversationById(conversationId)
            : ApiService.getConversationByProfileId(String(participantId))
          )
            .then((convRes) => {
              if (cancelled || !convRes) return;
              const normalizedConv = normalizeConversationsResponse([convRes], myId)[0];
              if (normalizedConv) {
                setConversation((c) => ({ ...c, ...normalizedConv }));
              }
            })
            .catch(() => {});
        }
      } catch (err) {
        console.error("Failed to load chat", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [conversationId, markUnreadAsRead, normalizeChatMessages, participantId, orderId]);

  // Background polling for new messages
  useEffect(() => {
    if ((!conversationId && !participantId) || isLoading) return;

    let cancelled = false;
    const refreshMessages = async () => {
      try {
        const activeRole = useAuthStore.getState().role;
        const myId = getMemoryMyProfileId(activeRole);
        const messagesRes = conversationId
          ? await ApiService.getConversationMessages(String(conversationId), 0, 100)
          : await ApiService.getConversationMessagesByProfile(String(participantId), 0, 100);
        if (cancelled) return;
        const normalized = normalizeChatMessages(messagesRes, myId, conversation);
        
        const missingOrders = normalized.filter((m) => {
          if (m.chatType !== "ORDER" && m.chatType !== "ORDER_REQUEST") return false;
          if (m.chatType === "ORDER" && orderDetailsByMessageId[m.id]) return false;
          if (m.chatType === "ORDER_REQUEST" && orderRequestDetailsByMessageId[m.id]) return false;
          const oid = getMessageOrderId(m);
          return Number.isFinite(Number(oid)) && Number(oid) > 0;
        });

        if (missingOrders.length > 0) {
            const results = await Promise.allSettled(
                missingOrders.map(async (m) => {
                  const oid = getMessageOrderId(m);
                  const cachePrefix = m.chatType === "ORDER_REQUEST" ? "REQ_" : "ORD_";
                  const res =
                    m.chatType === "ORDER_REQUEST"
                      ? await ApiService.getOrderRequestById(oid).catch(() => ApiService.getOrderById(oid))
                      : await ApiService.getOrderById(oid).catch(() => ApiService.getOrderRequestById(oid));
                  const detail = normalizeOrderDetail(res);
                  if (detail) setCachedOrderDetail(`${cachePrefix}${oid}`, detail);
                  return { messageId: m.id, data: detail, type: m.chatType };
                })
            );
            
            setOrderDetailsByMessageId((prev) => {
                const next = { ...prev };
                results.forEach(r => { if (r.status === "fulfilled" && r.value?.type === "ORDER") next[r.value.messageId] = r.value.data; });
                return next;
            });
            setOrderRequestDetailsByMessageId((prev) => {
                const next = { ...prev };
                results.forEach(r => { if (r.status === "fulfilled" && r.value?.type === "ORDER_REQUEST") next[r.value.messageId] = r.value.data; });
                return next;
            });
        }
        const readMessages = await markUnreadAsRead(normalized, myId);
        if (!cancelled) {
          setMessages(readMessages);
          if (conversationId) setCachedConversationMessages(conversationId, readMessages);
        }
      } catch {
        // Silently fail on background refresh
      }
    };

    const timer = setInterval(refreshMessages, 5000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [conversation, conversationId, isLoading, markUnreadAsRead, normalizeChatMessages, orderDetailsByMessageId, orderRequestDetailsByMessageId, participantId]);

  const handleScroll = (event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const distanceToBottom = contentSize.height - (layoutMeasurement.height + contentOffset.y);
    // Show arrow if user scrolled more than 150 pixels away from the bottom
    setShowScrollToBottom(distanceToBottom > 150);
  };

  const activeConversationId = useMemo(() => {
    if (conversationId && String(conversationId).trim()) return String(conversationId);
    if (conversation.id && conversation.id !== "new-conversation") return String(conversation.id);
    const msgConvId = messages.find((m) => m.conversationId)?.conversationId;
    return msgConvId ? String(msgConvId) : "";
  }, [conversationId, conversation.id, messages]);

  const targetProfileId = useMemo(() => {
    const candidate =
      conversation.participantId ||
      (participantId ? Number(participantId) : undefined) ||
      orderRequestDetail?.providerProfile?.id ||
      orderRequestDetail?.customerProfile?.id;
    return candidate && Number.isFinite(Number(candidate)) ? Number(candidate) : undefined;
  }, [conversation.participantId, participantId, orderRequestDetail]);

  const handleViewProfile = useCallback(() => {
    if (!targetProfileId) {
      showAlert({
        type: "warning",
        title: "Profile unavailable",
        message: "This user's profile could not be loaded yet.",
      });
      return;
    }
    setShowActions(false);
    router.push({
      pathname: "/my-shop",
      params: { profileId: String(targetProfileId) },
    });
  }, [targetProfileId, router, showAlert]);

  const openActionSheet = () => setShowActions(true);
  const closeAllModals = () => {
    setShowActions(false);
    setShowDeleteModal(false);
    setShowReportReasons(false);
  };

  const handleDeleteConversation = async () => {
    const targetId = activeConversationId;
    closeAllModals();
    if (!targetId) {
      showAlert({
        type: "error",
        title: "Unable to delete",
        message: "Conversation ID is not available yet.",
      });
      return;
    }
    try {
      await ApiService.deleteConversation(targetId);
      router.back();
    } catch (err: any) {
      showAlert({
        type: "error",
        title: "Delete failed",
        message:
          err?.response?.data?.responseMessage ||
          err?.message ||
          "Could not delete this conversation. Please try again.",
      });
    }
  };

  const handleReportConversation = async (reason: string) => {
    const targetId = activeConversationId || String(targetProfileId || "unknown");
    closeAllModals();
    try {
      await ApiService.reportConversation(targetId, reason, conversation.name);
      setShowReportSuccess(true);
    } catch (err: any) {
      showAlert({
        type: "error",
        title: "Report failed",
        message:
          err?.response?.data?.responseMessage ||
          err?.message ||
          "Could not submit your report. Please try again.",
      });
    }
  };

  const reportReasons = [
    { id: "not-trustworthy", label: "Not trustworthy" },
    { id: "not-skilled", label: "Not skilled" },
    { id: "hate-speech", label: "Hate speech or symbols" },
    { id: "scam", label: "Scam and fraud" },
    { id: "bullying", label: "Bullying harassment" },
  ];

  type ChatType = "ORDER" | "ORDER_REQUEST" | "DIRECT" | "FILE";
  const resolvePayloadChatType = (isFile = false): ChatType =>
    isFile ? "FILE" : "DIRECT";

  const buildPayload = (content: string, caption: string, isFile = false) => {
    const recipientProfileId = Number(
      conversation.participantId ||
        participantId ||
        orderRequestDetail?.providerProfile?.id ||
        orderRequestDetail?.customerProfile?.id ||
        0,
    );
    if (!recipientProfileId) {
      throw new Error("This conversation has no valid recipient profile.");
    }

    return {
      toProfileId: recipientProfileId,
      content,
      caption,
      chatType: resolvePayloadChatType(isFile),
    };
  };

  const dispatchMessage = async (payload: ReturnType<typeof buildPayload>) => {
    const activeOrderId = Object.values(orderDetailsByMessageId)[0]?.id;
    if (activeOrderId) {
      try {
        await ApiService.sendOrderMessage(String(activeOrderId), {
          ...payload,
          chatType: payload.chatType === "FILE" ? "FILE" : "ORDER",
        });
        return;
      } catch {
        // Fall through to standard direct message send if order message route rejects
      }
    }
    await ApiService.sendMessage(payload);
  };

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed) return;

    const newMessage: ChatMessageDto & { imageUrl?: string } = {
      id: `local-${Date.now()}`,
      type: "text",
      author: "me",
      text: trimmed,
      createdAtLabel: formatMessageTime(new Date()),
      status: "sent",
    };

    setMessages((c) => {
      const next = [...c, newMessage];
      if (conversationId) setCachedConversationMessages(conversationId, next);
      return next;
    });
    setDraft("");

    try {
      await dispatchMessage(buildPayload(trimmed, trimmed, false));
    } catch (err: any) {
      showAlert({
        type: "error",
        title: "Message not sent",
        message: err?.response?.data?.responseMessage || err?.message || "Please check your connection and try again.",
      });
    }
  };

  const handlePickAndUploadImage = async () => {
    try {
      Keyboard.dismiss();
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const uploaded = await uploadFile(result.assets[0].uri);
      if (!uploaded?.path) {
        throw new Error("The image could not be uploaded. Please try again.");
      }
      const newMessage: ChatMessageDto & { imageUrl?: string } = {
        id: `img-${Date.now()}`,
        type: "text",
        author: "me",
        text: uploaded.path,
        imageUrl: resolveImageUri(uploaded.path),
        createdAtLabel: formatMessageTime(new Date()),
        status: "sent",
      };
      setMessages((c) => {
        const next = [...c, newMessage];
        if (conversationId) setCachedConversationMessages(conversationId, next);
        return next;
      });
      await dispatchMessage(buildPayload(uploaded.path, uploaded.path, true));
    } catch (err: any) {
      showAlert({
        type: "error",
        title: "Attachment not sent",
        message: err?.response?.data?.responseMessage || err?.message || "Please try again.",
      });
    }
  };

  const openCreateOrderModal = (orderReq: any) => {
    setSelectedOrderRequest(orderReq);
    const sourceFromCustomer = String(orderReq?.sourceOfItem || "")
      .toLowerCase()
      .includes("customer");
    setItemProvidedByCustomer(sourceFromCustomer);
    setShowCreateOrder(true);
  };

  const handleCreateOrder = async () => {
    const isPrintReq = isPrintDetail(selectedOrderRequest) || isPrinter;
    if (!orderTitle.trim() || !orderAmount.trim() || !orderDeliveryDate.trim()) {
      showAlert({ type: "warning", title: "Missing fields", message: "Please fill in title, amount, and delivery date." });
      return;
    }
    if (!selectedOrderRequest?.id) return;
    setCreatingOrder(true);
    try {
      const deliveryFeeNumeric = isPrintReq ? Number(orderDeliveryAmount || 0) : 0;
      const pickupFeeNumeric =
        isPrintReq && itemProvidedByCustomer ? Number(orderPickupAmount || 0) : 0;
      const res = await ApiService.createOrder({
        orderRequestId: Number(selectedOrderRequest.id),
        title: orderTitle.trim(),
        description: orderDescription.trim(),
        amount: Number(orderAmount),
        deliveryDate: orderDeliveryDate.trim(),
        deliveryAmount: Number.isFinite(deliveryFeeNumeric) ? deliveryFeeNumeric : 0,
        itemPickupAmount: Number.isFinite(pickupFeeNumeric) ? pickupFeeNumeric : 0,
        itemProvidedByCustomer: isPrintReq ? itemProvidedByCustomer : false,
      });
      const created = normalizeOrderDetail(res);
      setOrderRequestDetail({ ...(created || orderRequestDetail), hasOffer: true });
      
      // Update local state to reflect that this request now has an offer
      setOrderRequestDetailsByMessageId((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((key) => { 
          if (String(next[key]?.id) === String(selectedOrderRequest.id)) {
            next[key] = { ...next[key], hasOffer: true };
          }
        });
        return next;
      });

      setOrderTitle("");
      setOrderDescription("");
      setOrderAmount("");
      setOrderDeliveryAmount("");
      setOrderPickupAmount("");
      setItemProvidedByCustomer(false);
      setOrderDeliveryDate("");
      setShowCreateOrder(false);
      setShowOrderSuccess(true);
      setTimeout(() => setShowOrderSuccess(false), 3000);
    } catch (err: any) {
      showAlert({ type: "error", title: "Order creation failed", message: err?.response?.data?.responseMessage || err?.message || "Please try again." });
    } finally {
      setCreatingOrder(false);
    }
  };

  const refreshOrderDetail = async (id: string | number) => {
    const res = await ApiService.getOrderById(id);
    const detail = normalizeOrderDetail(res);
    if (detail) {
      setOrderRequestDetail(detail);
      setOrderDetailsByMessageId((current) => {
        const next = { ...current };
        Object.keys(next).forEach((key) => { if (String(next[key]?.id) === String(id)) next[key] = detail; });
        return next;
      });
      setSelectedOrderDetail(detail);
    }
    return detail;
  };

  const handleRejectOffer = async (detail: any) => {
    if (!detail?.id) return;
    setUpdatingOrderId(String(detail.id));
    try {
      await ApiService.declineOrder(detail.id);
      await refreshOrderDetail(detail.id);
      showAlert({ type: "success", title: "Offer rejected", message: "The offer has been rejected." });
    } catch (err: any) {
      showAlert({ type: "error", title: "Could not reject offer", message: err?.response?.data?.responseMessage || err?.message || "Please try again." });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleCancelOrder = async (detail: any) => {
    if (!detail?.id) return;
    setUpdatingOrderId(String(detail.id));
    try {
      await ApiService.declineOrder(detail.id);
      await refreshOrderDetail(detail.id);
      showAlert({ type: "success", title: "Order cancelled", message: "The order has been cancelled." });
    } catch (err: any) {
      showAlert({ type: "error", title: "Could not cancel order", message: err?.response?.data?.responseMessage || err?.message || "Please try again." });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleDeliveryDateChange = (_event: any, selectedDate?: Date) => {
    if (Platform.OS !== "ios") setShowDatePicker(false);
    if (!selectedDate) return;
    setOrderDeliveryDate(formatDateForApi(selectedDate));
  };

  const handlePayForOrder = async (detail: any) => {
    if (!detail?.id) return;
    setInitializingPayment(true);
    try {
      const res = await ApiService.payForOrder(detail.id, {
        callback: paymentCallbackUrl(detail.id),
        orderId: Number(detail.id),
      });
      const body = res?.responseBody || res || {};
      const authorizationUrl = body?.authorizationUrl || body?.authorization_url || body?.data?.authorization_url || body?.data?.authorizationUrl || body?.paymentUrl || body?.url || "";
      if (!authorizationUrl) throw new Error("Payment could not be initialized. No authorization URL received.");
      setPaystackOrderId(detail.id);
      setPaystackUrl(authorizationUrl);
      setShowOrderDetails(false);
      setShowPaystackWebView(true);
    } catch (err: any) {
      showAlert({ type: "error", title: "Payment initialization failed", message: err?.response?.data?.responseMessage || err?.message || "Please try again." });
    } finally {
      setInitializingPayment(false);
    }
  };

  const handlePaystackNavigationChange = async (navState: { url: string }) => {
    const { url } = navState;
    const isCallback = url.includes("/payment/callback") || url.includes("trxref=") || url.includes("reference=");
    if (!isCallback) return;
    setShowPaystackWebView(false);
    try {
      if (paystackOrderId) {
        await refreshOrderDetail(paystackOrderId);
        showAlert({ type: "success", title: "Payment successful", message: "Your order has been paid for successfully." });
      }
    } catch (error) {
      showAlert({ type: "success", title: "Payment received", message: "Your payment was processed. Your order will be updated shortly." });
    } finally {
      setPaystackOrderId(null);
      setPaystackUrl("");
    }
  };

  const resolveOtherAvatar = (message: ChatMessageDto & { imageUrl?: string }) => {
    const senderProfile = message.author === "other" ? message.sender : message.receiver;
    const imageUrl = senderProfile?.profileImage?.thumbnailUrl || senderProfile?.profileImage?.url || conversation.avatarImageUrl || undefined;
    const initials = senderProfile?.name
      ? senderProfile.name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("")
      : conversation.avatarInitials;
    return { imageUrl, initials };
  };

  // This renders an ORDER_REQUEST card inside the chat thread
  const renderOrderCard = (orderDetail: any) => {
    if (!orderDetail) return null;
    const isPrintOrder = isPrintDetail(orderDetail);
    const rawImageUrl = isPrintOrder
      ? orderDetail.designFrontImageUrl ||
        orderDetail.coverImageUrl ||
        orderDetail.mockItemUrl ||
        ""
      : orderDetail.coverImageUrl ||
        orderDetail.companyLogoUrl ||
        orderDetail.companyLogo ||
        orderDetail.businessLogoUrl ||
        orderDetail.logoUrl ||
        "";
    const cardKey = String(orderDetail.id || orderDetail.orderRequestId || orderDetail.title || "card");
    const imageUrl = !failedOrderImages[cardKey] ? rawImageUrl : "";
    const labelText = isPrintOrder ? "Print order request" : "Custom order request";
    const fallbackTitle = isPrintOrder ? (orderDetail.mockName || "Print Order") : "Custom Order";

    return (
      <View className="my-3 self-start">
        <Text className="mb-2 text-[13px] text-slate-500 dark:text-slate-400">{labelText}</Text>
        <View style={{ width: 128 }}>
          {imageUrl ? (
            <TouchableOpacity onPress={() => setSelectedImage(imageUrl)} activeOpacity={0.85}>
              <Image
                source={{ uri: imageUrl }}
                style={{ width: 112, height: 124, borderRadius: 8, backgroundColor: isDark ? "#1e293b" : "#f1f5f9" }}
                contentFit="contain"
                onError={() => setFailedOrderImages((prev) => ({ ...prev, [cardKey]: true }))}
              />
            </TouchableOpacity>
          ) : (
            <View className="items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700" style={{ width: 112, height: 124 }}>
              <Image
                source={isDark ? require('@/assets/logo02.png') : require('@/assets/logo01.png')}
                style={{ width: 76, height: 76 }}
                contentFit="contain"
              />
            </View>
          )}
          <Text className="mt-2 text-[11px] text-slate-700 dark:text-slate-200" numberOfLines={1}>
            {orderDetail.title || orderDetail.purpose || fallbackTitle}
          </Text>
          <TouchableOpacity
            className="mt-1 items-center rounded bg-[#4A3298] py-2"
            style={{ width: 112 }}
            onPress={() => {
              setSelectedOrderRequest(orderDetail);
              setShowProductDetails(true);
            }}
          >
            <Text className="text-[11px] font-semibold text-white">View Details</Text>
          </TouchableOpacity>

          {/* Quick Action for Providers to Create Offer Directly from Request Card */}
          {isProvider && !orderDetail.hasOffer && (
            <TouchableOpacity
              className="mt-2 items-center rounded border border-[#4A3298] bg-transparent py-2"
              style={{ width: 112 }}
              onPress={() => openCreateOrderModal(orderDetail)}
            >
              <Text className="text-[11px] font-semibold text-[#4A3298]">Create Offer</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  // This renders an established ORDER card inside the chat thread
  const renderOrderRequestCard = (orderRequestDetailParams: any) => {
    if (!orderRequestDetailParams) return null;
    const detail = orderRequestDetailParams;
    const hasOffer = detail.hasOffer || Boolean(detail.id && detail.title);
    const canRespondToOffer = isCustomer && hasOffer && isReviewStatus(detail.orderStatus);
    const isUpdatingThisOrder = updatingOrderId === String(detail.id);
    const isPrintOrder = isPrintDetail(detail);
    const fallbackTitle = isPrintOrder ? (detail.mockName || "Print Order") : "Custom Order";

    return (
      <View className="mx-4 my-3">
        {hasOffer ? (
          <View className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 mt-1">
            <Text className="text-center text-[13px] text-slate-500 dark:text-slate-400 mb-3">
              {isProvider ? "You have an offer sent to this customer" : "Order details"}
            </Text>
            <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 text-center">
              {detail.title || fallbackTitle}
            </Text>
            {detail.description && (
               <Text className="text-[13px] text-slate-500 dark:text-slate-400 text-center mt-1" numberOfLines={2}>
                 {detail.description}
               </Text>
            )}
            <Text className="text-[13px] text-slate-700 dark:text-slate-200 text-center mt-2 font-medium">
              Total Amount: {formatCurrency(detail.totalAmount || detail.designAmount || detail.printingAmount)}
            </Text>
            {(isPrintOrder || Number(detail.deliveryAmount || 0) > 0) && (
              <Text className="text-[12px] text-slate-500 dark:text-slate-400 text-center mt-1">
                Delivery Fee: {formatCurrency(detail.deliveryAmount, true)}
              </Text>
            )}
            <Text className="text-[12px] text-slate-500 dark:text-slate-400 text-center mt-1">
              Timeline: Due on {formatDateLabel(detail.deliveryDate || detail.dateOfDelivery)}
            </Text>
            <Text className="text-[12px] text-slate-500 dark:text-slate-400 text-center mt-0.5">
              Status: {detail.orderStatus || "ACTIVE"}
            </Text>

            <TouchableOpacity
              className="mt-3 border border-[#4A3298] rounded-lg py-2 items-center"
              onPress={() => {
                setSelectedOrderDetail(detail);
                setShowOrderDetails(true);
              }}
            >
              <Text className="text-[#4A3298] text-[14px] font-semibold">View Details</Text>
            </TouchableOpacity>

            {isProvider && isReviewStatus(detail.orderStatus) && (
              <TouchableOpacity
                className={`mt-3 rounded-lg py-2 items-center border ${isUpdatingThisOrder ? "bg-slate-100 border-slate-200" : "bg-red-50 border-red-500 dark:bg-red-500/10 dark:border-red-500/30"}`}
                disabled={isUpdatingThisOrder}
                onPress={() => handleCancelOrder(detail)}
              >
                {isUpdatingThisOrder ? (
                  <ActivityIndicator size="small" color="#ef4444" />
                ) : (
                  <Text className="text-red-500 text-[14px] font-semibold">Cancel Order</Text>
                )}
              </TouchableOpacity>
            )}

            {canRespondToOffer ? (
              <View className="flex-row gap-3 mt-3">
                <TouchableOpacity
                  className="flex-1 border border-slate-300 dark:border-slate-600 rounded-lg py-2.5 items-center"
                  disabled={isUpdatingThisOrder}
                  onPress={() => handleRejectOffer(detail)}
                >
                  <Text className="text-slate-700 dark:text-slate-200 text-[14px] font-semibold">Reject Offer</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  className={`flex-1 items-center rounded-full py-3 ${updatingOrderId === String(detail.id) ? "bg-slate-400" : "bg-[#4A3298]"}`}
                  disabled={updatingOrderId === String(detail.id)}
                  onPress={() => handlePayForOrder(detail)}
                >
                  {updatingOrderId === String(detail.id) ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text className="text-[14px] font-semibold text-white">Pay for Order</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : isAcceptedStatus(detail.orderStatus) ? (
              <Text className="text-[12px] text-green-600 dark:text-green-400 text-center mt-3 font-semibold">Offer accepted</Text>
            ) : isRejectedStatus(detail.orderStatus) ? (
              <Text className="text-[12px] text-red-500 text-center mt-3 font-semibold">Offer rejected</Text>
            ) : null}
          </View>
        ) : (
          <View className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 mt-1">
            <Text className="text-center text-[13px] text-slate-500 dark:text-slate-400 mb-3">
              {isProvider ? "You received an order request" : (isPrintOrder ? "Waiting for offer from printer" : "Waiting for offer from designer")}
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderOrderPlaceholderCard = (chatType: "ORDER" | "ORDER_REQUEST") => {
    const isOrder = chatType === "ORDER";
    return (
      <View className="mx-2 my-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4">
        <View className="flex-row items-center justify-center gap-2">
          {hydratingOrders ? <ActivityIndicator size="small" color="#4A3298" /> : <Ionicons name="receipt-outline" size={16} color="#4A3298" />}
          <Text className="text-[13px] font-medium text-slate-600 dark:text-slate-300">
            {hydratingOrders
              ? (isOrder ? "Loading order details..." : "Loading order request...")
              : (isOrder ? "Order update" : "Order request")}
          </Text>
        </View>
      </View>
    );
  };

  const renderMessage = (message: ChatMessageDto & { imageUrl?: string }) => {
    const orderDetail = orderDetailsByMessageId[message.id];
    const orderRequest = orderRequestDetailsByMessageId[message.id];

    if (message.chatType === "ORDER") {
      return orderDetail ? renderOrderRequestCard(orderDetail) : renderOrderPlaceholderCard("ORDER");
    }
    if (message.chatType === "ORDER_REQUEST") {
      return orderRequest ? renderOrderCard(orderRequest) : renderOrderPlaceholderCard("ORDER_REQUEST");
    }

    const isMe = message.author === "me";
    const displayUrl = message.imageUrl || (isImageContent(message.text) ? resolveImageUri(message.text) : "");
    const isImage = Boolean(displayUrl);
    const finalImageUrl = displayUrl.replace("https://berrystamp-backend-dev-4cn29.ondigitalocean.app", "https://berry-stamp-prod.s3.amazonaws.com");
    const otherAvatar = resolveOtherAvatar(message);
    const isSeen = message.raw?.read === true;

    return (
      <View key={message.id} className={`w-full my-1 flex-row ${isMe ? "justify-end" : "justify-start"}`}>
        {!isMe && (
          <View className="mr-2 self-end mb-1">
            <AvatarBadge color={conversation.avatarColor} imageUrl={otherAvatar.imageUrl} label={otherAvatar.initials} size={32} />
          </View>
        )}
        <View className={`max-w-[78%] rounded-2xl px-4 py-3 ${isMe ? "bg-[#4A3298] rounded-br-sm" : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-bl-sm"}`}>
          {isImage ? (
            <TouchableOpacity onPress={() => setSelectedImage(finalImageUrl)} activeOpacity={0.8}>
              <Image source={{ uri: finalImageUrl }} style={{ width: 200, height: 200, borderRadius: 8 }} contentFit="cover" />
            </TouchableOpacity>
          ) : (
            <Text className={`text-[15px] leading-6 ${isMe ? "text-white" : "text-slate-800 dark:text-slate-100"}`}>{message.text}</Text>
          )}
          <Text className={`mt-2 text-[11px] ${isMe ? "text-indigo-200 text-right" : "text-slate-400 dark:text-slate-500"}`}>
            {isMe ? `${isSeen ? "Seen \u2022 " : ""}${message.createdAtLabel}` : `${message.createdAtLabel}${isSeen ? " \u2022 Seen" : ""}`}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: isDark ? "#020617" : "#f8fafc" }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}>
          {/* Header */}
          <View className="flex-row items-center justify-between px-4 pb-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" style={{ paddingTop: 4 }}>
            <TouchableOpacity onPress={() => router.back()} className="w-10 h-10 items-center justify-center">
              <Ionicons name="arrow-back" size={24} color={themeIconColor} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleViewProfile}
              disabled={!targetProfileId}
              activeOpacity={0.75}
              className="flex-1 flex-row items-center gap-3 ml-2"
            >
              <AvatarBadge color={conversation.avatarColor} imageUrl={conversation.avatarThumbnailUrl || conversation.avatarPreviewUrl || conversation.avatarImageUrl} label={conversation.avatarInitials} size={40} />
              <View className="flex-1">
                <Text className="text-[17px] font-bold text-slate-900 dark:text-slate-100" numberOfLines={1}>{conversation.name}</Text>
                <Text className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {targetProfileId ? "Tap to view profile" : conversation.updatedAtLabel}
                </Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => openActionSheet()} className="w-10 h-10 items-center justify-center">
              <Ionicons name="ellipsis-vertical" size={20} color={themeSecondaryIconColor} />
            </TouchableOpacity>
          </View>

          {/* Messages Container */}
          <View style={{ flex: 1, position: 'relative' }}>
            <ScrollView
              ref={scrollViewRef}
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 20, flexGrow: 1 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              onScroll={handleScroll}
              scrollEventThrottle={16}
              onContentSizeChange={() => {
                  if (!isLoading) {
                      // Attempt immediate un-animated scroll on size change
                      scrollViewRef.current?.scrollToEnd({ animated: !isInitialLoad });
                      
                      // Secondary timeout to catch layouts shifting from images rendering 
                      if (isInitialLoad) {
                         setTimeout(() => {
                            scrollViewRef.current?.scrollToEnd({ animated: false });
                            setIsInitialLoad(false);
                         }, 150);
                      }
                  }
              }}
            >
              {isLoading ? (
                <ChatSkeleton />
              ) : (
                <>
                  {orderRequestDetail &&
                    !displayMessages.some(
                      (m) =>
                        String(orderRequestDetailsByMessageId[m.id]?.id || orderDetailsByMessageId[m.id]?.id || "") ===
                        String(orderRequestDetail.id),
                    ) &&
                    (orderRequestDetail.hasOffer
                      ? renderOrderRequestCard(orderRequestDetail)
                      : renderOrderCard(orderRequestDetail))}
                  {displayMessages.map((message, index) => (
                    <React.Fragment key={getMessageKey(message, index)}>
                      {renderMessage(message)}
                    </React.Fragment>
                  ))}
                </>
              )}
            </ScrollView>

            {/* Float to bottom arrow overlay */}
            {showScrollToBottom && !isLoading && (
              <TouchableOpacity
                onPress={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
                style={{
                  position: 'absolute',
                  right: 16,
                  bottom: 16, // Hovering right above the message composer
                  elevation: 5,
                  shadowColor: "#000",
                  shadowOpacity: 0.15,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 3 }
                }}
                className="w-10 h-10 bg-white dark:bg-slate-800 rounded-full items-center justify-center border border-slate-200 dark:border-slate-700"
              >
                <Ionicons name="chevron-down" size={24} color={themeIconColor} />
              </TouchableOpacity>
            )}
          </View>

          {/* Composer */}
          <View className="flex-row items-end px-4 pt-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 gap-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
            <View className="flex-1 flex-row items-end bg-slate-100 dark:bg-slate-800 rounded-3xl px-1 py-1 min-h-[50px] max-h-[120px]">
              <TextInput value={draft} onChangeText={setDraft} placeholder="Write message" placeholderTextColor="#94a3b8" multiline className="flex-1 px-3 pt-3 pb-3 text-[15px] text-slate-900 dark:text-slate-100 max-h-[100px]" textAlignVertical="top" />
              <TouchableOpacity onPress={handlePickAndUploadImage} disabled={uploading} className="w-9 h-[42px] items-center justify-center mr-1">
                {uploading ? <ActivityIndicator size="small" color="#64748b" /> : <Feather name="paperclip" size={20} color={themeSecondaryIconColor} />}
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={handleSend} disabled={!draft.trim()} className={`w-[50px] h-[50px] rounded-full items-center justify-center ${draft.trim() ? "bg-[#4A3298]" : "bg-slate-300 dark:bg-slate-700"}`}>
              <Ionicons name="paper-plane-outline" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Lightbox */}
      <Modal visible={!!selectedImage} transparent animationType="fade" onRequestClose={() => setSelectedImage(null)}>
        <View className="flex-1 bg-black/95 justify-center items-center">
          <TouchableOpacity className="absolute right-4 z-10 w-12 h-12 items-center justify-center bg-white/10 rounded-full" style={{ top: Math.max(insets.top, 20) }} onPress={() => setSelectedImage(null)}>
            <Ionicons name="close" size={28} color="#FFFFFF" />
          </TouchableOpacity>
          {selectedImage && <Image source={{ uri: selectedImage ?? undefined }} style={{ width: "100%", height: "80%" }} contentFit="contain" />}
        </View>
      </Modal>

      {/* Conversation actions */}
      <Modal transparent visible={showActions} animationType="slide" onRequestClose={closeAllModals}>
        <Pressable className="flex-1 justify-end bg-black/40" onPress={closeAllModals}>
          <Pressable className="rounded-t-[32px] bg-white px-6 pb-8 pt-5 dark:bg-[#1E1E1E]" onPress={(event) => event.stopPropagation()}>
            <View className="mb-5 h-1.5 w-14 self-center rounded-full bg-[#E5DFEF] dark:bg-[#3B3B3B]" />
            {targetProfileId ? (
              <>
                <TouchableOpacity className="flex-row items-center py-3" onPress={handleViewProfile}>
                  <Ionicons name="person-circle-outline" size={22} color="#4A3298" />
                  <Text className="ml-4 text-base font-semibold text-[#2F2A36] dark:text-white">View profile</Text>
                </TouchableOpacity>
                <View className="my-2 h-px bg-[#F1EDF6] dark:bg-[#2F2F2F]" />
              </>
            ) : null}
            <TouchableOpacity className="flex-row items-center py-3" onPress={() => { setShowActions(false); setShowDeleteModal(true); }}>
              <Ionicons name="trash-outline" size={22} color="#FF6B63" />
              <Text className="ml-4 text-base font-semibold text-[#2F2A36] dark:text-white">Delete</Text>
            </TouchableOpacity>
            <View className="my-2 h-px bg-[#F1EDF6] dark:bg-[#2F2F2F]" />
            <TouchableOpacity className="flex-row items-center py-3" onPress={() => { setShowActions(false); setShowReportReasons(true); }}>
              <Ionicons name="alert-circle-outline" size={22} color="#FF6B63" />
              <Text className="ml-4 text-base font-semibold text-[#2F2A36] dark:text-white">Report</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal transparent visible={showDeleteModal} animationType="fade" onRequestClose={closeAllModals}>
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-[340px] rounded-[28px] bg-white p-6 dark:bg-[#1E1E1E]">
            <TouchableOpacity className="self-end" onPress={closeAllModals}>
              <Ionicons name="close" size={20} color={isDark ? "#FFFFFF" : "#2B2833"} />
            </TouchableOpacity>
            <Text className="mt-2 text-center text-sm leading-6 text-[#4D4759] dark:text-gray-300">Are you sure you want to delete this chat? Your conversation with this user will not be seen again.</Text>
            <View className="mt-5 flex-row border-t border-[#EFEAF6] pt-4 dark:border-[#2F2F2F]">
              <TouchableOpacity className="flex-1 items-center" onPress={closeAllModals}>
                <Text className="text-base font-medium text-[#8F879F] dark:text-gray-400">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity className="flex-1 items-center" onPress={handleDeleteConversation}>
                <Text className="text-base font-semibold text-[#FF6B63]">Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={showReportReasons} animationType="slide" onRequestClose={closeAllModals}>
        <Pressable className="flex-1 justify-end bg-black/40" onPress={closeAllModals}>
          <Pressable className="rounded-t-[32px] bg-white px-6 pb-8 pt-6 dark:bg-[#1E1E1E]" onPress={(event) => event.stopPropagation()}>
            <Text className="mb-4 text-center text-lg font-bold text-[#2F2A36] dark:text-white">Report</Text>
            {reportReasons.map((reason) => (
              <TouchableOpacity key={reason.id} className="border-b border-[#F2EEF8] py-4 dark:border-[#2F2F2F]" onPress={() => handleReportConversation(reason.label)}>
                <Text className="text-sm text-[#4D4759] dark:text-gray-300">{reason.label}</Text>
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal transparent visible={showReportSuccess} animationType="fade" onRequestClose={() => setShowReportSuccess(false)}>
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-[360px] items-center rounded-[28px] bg-white p-6 dark:bg-[#1E1E1E]">
            <Text className="text-base font-bold text-[#2F2A36] dark:text-white">Report</Text>
            <View className="my-5 h-24 w-24 items-center justify-center rounded-full bg-[#EAF0FF] dark:bg-[#25314E]">
              <Ionicons name="checkmark" size={54} color="#3452B3" />
            </View>
            <Text className="text-xl font-bold text-[#2B2833] dark:text-white">Thanks for reporting</Text>
            <Text className="mt-3 text-center text-sm leading-6 text-[#6E677C] dark:text-gray-400">We will review your report and take action if there is a violation of community guidelines.</Text>
            <TouchableOpacity className="mt-5 w-full items-center rounded-2xl bg-[#FF726B] py-4" onPress={() => setShowReportSuccess(false)}>
              <Text className="text-base font-bold text-white">Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Product Details modal (Viewing Request Info) */}
      <BottomSheetModal visible={showProductDetails} onClose={() => setShowProductDetails(false)}>
            <View className="flex-row justify-between items-center mb-5">
              <View className="w-6" />
              <Text className="text-[17px] font-semibold text-slate-900 dark:text-slate-100">Product details and specifications</Text>
              <TouchableOpacity onPress={() => setShowProductDetails(false)}>
                <Ionicons name="close" size={24} color={themeIconColor} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
              <View className="flex-row justify-center gap-4 mb-5">
                {[
                  {
                    key: "design",
                    label: isPrintDetail(selectedOrderRequest) ? "Item design" : "Item preview",
                    uri: isPrintDetail(selectedOrderRequest)
                      ? selectedOrderRequest?.designFrontImageUrl || selectedOrderRequest?.coverImageUrl
                      : selectedOrderRequest?.coverImageUrl,
                  },
                  ...(isPrintDetail(selectedOrderRequest) && selectedOrderRequest?.mockItemUrl
                    ? [{ key: "mockup", label: "Mockup", uri: selectedOrderRequest.mockItemUrl }]
                    : []),
                ].map((item) => (
                  <View key={item.key} className="items-center">
                    {item.uri && !failedOrderImages[`modal-${item.key}-${selectedOrderRequest?.id}`] ? (
                      <TouchableOpacity activeOpacity={0.85} onPress={() => setSelectedImage(item.uri)}>
                        <Image
                          source={{ uri: item.uri }}
                          style={{ width: 130, height: 130, borderRadius: 8, backgroundColor: isDark ? "#1e293b" : "#f1f5f9" }}
                          contentFit="contain"
                          onError={() =>
                            setFailedOrderImages((prev) => ({ ...prev, [`modal-${item.key}-${selectedOrderRequest?.id}`]: true }))
                          }
                        />
                      </TouchableOpacity>
                    ) : (
                      <View className="items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700" style={{ width: 130, height: 130 }}>
                        <Image
                          source={isDark ? require('@/assets/logo02.png') : require('@/assets/logo01.png')}
                          style={{ width: 84, height: 84 }}
                          contentFit="contain"
                        />
                      </View>
                    )}
                    <Text className="text-[13px] text-slate-500 dark:text-slate-400 mt-2">{item.label}</Text>
                  </View>
                ))}
              </View>

              {isPrintDetail(selectedOrderRequest) ? (
                <>
                  {selectedOrderRequest?.mockName && (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Product</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{selectedOrderRequest.mockName}</Text>
                    </View>
                  )}
                  {selectedOrderRequest?.colour && (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Color</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{selectedOrderRequest.colour}</Text>
                    </View>
                  )}
                  {selectedOrderRequest?.size && (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Size</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{selectedOrderRequest.size}</Text>
                    </View>
                  )}
                  {selectedOrderRequest?.quantity > 0 && (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Quantity</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{selectedOrderRequest.quantity}</Text>
                    </View>
                  )}
                  {selectedOrderRequest?.sourceOfItem && (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Source of item</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{selectedOrderRequest.sourceOfItem}</Text>
                    </View>
                  )}
                  {selectedOrderRequest?.budgetAmount > 0 && (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Budget Estimate</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{formatCurrency(selectedOrderRequest.budgetAmount)}</Text>
                    </View>
                  )}
                  {selectedOrderRequest?.dateOfDelivery ? (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Preferred date of delivery</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{formatDateLabel(selectedOrderRequest.dateOfDelivery)}</Text>
                    </View>
                  ) : null}
                  {selectedOrderRequest?.deliveryAddress ? (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Delivery Address</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{selectedOrderRequest.deliveryAddress}</Text>
                    </View>
                  ) : null}
                </>
              ) : (
                <>
                  {selectedOrderRequest?.purpose && (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Purpose</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{selectedOrderRequest.purpose}</Text>
                    </View>
                  )}
                  {selectedOrderRequest?.theme && (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Theme</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{selectedOrderRequest.theme}</Text>
                    </View>
                  )}
                  {selectedOrderRequest?.mockTypes?.length ? (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Mock up</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{selectedOrderRequest.mockTypes.join(", ")}</Text>
                    </View>
                  ) : null}
                  {selectedOrderRequest?.budgetAmount > 0 && (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Budget Estimate</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{formatCurrency(selectedOrderRequest.budgetAmount)}</Text>
                    </View>
                  )}
                  {selectedOrderRequest?.dateOfDelivery ? (
                    <View className="mb-4">
                      <Text className="text-[13px] text-slate-400 dark:text-slate-500 mb-1">Preferred date of delivery</Text>
                      <Text className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{formatDateLabel(selectedOrderRequest.dateOfDelivery)}</Text>
                    </View>
                  ) : null}
                </>
              )}
            </ScrollView>

            {/* View Details also retains the Create Offer for Providers */}
            {isProvider && isReviewStatus(selectedOrderRequest?.orderStatus) && !selectedOrderRequest?.hasOffer && (
              <TouchableOpacity
                className="bg-[#4A3298] rounded-full py-4 items-center mt-4"
                onPress={() => {
                  setShowProductDetails(false);
                  openCreateOrderModal(selectedOrderRequest);
                }}
              >
                <Text className="text-white text-[16px] font-bold">Create Offer</Text>
              </TouchableOpacity>
            )}
      </BottomSheetModal>

      {/* Create Order modal */}
      <BottomSheetModal visible={showCreateOrder} onClose={() => setShowCreateOrder(false)} maxHeight="92%">
              <View className="flex-row items-center mb-1">
                <TouchableOpacity onPress={() => setShowCreateOrder(false)} className="mr-3">
                  <Ionicons name="arrow-back" size={22} color={themeIconColor} />
                </TouchableOpacity>
                <Text className="text-[18px] font-bold text-slate-900 dark:text-slate-100">Create New Order</Text>
              </View>
              <Text className="text-[13px] text-slate-500 dark:text-slate-400 mb-4">Enter details agreed with clients for their acceptance and order generation</Text>

              <ScrollView
                ref={offerScrollRef}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: keyboardHeight > 0 ? 240 : 24 }}
              >
                <Text className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 mb-1">Order title</Text>
                <TextInput {...fieldProps("title")} value={orderTitle} onChangeText={setOrderTitle} placeholder="Write title" placeholderTextColor="#94a3b8" className="border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-[15px] text-slate-900 dark:text-slate-100 mb-4 bg-white dark:bg-slate-800" />
                <Text className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 mb-1">Brief description of order agreed specifications</Text>
                <TextInput {...fieldProps("desc")} value={orderDescription} onChangeText={setOrderDescription} placeholder="Write description" placeholderTextColor="#94a3b8" multiline numberOfLines={3} className="border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-[15px] text-slate-900 dark:text-slate-100 mb-4 bg-white dark:bg-slate-800" textAlignVertical="top" style={{ minHeight: 80 }} />
                <Text className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 mb-1">Agreed amount ({"\u20a6"})</Text>
                <TextInput {...fieldProps("amount")} value={orderAmount} onChangeText={setOrderAmount} placeholder="Enter amount" placeholderTextColor="#94a3b8" keyboardType="numeric" className="border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-[15px] text-slate-900 dark:text-slate-100 mb-4 bg-white dark:bg-slate-800" />

                {(isPrintDetail(selectedOrderRequest) || isPrinter) && (
                  <>
                    <Text className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 mb-1">Delivery fee ({"\u20a6"})</Text>
                    <TextInput
                      {...fieldProps("delivery")} value={orderDeliveryAmount}
                      onChangeText={setOrderDeliveryAmount}
                      placeholder="Enter delivery fee"
                      placeholderTextColor="#94a3b8"
                      keyboardType="numeric"
                      className="border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-[15px] text-slate-900 dark:text-slate-100 mb-4 bg-white dark:bg-slate-800"
                    />
                    <Text className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 mb-2">Select agreed Item source</Text>
                    <View className="flex-row gap-3 mb-4">
                      <TouchableOpacity
                        className={`flex-1 rounded-xl border py-3 items-center ${
                          !itemProvidedByCustomer
                            ? "border-[#4A3298] bg-[#4A3298]/10"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        }`}
                        onPress={() => setItemProvidedByCustomer(false)}
                      >
                        <Text className={`text-[13px] font-semibold ${!itemProvidedByCustomer ? "text-[#4A3298]" : "text-slate-600 dark:text-slate-300"}`}>
                          From Printer
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        className={`flex-1 rounded-xl border py-3 items-center ${
                          itemProvidedByCustomer
                            ? "border-[#4A3298] bg-[#4A3298]/10"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        }`}
                        onPress={() => setItemProvidedByCustomer(true)}
                      >
                        <Text className={`text-[13px] font-semibold ${itemProvidedByCustomer ? "text-[#4A3298]" : "text-slate-600 dark:text-slate-300"}`}>
                          From Customer
                        </Text>
                      </TouchableOpacity>
                    </View>
                    {itemProvidedByCustomer && (
                      <>
                        <Text className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 mb-1">Pickup fee ({"\u20a6"})</Text>
                        <TextInput
                          {...fieldProps("pickup")} value={orderPickupAmount}
                          onChangeText={setOrderPickupAmount}
                          placeholder="Enter pickup fee"
                          placeholderTextColor="#94a3b8"
                          keyboardType="numeric"
                          className="border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-[15px] text-slate-900 dark:text-slate-100 mb-4 bg-white dark:bg-slate-800"
                        />
                      </>
                    )}
                  </>
                )}

                <Text className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 mb-1">Agreed date of delivery</Text>
                <TouchableOpacity className="flex-row items-center border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 mb-3 bg-white dark:bg-slate-800" onPress={() => setShowDatePicker(true)}>
                  <Text className={`flex-1 text-[15px] ${orderDeliveryDate ? "text-slate-900 dark:text-slate-100" : "text-slate-400"}`}>{orderDeliveryDate ? formatDateLabel(orderDeliveryDate) : "Select date"}</Text>
                  <Ionicons name="calendar-outline" size={20} color={themeSecondaryIconColor} />
                </TouchableOpacity>
                {showDatePicker && <DateTimePicker value={orderDeliveryDate ? new Date(orderDeliveryDate) : new Date()} mode="date" display={Platform.OS === "ios" ? "inline" : "default"} minimumDate={new Date()} onChange={handleDeliveryDateChange} />}
              </ScrollView>
              <TouchableOpacity className={`rounded-full py-4 items-center mt-2 ${creatingOrder ? "bg-slate-400" : "bg-[#4A3298]"}`} onPress={handleCreateOrder} disabled={creatingOrder}>
                {creatingOrder ? <ActivityIndicator size="small" color="#fff" /> : <Text className="text-white text-[16px] font-bold">Create Order</Text>}
              </TouchableOpacity>
      </BottomSheetModal>

      {/* Order Details modal (Viewing Created Order) */}
      <BottomSheetModal visible={showOrderDetails} onClose={() => setShowOrderDetails(false)}>
            <View className="flex-row justify-between items-center mb-2">
              <View className="w-6" />
              <Text className="text-[17px] font-semibold text-slate-900 dark:text-slate-100">Order details</Text>
              <TouchableOpacity onPress={() => setShowOrderDetails(false)}>
                <Ionicons name="close" size={24} color={themeIconColor} />
              </TouchableOpacity>
            </View>
            <Text className="text-[13px] text-slate-500 dark:text-slate-400 mb-5">Review information to ensure details is exactly as agreed before processing</Text>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
              {selectedOrderDetail && (
                <>
                  <View className="mb-4">
                    <Text className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mb-1">Order title</Text>
                    <Text className="text-[14px] text-slate-600 dark:text-slate-300">{selectedOrderDetail.title || selectedOrderDetail.purpose || (isPrintDetail(selectedOrderDetail) ? "Print Order" : "Custom Order")}</Text>
                  </View>
                  <View className="mb-4">
                    <Text className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mb-1">Brief description of order agreed specifications</Text>
                    <Text className="text-[14px] text-slate-600 dark:text-slate-300 leading-6">{selectedOrderDetail.description}</Text>
                  </View>
                  <View className="mb-4">
                    <Text className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mb-1">Design amount</Text>
                    <Text className="text-[14px] text-slate-600 dark:text-slate-300">
                      {formatCurrency(
                        selectedOrderDetail.designAmount ||
                          (!isPrintDetail(selectedOrderDetail) ? selectedOrderDetail.totalAmount : 0),
                        true,
                      )}
                    </Text>
                  </View>
                  {(isPrintDetail(selectedOrderDetail) ||
                    Number(selectedOrderDetail.deliveryAmount || 0) > 0 ||
                    Number(selectedOrderDetail.printingAmount || 0) > 0) && (
                    <>
                      {(isPrintDetail(selectedOrderDetail) || Number(selectedOrderDetail.printingAmount || 0) > 0) && (
                        <View className="mb-4">
                          <Text className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mb-1">Printing amount</Text>
                          <Text className="text-[14px] text-slate-600 dark:text-slate-300">{formatCurrency(selectedOrderDetail.printingAmount, true)}</Text>
                        </View>
                      )}
                      <View className="mb-4">
                        <Text className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mb-1">Delivery fee</Text>
                        <Text className="text-[14px] text-slate-600 dark:text-slate-300">{formatCurrency(selectedOrderDetail.deliveryAmount, true)}</Text>
                      </View>
                      {(selectedOrderDetail.itemProvidedByCustomer || Number(selectedOrderDetail.pickupAmount || 0) > 0) && (
                        <View className="mb-4">
                          <Text className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mb-1">Pickup amount</Text>
                          <Text className="text-[14px] text-slate-600 dark:text-slate-300">{formatCurrency(selectedOrderDetail.pickupAmount, true)}</Text>
                        </View>
                      )}
                      <View className="mb-4">
                        <Text className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mb-1">Total amount</Text>
                        <Text className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                          {formatCurrency(
                            selectedOrderDetail.totalAmount ||
                              Number(selectedOrderDetail.designAmount || 0) +
                                Number(selectedOrderDetail.printingAmount || 0) +
                                Number(selectedOrderDetail.deliveryAmount || 0) +
                                Number(selectedOrderDetail.pickupAmount || 0),
                            true,
                          )}
                        </Text>
                      </View>
                    </>
                  )}
                  <View className="mb-4">
                    <Text className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mb-1">Agreed date of delivery</Text>
                    <Text className="text-[14px] text-slate-600 dark:text-slate-300">{selectedOrderDetail.deliveryDate || "N/A"}</Text>
                  </View>
                  {isPrintDetail(selectedOrderDetail) && !isDesigner && (
                    <View className="mb-4">
                      <Text className="text-[13px] font-bold text-slate-900 dark:text-slate-100 mb-1">Need pickup logistics</Text>
                      <Text className="text-[14px] text-slate-600 dark:text-slate-300">{selectedOrderDetail.itemProvidedByCustomer ? "Yes" : "No"}</Text>
                    </View>
                  )}
                </>
              )}
            </ScrollView>

            <View className="mt-4">
              <TouchableOpacity
                className="items-center rounded-full bg-[#3E2F8A] py-3"
                onPress={() => setShowOrderDetails(false)}
              >
                <Text className="text-[14px] font-semibold text-white">Okay</Text>
              </TouchableOpacity>
            </View>

            {selectedOrderDetail && isProvider && isReviewStatus(selectedOrderDetail.orderStatus) && (
              <View className="mt-4 flex-row gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <TouchableOpacity className={`flex-1 items-center rounded-full border py-3 ${updatingOrderId === String(selectedOrderDetail.id) ? "bg-slate-100 border-slate-200" : "border-red-500 bg-red-50 dark:bg-red-500/10"}`} disabled={updatingOrderId === String(selectedOrderDetail.id)} onPress={() => handleCancelOrder(selectedOrderDetail)}>
                  {updatingOrderId === String(selectedOrderDetail.id) ? <ActivityIndicator size="small" color="#ef4444" /> : <Text className="text-[14px] font-semibold text-red-500">Cancel Order</Text>}
                </TouchableOpacity>
              </View>
            )}

            {selectedOrderDetail && isCustomer && isReviewStatus(selectedOrderDetail.orderStatus) && (
              <View className="mt-4 flex-row gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <TouchableOpacity className="flex-1 items-center rounded-full border border-[#3E2F8A] py-3" disabled={updatingOrderId === String(selectedOrderDetail.id)} onPress={() => handleRejectOffer(selectedOrderDetail)}>
                  <Text className="text-[14px] font-semibold text-[#3E2F8A] dark:text-[#A993FF]">Reject Order</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  className={`flex-1 items-center rounded-full py-3 ${updatingOrderId === String(selectedOrderDetail.id) ? "bg-slate-400" : "bg-[#3E2F8A]"}`}
                  disabled={updatingOrderId === String(selectedOrderDetail.id)}
                  onPress={() => {
                    setShowOrderDetails(false);
                    setShowPaymentMethodModal(true);
                  }}
                >
                  {updatingOrderId === String(selectedOrderDetail.id) ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text className="text-[14px] font-semibold text-white">Pay for Order</Text>}
                </TouchableOpacity>
              </View>
            )}
      </BottomSheetModal>

      {/* Payment Method Modal (Pay by yourself vs Sponsored payment) */}
      <BottomSheetModal visible={showPaymentMethodModal} onClose={() => setShowPaymentMethodModal(false)}>
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-[18px] font-bold text-slate-900 dark:text-slate-100">
            Payment method
          </Text>
          <TouchableOpacity onPress={() => setShowPaymentMethodModal(false)}>
            <Ionicons name="close" size={22} color={themeIconColor} />
          </TouchableOpacity>
        </View>
        <Text className="mb-5 text-[13px] text-slate-500 dark:text-slate-400">
          Choose how you would like to complete payment for this order.
        </Text>

        <TouchableOpacity
          disabled={generatingSponsored || !selectedOrderDetail}
          onPress={() => {
            setShowPaymentMethodModal(false);
            if (selectedOrderDetail) {
              void handlePayForOrder(selectedOrderDetail);
            }
          }}
          className="mb-3 flex-row items-center rounded-2xl border border-[#3E2F8A]/30 bg-[#F7F5FC] p-4 dark:border-[#5E4CBA] dark:bg-slate-800"
        >
          <View className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-[#3E2F8A]">
            <Ionicons name="card-outline" size={20} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-[15px] font-bold text-slate-900 dark:text-white">
              Pay by yourself
            </Text>
            <Text className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
              Pay directly with card, bank transfer, or USSD
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#3E2F8A" />
        </TouchableOpacity>

        <TouchableOpacity
          disabled={generatingSponsored || !selectedOrderDetail}
          onPress={async () => {
            if (!selectedOrderDetail?.id) return;
            try {
              setGeneratingSponsored(true);
              const res = await ApiService.initiateSponsoredPayment(Number(selectedOrderDetail.id));
              const ref =
                res?.responseBody?.sponsoredPaymentRef ||
                res?.sponsoredPaymentRef ||
                res?.responseBody?.reference ||
                res?.reference;
              if (!ref) {
                throw new Error("Could not generate sponsored payment link.");
              }
              setShowPaymentMethodModal(false);
              setCopiedSponsoredLink(false);
              setSponsoredPaymentLink(`https://berrystamp.com/sponsored-payment/${ref}`);
            } catch (err: any) {
              showAlert({
                type: "error",
                title: "Sponsored Payment Failed",
                message:
                  err?.response?.data?.responseMessage ||
                  err?.message ||
                  "Unable to create sponsored payment link.",
              });
            } finally {
              setGeneratingSponsored(false);
            }
          }}
          className="flex-row items-center rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
        >
          <View className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-[#EDE9FE] dark:bg-[#2F2552]">
            {generatingSponsored ? (
              <ActivityIndicator size="small" color="#3E2F8A" />
            ) : (
              <Ionicons name="share-social-outline" size={20} color="#3E2F8A" />
            )}
          </View>
          <View className="flex-1">
            <Text className="text-[15px] font-bold text-slate-900 dark:text-white">
              Sponsored payment
            </Text>
            <Text className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
              Generate a shareable link so someone else can pay for you
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#64748B" />
        </TouchableOpacity>
      </BottomSheetModal>

      {/* Sponsored Payment Link Generated Modal */}
      <Modal
        transparent
        statusBarTranslucent
        visible={Boolean(sponsoredPaymentLink)}
        animationType="fade"
        onRequestClose={() => setSponsoredPaymentLink(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/55 px-6">
          <View className="w-full rounded-3xl bg-white p-6 dark:bg-slate-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="text-[18px] font-bold text-slate-900 dark:text-white">
                Payment link generated
              </Text>
              <TouchableOpacity onPress={() => setSponsoredPaymentLink(null)}>
                <Ionicons name="close" size={22} color={themeIconColor} />
              </TouchableOpacity>
            </View>

            <View className="mb-4 flex-row items-center rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/40">
              <Ionicons name="time-outline" size={16} color="#D97706" />
              <Text className="ml-2 flex-1 text-[12px] font-medium text-amber-800 dark:text-amber-200">
                This sponsored payment link expires in 1 hour.
              </Text>
            </View>

            <View className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
              <Text selectable className="text-[12px] font-medium text-[#3E2F8A] dark:text-[#C5B8FF]">
                {sponsoredPaymentLink}
              </Text>
            </View>

            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={async () => {
                  if (!sponsoredPaymentLink) return;
                  try {
                    const Clip = require("expo-clipboard");
                    if (Clip?.setStringAsync) {
                      await Clip.setStringAsync(sponsoredPaymentLink);
                    }
                  } catch {
                    // Fallback to Share if clipboard module unavailable
                  }
                  setCopiedSponsoredLink(true);
                }}
                className="flex-1 flex-row items-center justify-center rounded-full border border-[#3E2F8A] py-3"
              >
                <Ionicons name={copiedSponsoredLink ? "checkmark" : "copy-outline"} size={16} color="#3E2F8A" />
                <Text className="ml-1.5 text-[14px] font-semibold text-[#3E2F8A]">
                  {copiedSponsoredLink ? "Copied" : "Copy link"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={async () => {
                  if (!sponsoredPaymentLink) return;
                  try {
                    const { Share } = require("react-native") as typeof import("react-native");
                    await Share.share({
                      message: `Please help me complete my Berrystamp order payment: ${sponsoredPaymentLink}`,
                      url: sponsoredPaymentLink,
                    });
                  } catch {
                    // Ignore share cancellation
                  }
                }}
                className="flex-1 flex-row items-center justify-center rounded-full bg-[#3E2F8A] py-3"
              >
                <Ionicons name="share-outline" size={16} color="#FFFFFF" />
                <Text className="ml-1.5 text-[14px] font-semibold text-white">
                  Share link
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Paystack Payment Modal */}
      <Modal visible={showPaystackWebView} animationType="slide" onRequestClose={() => setShowPaystackWebView(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: isDark ? "#020617" : "#fff" }}>
          <View className="flex-row items-center px-4 py-3 border-b border-slate-200 dark:border-slate-800">
            <TouchableOpacity onPress={() => setShowPaystackWebView(false)}>
              <Ionicons name="close" size={24} color={themeIconColor} />
            </TouchableOpacity>
            <Text className="ml-4 text-[17px] font-semibold text-slate-900 dark:text-slate-100">Complete Payment</Text>
          </View>
          {paystackUrl && (
            <WebView source={{ uri: paystackUrl }} onNavigationStateChange={handlePaystackNavigationChange} startInLoadingState renderLoading={() => <ActivityIndicator size="large" color="#4A3298" style={{ flex: 1, backgroundColor: isDark ? "#020617" : "#fff" }} />} />
          )}
        </SafeAreaView>
      </Modal>

      {/* Order created success toast */}
      {showOrderSuccess && (
        <View style={{ position: "absolute", bottom: 100, left: 24, right: 24, backgroundColor: "#fff", borderRadius: 12, borderWidth: 2, borderColor: "#4A3298", borderStyle: "dashed", flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 8, elevation: 4 }}>
          <View className="w-7 h-7 rounded-full bg-green-500 items-center justify-center mr-3">
            <Ionicons name="checkmark" size={16} color="#fff" />
          </View>
          <Text className="text-[14px] font-semibold text-slate-900">Order created successfully!</Text>
        </View>
      )}

      {/* Alert modal */}
      {alertElement}
    </View>
  );
}
