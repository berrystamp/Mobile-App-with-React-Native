import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import ApiService from '@/services/apiClient';

// ─── Availability guard ───────────────────────────────────────────────────────
// expo-notifications remote push was removed from Expo Go in SDK 53.
// We only activate the full notification stack when running in a real
// development build or production build (not Expo Go).
const appOwnership = Constants.appOwnership; // 'expo' = Expo Go, null = dev/prod build
const isExpoGo = appOwnership === 'expo';

// Lazily import expo-notifications so the module-level setNotificationHandler
// call never runs inside Expo Go (it throws in SDK 53+).
let Notifications: typeof import('expo-notifications') | null = null;
if (!isExpoGo && Platform.OS !== 'web') {
  try {
    Notifications = require('expo-notifications');
    // Configure foreground notification behaviour only in real builds
    Notifications!.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch {
    Notifications = null;
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Request permission and return the Expo push token.
 * Returns null in Expo Go, on simulators, or when permission is denied.
 */
export async function registerForPushNotifications(): Promise<string | null> {
  if (isExpoGo || !Notifications || !Device.isDevice) return null;

  // Android must have a channel before requesting notification permission.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Orders, deliveries and messages',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#4B3A99',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return null;


  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    return tokenData.data;
  } catch {
    return null;
  }
}

/**
 * Check if push notification permission is currently granted
 * without prompting the user.
 */
export async function getPushPermissionStatus(): Promise<boolean> {
  if (isExpoGo || !Notifications || !Device.isDevice) return false;
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

/**
 * Add a listener for incoming foreground notifications.
 * Returns a no-op subscription in Expo Go.
 */
export function addNotificationReceivedListener(
  handler: (notification: any) => void,
): { remove: () => void } {
  if (isExpoGo || !Notifications) return { remove: () => {} };
  return Notifications.addNotificationReceivedListener(handler);
}

/**
 * Add a listener for when the user taps a notification.
 * Returns a no-op subscription in Expo Go.
 */
export function addNotificationResponseListener(
  handler: (response: any) => void,
): { remove: () => void } {
  if (isExpoGo || !Notifications) return { remove: () => {} };
  return Notifications.addNotificationResponseReceivedListener(handler);
}

/** Whether push notifications are supported in the current environment. */
export const pushNotificationsSupported = !isExpoGo && Platform.OS !== 'web' && Device.isDevice;

export const getLastNotificationResponse = () => Notifications?.getLastNotificationResponse() ?? null;
export const clearLastNotificationResponse = () => Notifications?.clearLastNotificationResponse();

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (isExpoGo || !Notifications || Platform.OS === 'web') return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Orders, deliveries and messages',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#4B3A99',
      });
    }
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    if (existing.canAskAgain === false) return false;
    const requested = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: true, allowSound: true },
    });
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function setAppBadgeCount(count: number): Promise<void> {
  if (isExpoGo || !Notifications || Platform.OS === 'web') return;
  try {
    await Notifications.setBadgeCountAsync(Math.max(0, Math.floor(count || 0)));
  } catch {
  }
}

export async function presentLocalNotification(input: {
  title: string;
  body: string;
  data?: Record<string, any>;
}): Promise<void> {
  if (isExpoGo || !Notifications || Platform.OS === 'web') return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: input.title,
        body: input.body,
        data: input.data || {},
        sound: true,
      },
      trigger: null,
    });
  } catch {
  }
}

export async function dismissAllPresentedNotifications(): Promise<void> {
  if (isExpoGo || !Notifications) return;
  try {
    await Notifications.dismissAllNotificationsAsync();
  } catch {
  }
}
