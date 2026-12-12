import { AuthProvider } from '@/context/AuthContext';
import NotificationNavigation from '@/components/NotificationNavigation';
import NotificationSync from '@/components/NotificationSync';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getAppTheme } from '@/lib/theme/appTheme';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import "./global.css";
import { useAuthStore } from '@/store/authStore';
import { useNotificationStore } from '@/store/notificationStore';

export const unstable_settings = {
  anchor: 'index',
};

export function MainApp() {
  const router = useRouter();
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const pushEnabled = useNotificationStore((state) => state.pushEnabled);
  const setPushEnabled = useNotificationStore((state) => state.setPushEnabled);
  const setExpoPushToken = useNotificationStore((state) => state.setExpoPushToken);
  const colorScheme = useColorScheme();
  const theme = getAppTheme(colorScheme);

  const navigationTheme = {
    ...(colorScheme === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(colorScheme === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: theme.background,
      card: theme.surface,
      text: theme.text,
      border: theme.border,
      primary: theme.primary,
      notification: theme.primary,
    },
  };


  return (
    <SafeAreaProvider>
      <ThemeProvider value={navigationTheme}>
        <AuthProvider>
          <NotificationNavigation />
          <NotificationSync />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(tabs)" />
          </Stack>
          <StatusBar
            style={colorScheme === 'dark' ? 'light' : 'dark'}
          />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  return <MainApp />;
}
