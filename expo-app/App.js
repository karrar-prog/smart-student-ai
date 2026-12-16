import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  BackHandler,
  Alert,
  StyleSheet,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import SmartBookIcon from './src/components/SmartBookIcon';
import AuthView from './src/components/AuthView';
import AdminView from './src/components/AdminView';
import TeacherView from './src/components/TeacherView';
import StudentView from './src/components/StudentView';
import {
  getThemePalette,
  DEFAULT_FONT_SCALE,
  clampFontScale,
} from './src/theme';
import {
  initDatabase,
  subscribeToDatabase,
  getDatabaseState,
  loadSavedSession,
  saveSession,
  loadThemePreference,
  saveThemePreference,
  loadFontScalePreference,
  saveFontScalePreference,
} from './src/services/dbService';
import {
  initAiService,
  stopAllAudioAndSpeech,
} from './src/services/aiService';

SplashScreen.preventAutoHideAsync().catch(() => {});

function MainApp() {
  const [isReady, setIsReady] = useState(false);
  const [dbState, setDbState] = useState(getDatabaseState());
  const [session, setSession] = useState(null);
  const [theme, setTheme] = useState('dark');
  const [fontScale, setFontScale] = useState(DEFAULT_FONT_SCALE);

  const C = getThemePalette(theme);

  useEffect(() => {
    let unsub = null;
    let mounted = true;

    (async () => {
      try {
        await Promise.all([initDatabase(), initAiService()]);
        const [savedSession, savedTheme, savedScale] = await Promise.all([
          loadSavedSession(),
          loadThemePreference(),
          loadFontScalePreference(),
        ]);

        if (!mounted) return;
        setTheme(savedTheme);
        setFontScale(savedScale);
        if (savedSession) {
          setSession(savedSession);
        }
        unsub = subscribeToDatabase((nextState) => {
          if (mounted) setDbState(nextState);
        });
      } finally {
        if (mounted) {
          setIsReady(true);
          SplashScreen.hideAsync().catch(() => {});
        }
      }
    })();

    return () => {
      mounted = false;
      if (unsub) unsub();
      stopAllAudioAndSpeech();
    };
  }, []);

  // حماية زر الرجوع في أندرويد كي لا يُغلق التطبيق فجأة بالخطأ
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      Alert.alert(
        'إغلاق التطبيق',
        'هل تريد الخروج من تطبيق مساعد الطالب الذكي؟',
        [
          { text: 'البقاء', style: 'cancel' },
          {
            text: 'خروج',
            style: 'destructive',
            onPress: () => BackHandler.exitApp(),
          },
        ]
      );
      return true;
    });
    return () => sub.remove();
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      saveThemePreference(next);
      return next;
    });
  }, []);

  const handleApplyFontScale = useCallback((nextScale) => {
    const clean = clampFontScale(nextScale);
    setFontScale(clean);
    saveFontScalePreference(clean);
  }, []);

  const handleLoginSuccess = useCallback((nextSession) => {
    setSession(nextSession);
    saveSession(nextSession);
  }, []);

  const handleLogout = useCallback(() => {
    stopAllAudioAndSpeech();
    setSession(null);
    saveSession(null);
  }, []);

  if (!isReady) {
    return (
      <View style={[styles.splashBox, { backgroundColor: C.bg }]}>
        <StatusBar style={C.isLight ? 'dark' : 'light'} />
        <SmartBookIcon size={64} />
        <Text style={[styles.splashTitle, { color: C.text }]}>
          مساعد الطالب الذكي
        </Text>
        <ActivityIndicator
          size="large"
          color={C.accentIndigo}
          style={{ marginTop: 14 }}
        />
      </View>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeRoot, { backgroundColor: C.headerBg }]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <StatusBar
        style={C.isLight ? 'dark' : 'light'}
        backgroundColor={C.headerBg}
      />
      <View style={[styles.appBody, { backgroundColor: C.bg }]}>
        {!session ? (
          <AuthView
            dbState={dbState}
            onLoginSuccess={handleLoginSuccess}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            fontScale={fontScale}
          />
        ) : session.role === 'admin' ? (
          <AdminView
            dbState={dbState}
            onLogout={handleLogout}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            fontScale={fontScale}
          />
        ) : session.role === 'teacher' ? (
          <TeacherView
            teacherSession={session}
            dbState={dbState}
            onLogout={handleLogout}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            fontScale={fontScale}
          />
        ) : (
          <StudentView
            studentId={session.studentId}
            dbState={dbState}
            onLogout={handleLogout}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            fontScale={fontScale}
            onApplyFontScale={handleApplyFontScale}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
  },
  appBody: {
    flex: 1,
  },
  splashBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  splashTitle: {
    fontSize: 22,
    fontWeight: '900',
  },
});
