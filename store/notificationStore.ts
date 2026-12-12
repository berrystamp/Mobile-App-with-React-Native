import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface NotificationState {
  pushEnabled: boolean;
  expoPushToken: string | null;
  unreadCount: number;
  setUnreadCount: (count: number) => void;
  setPushEnabled: (enabled: boolean) => void;
  setExpoPushToken: (token: string | null) => void;
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set) => ({
      pushEnabled: false,
      expoPushToken: null,
      unreadCount: 0,
      setUnreadCount: (unreadCount) => set({ unreadCount: Math.max(0, unreadCount) }),
      setPushEnabled: (pushEnabled) => set({ pushEnabled }),
      setExpoPushToken: (expoPushToken) => set({ expoPushToken }),
    }),
    {
      name: 'notification-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        pushEnabled: state.pushEnabled,
        expoPushToken: state.expoPushToken,
        unreadCount: state.unreadCount,
      }),
    },
  ),
);
