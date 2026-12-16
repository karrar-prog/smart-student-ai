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
import { getThemePalette, sf, DEFAULT_FONT_SCALE } from '../theme';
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
  theme = 'dark',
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
        setErrorMsg('يرجى إدخال اسمك الرباعي أو الثلاثي والرمز السري للدخول.');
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
      ? C.accentIndigo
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
        {/* شريط علوي لتبديل الوضع النهاري والليلي */}
        <View style={styles.topRow}>
          <TouchableOpacity
            onPress={onToggleTheme}
            style={[
              styles.themeBtn,
              { backgroundColor: C.bgCard, borderColor: C.border },
            ]}
            activeOpacity={0.8}
          >
            <Ionicons
              name={C.isLight ? 'moon' : 'sunny'}
              size={18}
              color={C.isLight ? C.accentIndigo : '#fbbf24'}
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

        {/* الشعار والعنوان */}
        <View style={styles.heroBox}>
          <View
            style={[
              styles.logoCircle,
              {
                backgroundColor: C.isLight ? '#ffffff' : '#1e293b',
                borderColor: C.isLight ? '#e0e7ff' : '#334155',
              },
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
            منصة المراجعة التفاعلية والتحديات الذكية بالذكاء الاصطناعي
          </Text>
        </View>

        {/* بطاقة تسجيل الدخول */}
        <View
          style={[
            styles.card,
            { backgroundColor: C.bgCard, borderColor: C.border },
          ]}
        >
          {/* تبويبات الأدوار الثلاثة */}
          <View
            style={[
              styles.tabsRow,
              { backgroundColor: C.bgCardAlt, borderColor: C.border },
            ]}
          >
            {[
              { id: 'student', label: 'الطالب', icon: 'school', color: C.accentIndigo },
              { id: 'teacher', label: 'الأستاذ', icon: 'book', color: C.accentEmerald },
              { id: 'admin', label: 'الإدارة', icon: 'shield-checkmark', color: C.accentAmber },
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
                    styles.tabBtn,
                    active && { backgroundColor: tab.color },
                  ]}
                  activeOpacity={0.85}
                >
                  <View style={styles.tabInner}>
                    <Ionicons
                      name={tab.icon}
                      size={16}
                      color={active ? '#ffffff' : C.textMuted}
                    />
                    <Text
                      style={{
                        color: active ? '#ffffff' : C.textSecondary,
                        fontSize: sf(12.5, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      {tab.label}
                    </Text>
                    {tab.id === 'admin' && pendingStudentsCount > 0 && (
                      <View style={styles.pendingDot}>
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

          {/* رسالة الخطأ */}
          {!!errorMsg && (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: C.badgeRoseBg,
                  borderColor: C.accentRose,
                },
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

          {/* حقول الإدخال حسب الدور */}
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
                  { backgroundColor: C.bgInput, borderColor: C.borderStrong },
                ]}
              >
                <Ionicons name="person-outline" size={18} color={C.textMuted} />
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
                الرمز السري (كلمة المرور)
              </Text>
              <View
                style={[
                  styles.inputRow,
                  { backgroundColor: C.bgInput, borderColor: C.borderStrong },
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
                }}
              >
                💡 إذا كنت طالباً جديداً سيتم إنشاء حسابك تلقائياً، وإذا سجلت سابقاً سيعود بك لنفس حسابك ونقاطك.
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
                  { backgroundColor: C.bgInput, borderColor: C.borderStrong },
                ]}
              >
                <Ionicons name="person-circle-outline" size={18} color={C.textMuted} />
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
                  { backgroundColor: C.bgInput, borderColor: C.borderStrong },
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
                  { backgroundColor: C.bgInput, borderColor: C.borderStrong },
                ]}
              >
                <Ionicons name="shield-outline" size={18} color={C.textMuted} />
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
                  { backgroundColor: C.bgInput, borderColor: C.borderStrong },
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

          {/* زر الدخول */}
          <TouchableOpacity
            onPress={handleSubmit}
            style={[styles.submitBtn, { backgroundColor: activeAccent }]}
            activeOpacity={0.85}
          >
            <Ionicons name="log-in-outline" size={20} color="#ffffff" />
            <Text style={[styles.submitText, { fontSize: sf(15, fontScale) }]}>
              {activeTab === 'student'
                ? 'دخول الطالب'
                : activeTab === 'teacher'
                ? 'دخول بوابة الأستاذ'
                : 'دخول لوحة الإدارة'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* توقيع المبرمج */}
        <View style={styles.footerBox}>
          <Text
            style={{
              color: C.textMuted,
              fontSize: sf(12, fontScale),
              fontWeight: '700',
            }}
          >
            تمت البرمجة بواسطة مجتبى كرار ✨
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
    paddingHorizontal: 20,
    paddingVertical: 16,
    justifyContent: 'center',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 14,
  },
  themeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  heroBox: {
    alignItems: 'center',
    marginBottom: 22,
  },
  logoCircle: {
    width: 84,
    height: 84,
    borderRadius: 26,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#4f46e5',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  appTitle: {
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 6,
  },
  appSubtitle: {
    textAlign: 'center',
    lineHeight: 20,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  tabsRow: {
    flexDirection: 'row-reverse',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabInner: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  pendingDot: {
    backgroundColor: '#ef4444',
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
    borderWidth: 1,
  },
  fieldsWrap: {
    gap: 8,
  },
  label: {
    fontWeight: '800',
    textAlign: 'right',
    marginTop: 4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 48,
    gap: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
    fontWeight: '600',
  },
  submitBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 6,
  },
  submitText: {
    color: '#ffffff',
    fontWeight: '900',
  },
  footerBox: {
    marginTop: 22,
    alignItems: 'center',
  },
});
