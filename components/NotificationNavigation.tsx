import { useAuth } from '@/context/AuthContext';
import { addNotificationResponseListener, getLastNotificationResponse, clearLastNotificationResponse } from '@/services/notificationService';
import { getNotificationTarget } from '@/lib/notifications';
import ApiService from '@/services/apiClient';
import { syncNotifications } from '@/services/notificationSync';
import { router, useRootNavigationState } from 'expo-router';
import { useEffect, useRef } from 'react';

export default function NotificationNavigation() {
  const { isAuthenticated } = useAuth();
  const navigation = useRootNavigationState();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!navigation?.key || !isAuthenticated) return;
    const open = (response: any) => {
      const notification = response?.notification;
      const id = notification?.request?.identifier;
      if (!id || handled.current === id) return;
      handled.current = id;
      const content = notification.request.content;
      const target = getNotificationTarget(String(content.data?.type || ''), content.data?.objectId as any);
      const rawId = Number(content.data?.notificationId);
      if (Number.isFinite(rawId) && rawId > 0) {
        ApiService.markNotificationAsRead(rawId).catch(() => {}).finally(() => void syncNotifications({ announce: false }));
      }
      if (target) {
        router.push(target as any);
        clearLastNotificationResponse();
        return;
      }
      router.push({ pathname: '/notification', params: {
        notificationId: String(content.data?.notificationId || ''),
        notificationTitle: String(content.title || 'Notification'),
        notificationBody: String(content.body || ''),
        notificationType: String(content.data?.type || 'GENERAL'),
      } });
      clearLastNotificationResponse();
    };
    const listener = addNotificationResponseListener(open);
    open(getLastNotificationResponse());
    return () => listener.remove();
  }, [isAuthenticated, navigation?.key]);

  return null;
}
