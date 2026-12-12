import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  extractNotificationList,
  isNotificationRead,
  notificationCategory,
} from '@/lib/notifications';
import ApiService from '@/services/apiClient';
import { presentLocalNotification, setAppBadgeCount } from '@/services/notificationService';
import { useNotificationStore } from '@/store/notificationStore';

const SEEN_KEY = 'berrystamp_seen_notification_ids_v1';
let seenIds: Set<string> | null = null;
let syncing = false;

const loadSeen = async () => {
  if (seenIds) return seenIds;
  try {
    const raw = await AsyncStorage.getItem(SEEN_KEY);
    seenIds = new Set<string>(raw ? JSON.parse(raw) : []);
  } catch {
    seenIds = new Set<string>();
  }
  return seenIds;
};

const persistSeen = async (ids: Set<string>) => {
  try {
    await AsyncStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(ids).slice(-300)));
  } catch {
  }
};

export const applyUnreadCount = (count: number) => {
  useNotificationStore.getState().setUnreadCount(count);
  void setAppBadgeCount(count);
};

export async function syncNotifications(options: { announce?: boolean } = {}) {
  if (syncing) return;
  syncing = true;
  try {
    const response = await ApiService.getNotifications(0, 50);
    const list = extractNotificationList(response);
    const unread = list.filter((item) => !isNotificationRead(item));
    applyUnreadCount(unread.length);

    const seen = await loadSeen();
    const isFirstRun = seen.size === 0;
    const fresh = unread.filter((item) => item?.id !== undefined && !seen.has(String(item.id)));
    list.forEach((item) => {
      if (item?.id !== undefined) seen.add(String(item.id));
    });
    await persistSeen(seen);

    if (options.announce !== false && !isFirstRun) {
      for (const item of fresh.slice(0, 3)) {
        await presentLocalNotification({
          title: String(item.title || 'Berrystamp'),
          body: String(item.message || ''),
          data: {
            notificationId: String(item.id),
            type: notificationCategory(item),
            objectId: item.objectId !== undefined ? String(item.objectId) : '',
          },
        });
      }
    }
  } catch {
  } finally {
    syncing = false;
  }
}

export const resetNotificationSync = async () => {
  seenIds = null;
  applyUnreadCount(0);
  try {
    await AsyncStorage.removeItem(SEEN_KEY);
  } catch {
  }
};
