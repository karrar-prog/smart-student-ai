import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  StyleSheet,
  Platform,
  BackHandler,
  Alert,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Linking,
  PermissionsAndroid,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { WebView } from 'react-native-webview';
import NativeFallbackApp from './src/NativeFallbackApp';

const CLOUD_APP_URL = 'https://smart-student-ai-iq.web.app/?mobile=1&native=1';
const ALLOWED_HOSTS = [
  'smart-student-ai-iq.web.app',
  'smart-student-ai-iq.firebaseapp.com',
];

SplashScreen.preventAutoHideAsync().catch(() => {});

function MobileWebShell() {
  const webViewRef = useRef(null);
  const canGoBackRef = useRef(false);
  const [appTheme, setAppTheme] = useState('dark');
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const bgColor = appTheme === 'light' ? '#f8fafc' : '#020617';

  const hideSplash = useCallback(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  // إخفاء شاشة البداية تلقائياً كحد أقصى بعد 3.5 ثوانٍ لمنع أي تعليق
  useEffect(() => {
    const timer = setTimeout(hideSplash, 3500);
    return () => clearTimeout(timer);
  }, [hideSplash]);

  // معالجة زر الرجوع في هواتف الأندرويد
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const onBackPress = () => {
      if (canGoBackRef.current && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      Alert.alert('مساعد الطالب الذكي', 'هل تريد إغلاق التطبيق؟', [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'خروج',
          style: 'destructive',
          onPress: () => BackHandler.exitApp(),
        },
      ]);
      return true;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, []);

  const handleMessage = useCallback(async (event) => {
    try {
      const payload = JSON.parse(event?.nativeEvent?.data || '{}');
      if (
        payload?.type === 'THEME_CHANGE' &&
        (payload.theme === 'light' || payload.theme === 'dark')
      ) {
        setAppTheme(payload.theme);
      } else if (
        payload?.type === 'REQUEST_MIC' &&
        Platform.OS === 'android'
      ) {
        await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'صلاحية المايكروفون',
            message:
              'يحتاج التطبيق لصلاحية المايكروفون لتسجيل التوجيه الصوتي للمعلم.',
            buttonPositive: 'سماح',
            buttonNegative: 'إلغاء',
          }
        );
      }
    } catch {
      // تجاهل الرسائل غير JSON
    }
  }, []);

  const handleShouldStartLoad = useCallback((request) => {
    const url = request?.url || '';
    if (
      !url ||
      url.startsWith('about:') ||
      url.startsWith('data:') ||
      url.startsWith('blob:')
    ) {
      return true;
    }
    try {
      const parsed = new URL(url);
      if (ALLOWED_HOSTS.includes(parsed.hostname)) {
        return true;
      }
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        Linking.openURL(url).catch(() => {});
        return false;
      }
    } catch {
      return true;
    }
    return true;
  }, []);

  const handleRetry = useCallback(() => {
    setHasError(false);
    setIsLoading(true);
    webViewRef.current?.reload();
  }, []);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: bgColor }]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <StatusBar
        style={appTheme === 'light' ? 'dark' : 'light'}
        backgroundColor={bgColor}
        translucent={false}
      />

      {!hasError ? (
        <WebView
          ref={webViewRef}
          source={{ uri: CLOUD_APP_URL }}
          style={[styles.webview, { backgroundColor: bgColor }]}
          applicationNameForUserAgent="SmartStudentApp/1.0"
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
          allowsBackForwardNavigationGestures
          allowFileAccess
          allowUniversalAccessFromFileURLs
          originWhitelist={['*']}
          setSupportMultipleWindows={false}
          bounces={false}
          overScrollMode="never"
          onMessage={handleMessage}
          onShouldStartLoadWithRequest={handleShouldStartLoad}
          onNavigationStateChange={(navState) => {
            canGoBackRef.current = Boolean(navState?.canGoBack);
          }}
          onLoadEnd={() => {
            setIsLoading(false);
            hideSplash();
          }}
          onError={() => {
            setIsLoading(false);
            setHasError(true);
            hideSplash();
          }}
          onHttpError={(syntheticEvent) => {
            const { statusCode } = syntheticEvent.nativeEvent || {};
            if (statusCode >= 500) {
              setIsLoading(false);
              setHasError(true);
              hideSplash();
            }
          }}
        />
      ) : (
        <View style={[styles.centerOverlay, { backgroundColor: bgColor }]}>
          <Image
            source={require('./assets/icon.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text
            style={[
              styles.errorTitle,
              { color: appTheme === 'light' ? '#0f172a' : '#ffffff' },
            ]}
          >
            تعذر الاتصال بالإنترنت
          </Text>
          <Text
            style={[
              styles.errorSubtitle,
              { color: appTheme === 'light' ? '#475569' : '#94a3b8' },
            ]}
          >
            تأكد من اتصالك بالإنترنت ثم اضغط على إعادة المحاولة لفتح مساعد الطالب
            الذكي.
          </Text>
          <TouchableOpacity
            onPress={handleRetry}
            activeOpacity={0.85}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>إعادة المحاولة 🔄</Text>
          </TouchableOpacity>
        </View>
      )}

      {isLoading && !hasError && (
        <View
          pointerEvents="none"
          style={[
            styles.loadingOverlay,
            { backgroundColor: bgColor },
          ]}
        >
          <Image
            source={require('./assets/icon.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text
            style={[
              styles.loadingTitle,
              { color: appTheme === 'light' ? '#0f172a' : '#ffffff' },
            ]}
          >
            مساعد الطالب الذكي
          </Text>
          <ActivityIndicator
            size="large"
            color="#6366f1"
            style={{ marginTop: 14 }}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  if (Platform.OS === 'web') {
    return <NativeFallbackApp />;
  }

  return (
    <SafeAreaProvider>
      <MobileWebShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#020617',
  },
  webview: {
    flex: 1,
    backgroundColor: '#020617',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  centerOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  logoImage: {
    width: 96,
    height: 96,
    borderRadius: 24,
    marginBottom: 18,
  },
  loadingTitle: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorSubtitle: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 22,
  },
  retryButton: {
    backgroundColor: '#4f46e5',
    paddingHorizontal: 28,
    paddingVertical: 13,
    borderRadius: 16,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});
