import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import SmartBookIcon from './SmartBookIcon';
import {
  getThemePalette,
  sf,
  DEFAULT_FONT_SCALE,
  APPLE_CARD_SHADOW,
  APPLE_SOFT_SHADOW,
} from '../theme';
import {
  loginAdmin,
  loginTeacherBySubject,
  loginOrRegisterStudent,
  loadSavedAuthCreds,
  saveAuthCreds,
} from '../services/dbService';

export default function AuthView({
  dbState,
  onLoginSuccess,
  theme = 'light',
  onToggleTheme,
  fontScale = DEFAULT_FONT_SCALE,
}) {
  const C = getThemePalette(theme);
  const [activeTab, setActiveTab] = useState('student');

  const [studentName, setStudentName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [teacherUser, setTeacherUser] = useState('');
  const [teacherPass, setTeacherPass] = useState('');
  const [adminUser, setAdminUser] = useState('');
  const [adminPass, setAdminPass] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedCreds, setSavedCreds] = useState({});

  const pendingStudentsCount = (dbState?.students || []).filter(
    (s) => s.status === 'pending'
  ).length;

  useEffect(() => {
    loadSavedAuthCreds().then((creds) => {
      if (!creds) return;
      setSavedCreds(creds);
      if (creds.student) {
        setStudentName(creds.student.name || '');
        setStudentCode(creds.student.code || '');
      }
      if (creds.teacher) {
        setTeacherUser(creds.teacher.username || '');
        setTeacherPass(creds.teacher.password || '');
      }
      if (creds.admin) {
        setAdminUser(creds.admin.username || '');
        setAdminPass(creds.admin.password || '');
      }
    });
  }, []);

  const persistRoleCreds = (roleKey, payload) => {
    const next = { ...savedCreds, [roleKey]: payload };
    setSavedCreds(next);
    saveAuthCreds(next);
  };

  const handleSubmit = () => {
    setErrorMsg('');

    if (activeTab === 'student') {
      if (!studentName.trim() || !studentCode.trim()) {
        setErrorMsg('يرجى إدخال اسمك الكامل والرمز السري للدخول.');
        return;
      }
      const res = loginOrRegisterStudent(studentName, studentCode);
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      persistRoleCreds('student', {
        name: studentName.trim(),
        code: studentCode.trim(),
      });
      onLoginSuccess({ role: 'student', studentId: res.student.id });
      return;
    }

    if (activeTab === 'teacher') {
      if (!teacherUser.trim() || !teacherPass.trim()) {
        setErrorMsg('يرجى إدخال اسم المستخدم وكلمة المرور الخاصة بالأستاذ.');
        return;
      }
      const teacherSession = loginTeacherBySubject(teacherUser, teacherPass);
      if (!teacherSession) {
        setErrorMsg(
          'بيانات الأستاذ غير صحيحة! تأكد من اسم المستخدم وكلمة المرور من الإدارة.'
        );
        return;
      }
      persistRoleCreds('teacher', {
        username: teacherUser.trim(),
        password: teacherPass.trim(),
      });
      onLoginSuccess(teacherSession);
      return;
    }

    if (activeTab === 'admin') {
      if (!adminUser.trim() || !adminPass.trim()) {
        setErrorMsg('يرجى إدخال اسم المستخدم وكلمة المرور الخاصة بالإدارة.');
        return;
      }
      const adminSession = loginAdmin(adminUser, adminPass);
      if (!adminSession) {
        setErrorMsg('اسم المستخدم أو كلمة المرور الخاصة بالإدارة غير صحيحة!');
        return;
      }
      persistRoleCreds('admin', {
        username: adminUser.trim(),
        password: adminPass.trim(),
      });
      onLoginSuccess(adminSession);
    }
  };

  const activeAccent =
    activeTab === 'student'
      ? C.accentSky
      : activeTab === 'teacher'
      ? C.accentEmerald
      : C.accentAmber;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: C.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* شريط علوي رشيق لتبديل الوضع الصباحي والليلي */}
        <View style={styles.topRow}>
          <TouchableOpacity
            onPress={onToggleTheme}
            style={[
              styles.themePill,
              { backgroundColor: C.bgCard, borderColor: C.border },
              APPLE_SOFT_SHADOW,
            ]}
            activeOpacity={0.8}
          >
            <Ionicons
              name={C.isLight ? 'moon-outline' : 'sunny-outline'}
              size={16}
              color={C.isLight ? C.accentIndigo : C.accentAmber}
            />
            <Text
              style={{
                color: C.textSecondary,
                fontSize: sf(12, fontScale),
                fontWeight: '700',
              }}
            >
              {C.isLight ? 'الوضع الليلي' : 'الوضع الصباحي'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* الهوية البصرية الهادئة والملونة للأطفال */}
        <View style={styles.heroBox}>
          <View
            style={[
              styles.logoSquircle,
              {
                backgroundColor: C.bgCard,
                borderColor: C.border,
              },
              APPLE_CARD_SHADOW,
            ]}
          >
            <SmartBookIcon size={50} />
          </View>
          <Text
            style={[
              styles.appTitle,
              { color: C.text, fontSize: sf(25, fontScale) },
            ]}
          >
            مساعد الطالب الذكي
          </Text>
          <Text
            style={[
              styles.appSubtitle,
              { color: C.textMuted, fontSize: sf(13, fontScale) },
            ]}
          >
            تعلّم بذكاء، استمع بالفصحى، وتحدَّ أصدقاءك بمرح
          </Text>

          {/* شارات ألوان مبهجة وهادئة للأطفال */}
          <View style={styles.kidsHighlightsRow}>
            {[
              { icon: 'sparkles', label: 'معلم ذكي', bg: C.badgeIndigoBg, fg: C.badgeIndigoText },
              { icon: 'volume-high', label: 'صوت فصيح', bg: C.badgeSkyBg, fg: C.badgeSkyText },
              { icon: 'trophy', label: 'تحديات مرحة', bg: C.badgeAmberBg, fg: C.badgeAmberText },
            ].map((pill, i) => (
              <View
                key={i}
                style={[styles.kidBadge, { backgroundColor: pill.bg }]}
              >
                <Ionicons name={pill.icon} size={12} color={pill.fg} />
                <Text
                  style={{
                    color: pill.fg,
                    fontSize: sf(10.5, fontScale),
                    fontWeight: '800',
                  }}
                >
                  {pill.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* بطاقة تسجيل الدخول — Apple Inset Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: C.bgCard, borderColor: C.border },
            APPLE_CARD_SHADOW,
          ]}
        >
          {/* Apple Segmented Control للأدوار الثلاثة */}
          <View
            style={[
              styles.segmentedWrap,
              { backgroundColor: C.bgCardAlt },
            ]}
          >
            {[
              { id: 'student', label: 'الطالب', icon: 'school-outline', color: C.accentSky },
              { id: 'teacher', label: 'الأستاذ', icon: 'book-outline', color: C.accentEmerald },
              { id: 'admin', label: 'الإدارة', icon: 'shield-checkmark-outline', color: C.accentAmber },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => {
                    setActiveTab(tab.id);
                    setErrorMsg('');
                  }}
                  style={[
                    styles.segmentBtn,
                    active && [
                      { backgroundColor: C.bgCard },
                      APPLE_SOFT_SHADOW,
                    ],
                  ]}
                  activeOpacity={0.85}
                >
                  <View style={styles.segmentInner}>
                    <Ionicons
                      name={tab.icon}
                      size={16}
                      color={active ? tab.color : C.textMuted}
                    />
                    <Text
                      style={{
                        color: active ? C.text : C.textMuted,
                        fontSize: sf(12.5, fontScale),
                        fontWeight: active ? '800' : '700',
                      }}
                    >
                      {tab.label}
                    </Text>
                    {tab.id === 'admin' && pendingStudentsCount > 0 && (
                      <View
                        style={[
                          styles.pendingDot,
                          { backgroundColor: C.accentRose },
                        ]}
                      >
                        <Text style={styles.pendingDotText}>
                          {pendingStudentsCount}
                        </Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {!!errorMsg && (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: C.badgeRoseBg },
              ]}
            >
              <Ionicons name="alert-circle" size={18} color={C.accentRose} />
              <Text
                style={{
                  flex: 1,
                  color: C.badgeRoseText,
                  fontSize: sf(12, fontScale),
                  fontWeight: '700',
                  textAlign: 'right',
                }}
              >
                {errorMsg}
              </Text>
            </View>
          )}

          {activeTab === 'student' && (
            <View style={styles.fieldsWrap}>
              <Text
                style={[
                  styles.label,
                  { color: C.textSecondary, fontSize: sf(12.5, fontScale) },
                ]}
              >
                الاسم الكامل للطالب
              </Text>
              <View
                style={[
                  styles.inputRow,
                  { backgroundColor: C.bgInput, borderColor: C.border },
                ]}
              >
                <Ionicons name="person-outline" size={18} color={C.accentSky} />
                <TextInput
                  value={studentName}
                  onChangeText={setStudentName}
                  placeholder="مثال: مجتبى كرار حساني"
                  placeholderTextColor={C.textMuted}
                  style={[
                    styles.input,
                    { color: C.text, fontSize: sf(14, fontScale) },
                  ]}
                  textAlign="right"
                />
              </View>

              <Text
                style={[
                  styles.label,
                  { color: C.textSecondary, fontSize: sf(12.5, fontScale) },
                ]}
              >
                الرمز السري
              </Text>
              <View
                style={[
                  styles.inputRow,
                  { backgroundColor: C.bgInput, borderColor: C.border },
                ]}
              >
                <TouchableOpacity
                  onPress={() => setShowPassword((p) => !p)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={C.textMuted}
                  />
                </TouchableOpacity>
                <TextInput
                  value={studentCode}
                  onChangeText={setStudentCode}
                  placeholder="أدخل رمزك السري"
                  placeholderTextColor={C.textMuted}
                  secureTextEntry={!showPassword}
                  style={[
                    styles.input,
                    { color: C.text, fontSize: sf(14, fontScale) },
                  ]}
                  textAlign="right"
                  onSubmitEditing={handleSubmit}
                />
              </View>

              <Text
                style={{
                  color: C.textMuted,
                  fontSize: sf(11.5, fontScale),
                  textAlign: 'right',
                  lineHeight: sf(18, fontScale),
                  marginTop: 2,
                }}
              >
                يتم إنشاء حساب جديد تلقائياً للطالب الجديد، واسترجاع النقاط والدروس للطلاب المسجلين.
              </Text>
            </View>
          )}

          {activeTab === 'teacher' && (
            <View style={styles.fieldsWrap}>
              <Text
                style={[
                  styles.label,
                  { color: C.textSecondary, fontSize: sf(12.5, fontScale) },
                ]}
              >
                اسم مستخدم الأستاذ
              </Text>
              <View
                style={[
                  styles.inputRow,
                  { backgroundColor: C.bgInput, borderColor: C.border },
                ]}
              >
                <Ionicons
                  name="person-circle-outline"
                  size={18}
                  color={C.accentEmerald}
                />
                <TextInput
                  value={teacherUser}
                  onChangeText={setTeacherUser}
                  placeholder="مثال: sci5"
                  placeholderTextColor={C.textMuted}
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    { color: C.text, fontSize: sf(14, fontScale) },
                  ]}
                  textAlign="right"
                />
              </View>

              <Text
                style={[
                  styles.label,
                  { color: C.textSecondary, fontSize: sf(12.5, fontScale) },
                ]}
              >
                كلمة المرور
              </Text>
              <View
                style={[
                  styles.inputRow,
                  { backgroundColor: C.bgInput, borderColor: C.border },
                ]}
              >
                <TouchableOpacity onPress={() => setShowPassword((p) => !p)}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={C.textMuted}
                  />
                </TouchableOpacity>
                <TextInput
                  value={teacherPass}
                  onChangeText={setTeacherPass}
                  placeholder="أدخل كلمة مرور المادة"
                  placeholderTextColor={C.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    { color: C.text, fontSize: sf(14, fontScale) },
                  ]}
                  textAlign="right"
                  onSubmitEditing={handleSubmit}
                />
              </View>
            </View>
          )}

          {activeTab === 'admin' && (
            <View style={styles.fieldsWrap}>
              <Text
                style={[
                  styles.label,
                  { color: C.textSecondary, fontSize: sf(12.5, fontScale) },
                ]}
              >
                اسم مستخدم الإدارة
              </Text>
              <View
                style={[
                  styles.inputRow,
                  { backgroundColor: C.bgInput, borderColor: C.border },
                ]}
              >
                <Ionicons
                  name="shield-outline"
                  size={18}
                  color={C.accentAmber}
                />
                <TextInput
                  value={adminUser}
                  onChangeText={setAdminUser}
                  placeholder="أدخل اسم مستخدم المدير"
                  placeholderTextColor={C.textMuted}
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    { color: C.text, fontSize: sf(14, fontScale) },
                  ]}
                  textAlign="right"
                />
              </View>

              <Text
                style={[
                  styles.label,
                  { color: C.textSecondary, fontSize: sf(12.5, fontScale) },
                ]}
              >
                كلمة مرور الإدارة
              </Text>
              <View
                style={[
                  styles.inputRow,
                  { backgroundColor: C.bgInput, borderColor: C.border },
                ]}
              >
                <TouchableOpacity onPress={() => setShowPassword((p) => !p)}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={C.textMuted}
                  />
                </TouchableOpacity>
                <TextInput
                  value={adminPass}
                  onChangeText={setAdminPass}
                  placeholder="أدخل كلمة مرور الإدارة"
                  placeholderTextColor={C.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    { color: C.text, fontSize: sf(14, fontScale) },
                  ]}
                  textAlign="right"
                  onSubmitEditing={handleSubmit}
                />
              </View>
            </View>
          )}

          {/* زر الدخول بتصميم أبل النظيف */}
          <TouchableOpacity
            onPress={handleSubmit}
            style={[styles.submitBtn, { backgroundColor: activeAccent }]}
            activeOpacity={0.86}
          >
            <Text style={[styles.submitText, { fontSize: sf(15, fontScale) }]}>
              {activeTab === 'student'
                ? 'دخول الطالب'
                : activeTab === 'teacher'
                ? 'دخول بوابة الأستاذ'
                : 'دخول لوحة الإدارة'}
            </Text>
            <Ionicons name="arrow-back" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.footerBox}>
          <Text
            style={{
              color: C.textMuted,
              fontSize: sf(12, fontScale),
              fontWeight: '600',
            }}
          >
            تمت البرمجة بواسطة مجتبى كرار
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingVertical: 18,
    justifyContent: 'center',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 16,
  },
  themePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  heroBox: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoSquircle: {
    width: 86,
    height: 86,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  appTitle: {
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 6,
  },
  appSubtitle: {
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '600',
  },
  kidsHighlightsRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 7,
    marginTop: 12,
  },
  kidBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  card: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 20,
    gap: 15,
  },
  segmentedWrap: {
    flexDirection: 'row-reverse',
    borderRadius: 15,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    borderRadius: 11,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentInner: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  pendingDot: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingDotText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
  },
  errorBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
  },
  fieldsWrap: {
    gap: 8,
  },
  label: {
    fontWeight: '700',
    textAlign: 'right',
    marginTop: 4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 14,
    minHeight: 50,
    gap: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 11,
    fontWeight: '600',
  },
  submitBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    paddingVertical: 15,
    marginTop: 4,
  },
  submitText: {
    color: '#ffffff',
    fontWeight: '800',
  },
  footerBox: {
    marginTop: 24,
    alignItems: 'center',
  },
});
