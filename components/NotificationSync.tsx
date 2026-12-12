import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { ensureNotificationPermissions } from '@/services/notificationService';
import { resetNotificationSync, syncNotifications } from '@/services/notificationSync';
import { useAuth } from '@/context/AuthContext';
import { useAuthStore } from '@/store/authStore';

const POLL_MS = 30000;

export default function NotificationSync() {
  const { isAuthenticated: isLoggedIn } = useAuth();
  const role = useAuthStore((state) => state.role);
  const wasLoggedIn = useRef(false);

  useEffect(() => {
    if (!isLoggedIn) {
      if (wasLoggedIn.current) void resetNotificationSync();
      wasLoggedIn.current = false;
      return;
    }
    wasLoggedIn.current = true;
    void ensureNotificationPermissions();
    void syncNotifications({ announce: false });

    const timer = setInterval(() => void syncNotifications(), POLL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncNotifications({ announce: false });
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [isLoggedIn, role]);

  return null;
}
