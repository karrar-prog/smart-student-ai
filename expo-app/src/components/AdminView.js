import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Alert,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AvatarBadge } from './RareAvatars';
import {
  COLOR_THEMES,
  getThemePalette,
  sf,
  DEFAULT_FONT_SCALE,
  APPLE_CARD_SHADOW,
  APPLE_SOFT_SHADOW,
} from '../theme';
import {
  addSchool,
  deleteSchool,
  addStage,
  deleteStage,
  addSubject,
  deleteSubject,
  updateStudentJoinStatus,
  deleteStudent,
  resetDemoDatabase,
  getSyncStatus,
  normalizeStudentName,
} from '../services/dbService';
import { getGeminiApiKey, setGeminiApiKey } from '../services/aiService';

const SUBJECT_ICONS = ['🔬', '📐', '🌍', '🕌', '📖', '🗺️', '⚡', '💻', '📚'];

export default function AdminView({
  dbState,
  onLogout,
  theme = 'dark',
  onToggleTheme,
  fontScale = DEFAULT_FONT_SCALE,
}) {
  const C = getThemePalette(theme);
  const [activeTab, setActiveTab] = useState('schools'); // 'schools' | 'requests'

  // نماذج الإضافة
  const [schoolName, setSchoolName] = useState('');
  const [schoolCity, setSchoolCity] = useState('');
  const [selectedSchoolId, setSelectedSchoolId] = useState(
    dbState?.schools?.[0]?.id || ''
  );
  const [stageName, setStageName] = useState('');
  const [selectedStageId, setSelectedStageId] = useState('');

  const [subjectName, setSubjectName] = useState('');
  const [subjectIcon, setSubjectIcon] = useState('📚');
  const [teacherName, setTeacherName] = useState('');
  const [teacherUser, setTeacherUser] = useState('');
  const [teacherPass, setTeacherPass] = useState('123');

  // بحث الطلاب الذكي
  const [studentSearch, setStudentSearch] = useState('');

  // نافذة تأكيد الحذف (مدرسة / مرحلة / أستاذ / طالب)
  const [confirmDelete, setConfirmDelete] = useState(null);

  // نافذة إعدادات الربط والـ AI
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(getGeminiApiKey());
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  const syncStatus = getSyncStatus();

  const schools = dbState?.schools || [];
  const stages = dbState?.stages || [];
  const subjects = dbState?.subjects || [];
  const students = dbState?.students || [];

  const activeSchoolId =
    schools.some((s) => s.id === selectedSchoolId)
      ? selectedSchoolId
      : schools[0]?.id || '';

  const schoolStages = stages.filter((st) => st.schoolId === activeSchoolId);
  const activeStageId =
    schoolStages.some((st) => st.id === selectedStageId)
      ? selectedStageId
      : schoolStages[0]?.id || '';

  const stageSubjects = subjects.filter((sub) => sub.stageId === activeStageId);

  const pendingStudents = students.filter((s) => s.status === 'pending');
  const approvedStudents = students.filter((s) => s.status === 'approved');

  // بحث ذكي جزئي ومشابه لأسماء الطلاب (مثال: كتابة "قاسم" تُظهر "محمد قاسم")
  const filteredApprovedStudents = useMemo(() => {
    const query = normalizeStudentName(studentSearch);
    if (!query) return approvedStudents;
    const tokens = query.split(' ').filter(Boolean);
    return approvedStudents.filter((std) => {
      const normName = normalizeStudentName(std.name);
      if (normName.includes(query)) return true;
      return tokens.every((tok) => normName.includes(tok));
    });
  }, [approvedStudents, studentSearch]);

  const getSchoolName = (id) =>
    schools.find((s) => s.id === id)?.name || 'غير محدد';
  const getStageName = (id) =>
    stages.find((st) => st.id === id)?.name || 'غير محدد';

  const handleAddSchool = () => {
    if (!schoolName.trim()) return;
    const created = addSchool({ name: schoolName, city: schoolCity || 'العراق' });
    setSelectedSchoolId(created.id);
    setSchoolName('');
    setSchoolCity('');
  };

  const handleAddStage = () => {
    if (!activeSchoolId || !stageName.trim()) return;
    const created = addStage({ schoolId: activeSchoolId, name: stageName });
    setSelectedStageId(created.id);
    setStageName('');
  };

  const handleAddSubject = () => {
    if (
      !activeSchoolId ||
      !activeStageId ||
      !subjectName.trim() ||
      !teacherUser.trim() ||
      !teacherPass.trim()
    ) {
      Alert.alert(
        'تنبيه',
        'يرجى إدخال اسم المادة واسم المستخدم وكلمة المرور للأستاذ.'
      );
      return;
    }
    addSubject({
      schoolId: activeSchoolId,
      stageId: activeStageId,
      name: `${subjectName.trim()} ${subjectIcon}`,
      icon: subjectIcon,
      teacherName: teacherName.trim() || 'أستاذ المادة',
      teacherUsername: teacherUser.trim(),
      teacherPassword: teacherPass.trim(),
    });
    setSubjectName('');
    setTeacherName('');
    setTeacherUser('');
    setTeacherPass('123');
  };

  const executeConfirmDelete = () => {
    if (!confirmDelete) return;
    if (confirmDelete.type === 'school') {
      deleteSchool(confirmDelete.id);
    } else if (confirmDelete.type === 'stage') {
      deleteStage(confirmDelete.id);
    } else if (confirmDelete.type === 'subject') {
      deleteSubject(confirmDelete.id);
    } else if (confirmDelete.type === 'student') {
      deleteStudent(confirmDelete.id);
    }
    setConfirmDelete(null);
  };

  const handleSaveApiKey = () => {
    setGeminiApiKey(apiKeyInput);
    setSettingsSavedMsg('✅ تم حفظ مفتاح Gemini AI ومزامنته مع جميع الأجهزة!');
    setTimeout(() => setSettingsSavedMsg(''), 3000);
  };

  return (
    <View style={[styles.container, { backgroundColor: C.bg }]}>
      {/* الهيدر العلوي */}
      <View
        style={[
          styles.header,
          { backgroundColor: C.headerBg, borderBottomColor: C.border },
        ]}
      >
        <View style={styles.headerRight}>
          <View style={styles.shieldBox}>
            <Ionicons name="shield-checkmark" size={22} color="#0f172a" />
          </View>
          <Text
            style={[
              styles.headerTitle,
              { color: C.text, fontSize: sf(16, fontScale) },
            ]}
          >
            لوحة الإدارة
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => {
              setApiKeyInput(getGeminiApiKey());
              setShowSettingsModal(true);
            }}
            style={[
              styles.aiBtn,
              {
                backgroundColor: C.badgeIndigoBg,
                borderColor: C.accentIndigo,
              },
            ]}
          >
            <Ionicons name="settings-outline" size={14} color={C.badgeIndigoText} />
            <Text
              style={{
                color: C.badgeIndigoText,
                fontSize: sf(11, fontScale),
                fontWeight: '800',
              }}
            >
              الربط والـ AI
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onToggleTheme}
            style={[styles.iconBtn, { backgroundColor: C.bgCardAlt }]}
          >
            <Ionicons
              name={C.isLight ? 'moon' : 'sunny'}
              size={17}
              color={C.isLight ? C.accentIndigo : '#fbbf24'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onLogout}
            style={[styles.iconBtn, { backgroundColor: C.badgeRoseBg }]}
          >
            <Ionicons name="log-out-outline" size={18} color={C.accentRose} />
          </TouchableOpacity>
        </View>
      </View>

      {/* التبويبات الرئيسية */}
      <View
        style={[
          styles.tabsBar,
          { backgroundColor: C.headerBg, borderBottomColor: C.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => setActiveTab('schools')}
          style={[
            styles.topTab,
            activeTab === 'schools' && { backgroundColor: C.accentAmber },
          ]}
        >
          <Ionicons
            name="business-outline"
            size={16}
            color={activeTab === 'schools' ? '#0f172a' : C.textSecondary}
          />
          <Text
            style={{
              color: activeTab === 'schools' ? '#0f172a' : C.textSecondary,
              fontSize: sf(12.5, fontScale),
              fontWeight: '900',
            }}
          >
            المدارس والمواد
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('requests')}
          style={[
            styles.topTab,
            activeTab === 'requests' && { backgroundColor: C.accentIndigo },
          ]}
        >
          <Ionicons
            name="people-outline"
            size={16}
            color={activeTab === 'requests' ? '#ffffff' : C.textSecondary}
          />
          <Text
            style={{
              color: activeTab === 'requests' ? '#ffffff' : C.textSecondary,
              fontSize: sf(12.5, fontScale),
              fontWeight: '900',
            }}
          >
            طلبات الطلاب
          </Text>
          {pendingStudents.length > 0 && (
            <View style={styles.badgeRed}>
              <Text style={styles.badgeRedText}>{pendingStudents.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* محتوى التبويب */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {activeTab === 'schools' ? (
          <View style={styles.sectionGap}>
            {/* 1. المدارس */}
            <View
              style={[
                styles.card,
                { backgroundColor: C.bgCard, borderColor: C.border },
              ]}
            >
              <Text
                style={[
                  styles.sectionTitle,
                  { color: C.text, fontSize: sf(14.5, fontScale) },
                ]}
              >
                🏫 المدارس المسجلة ({schools.length})
              </Text>

              <View style={styles.chipList}>
                {schools.map((sch) => {
                  const active = sch.id === activeSchoolId;
                  return (
                    <View
                      key={sch.id}
                      style={[
                        styles.schoolChip,
                        {
                          backgroundColor: active ? C.badgeAmberBg : C.bgCardAlt,
                          borderColor: active ? C.accentAmber : C.border,
                        },
                      ]}
                    >
                      <TouchableOpacity
                        onPress={() => setSelectedSchoolId(sch.id)}
                        style={{ flex: 1 }}
                      >
                        <Text
                          style={{
                            color: active ? C.badgeAmberText : C.text,
                            fontSize: sf(13, fontScale),
                            fontWeight: '800',
                            textAlign: 'right',
                          }}
                        >
                          {sch.name}
                        </Text>
                        <Text
                          style={{
                            color: C.textMuted,
                            fontSize: sf(11, fontScale),
                            textAlign: 'right',
                          }}
                        >
                          📍 {sch.city}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() =>
                          setConfirmDelete({
                            type: 'school',
                            id: sch.id,
                            name: sch.name,
                          })
                        }
                        style={[
                          styles.smallTrashBtn,
                          { backgroundColor: C.badgeRoseBg },
                        ]}
                      >
                        <Ionicons name="trash-outline" size={15} color={C.accentRose} />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>

              <View style={styles.formRow}>
                <TextInput
                  value={schoolName}
                  onChangeText={setSchoolName}
                  placeholder="اسم مدرسة جديدة..."
                  placeholderTextColor={C.textMuted}
                  textAlign="right"
                  style={[
                    styles.inputBox,
                    {
                      flex: 1.4,
                      backgroundColor: C.bgInput,
                      borderColor: C.borderStrong,
                      color: C.text,
                      fontSize: sf(13, fontScale),
                    },
                  ]}
                />
                <TextInput
                  value={schoolCity}
                  onChangeText={setSchoolCity}
                  placeholder="المدينة"
                  placeholderTextColor={C.textMuted}
                  textAlign="right"
                  style={[
                    styles.inputBox,
                    {
                      flex: 0.9,
                      backgroundColor: C.bgInput,
                      borderColor: C.borderStrong,
                      color: C.text,
                      fontSize: sf(13, fontScale),
                    },
                  ]}
                />
              </View>
              <TouchableOpacity
                onPress={handleAddSchool}
                style={[styles.primaryBtn, { backgroundColor: C.accentAmber }]}
              >
                <Ionicons name="add-circle" size={18} color="#0f172a" />
                <Text
                  style={{
                    color: '#0f172a',
                    fontSize: sf(13, fontScale),
                    fontWeight: '900',
                  }}
                >
                  إضافة مدرسة
                </Text>
              </TouchableOpacity>
            </View>

            {/* 2. المراحل الدراسية للمدرسة المحددة */}
            {!!activeSchoolId && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                ]}
              >
                <Text
                  style={[
                    styles.sectionTitle,
                    { color: C.text, fontSize: sf(14.5, fontScale) },
                  ]}
                >
                  🎓 المراحل الدراسية — {getSchoolName(activeSchoolId)}
                </Text>

                <View style={styles.stageChipsWrap}>
                  {schoolStages.map((st) => {
                    const active = st.id === activeStageId;
                    return (
                      <View
                        key={st.id}
                        style={[
                          styles.stageChip,
                          {
                            backgroundColor: active
                              ? C.badgeIndigoBg
                              : C.bgCardAlt,
                            borderColor: active ? C.accentIndigo : C.border,
                          },
                        ]}
                      >
                        <TouchableOpacity
                          onPress={() => setSelectedStageId(st.id)}
                        >
                          <Text
                            style={{
                              color: active ? C.badgeIndigoText : C.text,
                              fontSize: sf(12.5, fontScale),
                              fontWeight: '800',
                            }}
                          >
                            {st.name}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() =>
                            setConfirmDelete({
                              type: 'stage',
                              id: st.id,
                              name: st.name,
                            })
                          }
                        >
                          <Ionicons
                            name="close-circle"
                            size={17}
                            color={C.accentRose}
                          />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>

                <View style={styles.formRow}>
                  <TouchableOpacity
                    onPress={handleAddStage}
                    style={[
                      styles.inlineAddBtn,
                      { backgroundColor: C.accentIndigo },
                    ]}
                  >
                    <Ionicons name="add" size={20} color="#ffffff" />
                  </TouchableOpacity>
                  <TextInput
                    value={stageName}
                    onChangeText={setStageName}
                    placeholder="إضافة مرحلة (مثال: الصف الرابع الابتدائي)"
                    placeholderTextColor={C.textMuted}
                    textAlign="right"
                    style={[
                      styles.inputBox,
                      {
                        flex: 1,
                        backgroundColor: C.bgInput,
                        borderColor: C.borderStrong,
                        color: C.text,
                        fontSize: sf(13, fontScale),
                      },
                    ]}
                  />
                </View>
              </View>
            )}

            {/* 3. المواد والأساتذة */}
            {!!activeStageId && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                ]}
              >
                <Text
                  style={[
                    styles.sectionTitle,
                    { color: C.text, fontSize: sf(14.5, fontScale) },
                  ]}
                >
                  👨‍🏫 المواد والأساتذة — {getStageName(activeStageId)}
                </Text>

                {stageSubjects.length === 0 ? (
                  <Text
                    style={{
                      color: C.textMuted,
                      fontSize: sf(12.5, fontScale),
                      textAlign: 'center',
                      paddingVertical: 12,
                    }}
                  >
                    لا توجد مواد مضافة لهذه المرحلة بعد.
                  </Text>
                ) : (
                  <View style={{ gap: 8 }}>
                    {stageSubjects.map((sub) => (
                      <View
                        key={sub.id}
                        style={[
                          styles.teacherRow,
                          {
                            backgroundColor: C.bgCardAlt,
                            borderColor: C.border,
                          },
                        ]}
                      >
                        <TouchableOpacity
                          onPress={() =>
                            setConfirmDelete({
                              type: 'subject',
                              id: sub.id,
                              name: sub.teacherName,
                              schoolName: getSchoolName(sub.schoolId),
                              subjectName: sub.name,
                            })
                          }
                          style={[
                            styles.smallTrashBtn,
                            { backgroundColor: C.badgeRoseBg },
                          ]}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={16}
                            color={C.accentRose}
                          />
                        </TouchableOpacity>

                        <View style={{ flex: 1, alignItems: 'flex-end', gap: 2 }}>
                          <Text
                            style={{
                              color: C.text,
                              fontSize: sf(13.5, fontScale),
                              fontWeight: '900',
                            }}
                          >
                            {sub.name}
                          </Text>
                          <Text
                            style={{
                              color: C.accentAmber,
                              fontSize: sf(12, fontScale),
                              fontWeight: '700',
                            }}
                          >
                            👨‍🏫 {sub.teacherName}
                          </Text>
                          <Text
                            style={{
                              color: C.textMuted,
                              fontSize: sf(11, fontScale),
                            }}
                          >
                            🔑 {sub.teacherUsername}  •  🔒 {sub.teacherPassword}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {/* إضافة مادة وأستاذ جديد */}
                <View
                  style={[
                    styles.addSubBox,
                    { backgroundColor: C.bgCardAlt, borderColor: C.border },
                  ]}
                >
                  <Text
                    style={{
                      color: C.textSecondary,
                      fontSize: sf(12.5, fontScale),
                      fontWeight: '800',
                      textAlign: 'right',
                    }}
                  >
                    ➕ إضافة مادة وحساب أستاذ جديد
                  </Text>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6, flexDirection: 'row-reverse' }}
                  >
                    {SUBJECT_ICONS.map((ic) => (
                      <TouchableOpacity
                        key={ic}
                        onPress={() => setSubjectIcon(ic)}
                        style={[
                          styles.emojiPickBtn,
                          {
                            backgroundColor:
                              subjectIcon === ic ? C.accentEmerald : C.bgCard,
                            borderColor:
                              subjectIcon === ic ? C.accentEmerald : C.border,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 18 }}>{ic}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <View style={styles.formRow}>
                    <TextInput
                      value={teacherName}
                      onChangeText={setTeacherName}
                      placeholder="اسم الأستاذ"
                      placeholderTextColor={C.textMuted}
                      textAlign="right"
                      style={[
                        styles.inputBox,
                        {
                          flex: 1,
                          backgroundColor: C.bgInput,
                          borderColor: C.borderStrong,
                          color: C.text,
                          fontSize: sf(13, fontScale),
                        },
                      ]}
                    />
                    <TextInput
                      value={subjectName}
                      onChangeText={setSubjectName}
                      placeholder="اسم المادة"
                      placeholderTextColor={C.textMuted}
                      textAlign="right"
                      style={[
                        styles.inputBox,
                        {
                          flex: 1,
                          backgroundColor: C.bgInput,
                          borderColor: C.borderStrong,
                          color: C.text,
                          fontSize: sf(13, fontScale),
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.formRow}>
                    <TextInput
                      value={teacherPass}
                      onChangeText={setTeacherPass}
                      placeholder="كلمة المرور"
                      placeholderTextColor={C.textMuted}
                      autoCapitalize="none"
                      textAlign="right"
                      style={[
                        styles.inputBox,
                        {
                          flex: 1,
                          backgroundColor: C.bgInput,
                          borderColor: C.borderStrong,
                          color: C.text,
                          fontSize: sf(13, fontScale),
                        },
                      ]}
                    />
                    <TextInput
                      value={teacherUser}
                      onChangeText={setTeacherUser}
                      placeholder="اسم المستخدم"
                      placeholderTextColor={C.textMuted}
                      autoCapitalize="none"
                      textAlign="right"
                      style={[
                        styles.inputBox,
                        {
                          flex: 1,
                          backgroundColor: C.bgInput,
                          borderColor: C.borderStrong,
                          color: C.text,
                          fontSize: sf(13, fontScale),
                        },
                      ]}
                    />
                  </View>

                  <TouchableOpacity
                    onPress={handleAddSubject}
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: C.accentEmerald },
                    ]}
                  >
                    <Ionicons name="person-add" size={17} color="#ffffff" />
                    <Text
                      style={{
                        color: '#ffffff',
                        fontSize: sf(13, fontScale),
                        fontWeight: '900',
                      }}
                    >
                      حفظ المادة وحساب الأستاذ
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        ) : (
          /* تبويب طلبات الطلاب والطلاب المقبولين */
          <View style={styles.sectionGap}>
            {/* الطلبات المعلقة */}
            <View
              style={[
                styles.card,
                { backgroundColor: C.bgCard, borderColor: C.border },
              ]}
            >
              {pendingStudents.length === 0 ? (
                <View style={styles.emptyPendingBox}>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={34}
                    color={C.accentEmerald}
                  />
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(14, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    لا توجد طلبات انضمام معلقة حالياً!
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  <Text
                    style={[
                      styles.sectionTitle,
                      { color: C.text, fontSize: sf(14.5, fontScale) },
                    ]}
                  >
                    ⏳ طلبات الانضمام المعلقة ({pendingStudents.length})
                  </Text>
                  {pendingStudents.map((std) => (
                    <View
                      key={std.id}
                      style={[
                        styles.studentCard,
                        { backgroundColor: C.bgCardAlt, borderColor: C.border },
                      ]}
                    >
                      <View style={styles.studentTopRow}>
                        <AvatarBadge
                          avatar={std.avatar}
                          size={40}
                          bgColor={
                            COLOR_THEMES[std.profileColor]?.primary ||
                            C.accentIndigo
                          }
                        />
                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                          <Text
                            style={{
                              color: C.text,
                              fontSize: sf(14, fontScale),
                              fontWeight: '900',
                            }}
                          >
                            {std.name}
                          </Text>
                          <Text
                            style={{
                              color: C.textMuted,
                              fontSize: sf(11.5, fontScale),
                            }}
                          >
                            {getSchoolName(std.schoolId)} •{' '}
                            {getStageName(std.stageId)}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.formRow}>
                        <TouchableOpacity
                          onPress={() =>
                            updateStudentJoinStatus(std.id, 'rejected')
                          }
                          style={[
                            styles.actionSmallBtn,
                            { backgroundColor: C.badgeRoseBg },
                          ]}
                        >
                          <Text
                            style={{
                              color: C.badgeRoseText,
                              fontSize: sf(12.5, fontScale),
                              fontWeight: '900',
                            }}
                          >
                            ✕ رفض
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() =>
                            updateStudentJoinStatus(std.id, 'approved')
                          }
                          style={[
                            styles.actionSmallBtn,
                            { backgroundColor: C.accentEmerald },
                          ]}
                        >
                          <Text
                            style={{
                              color: '#ffffff',
                              fontSize: sf(12.5, fontScale),
                              fontWeight: '900',
                            }}
                          >
                            ✓ قبول الطالب
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* خانة البحث الذكي عن أسماء الطلاب (أسفل صندوق الطلبات مباشرة) */}
            <View
              style={[
                styles.searchRow,
                { backgroundColor: C.bgCard, borderColor: C.borderStrong },
              ]}
            >
              {!!studentSearch && (
                <TouchableOpacity onPress={() => setStudentSearch('')}>
                  <Ionicons name="close-circle" size={18} color={C.textMuted} />
                </TouchableOpacity>
              )}
              <TextInput
                value={studentSearch}
                onChangeText={setStudentSearch}
                placeholder="ابحث عن اسم الطالب (مثال: قاسم)..."
                placeholderTextColor={C.textMuted}
                textAlign="right"
                style={[
                  styles.searchInput,
                  { color: C.text, fontSize: sf(13.5, fontScale) },
                ]}
              />
              <Ionicons name="search" size={18} color={C.accentIndigo} />
            </View>

            {/* قائمة الطلاب المقبولين + زر الحذف المؤقت */}
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  color: C.text,
                  fontSize: sf(13.5, fontScale),
                  fontWeight: '900',
                  textAlign: 'right',
                }}
              >
                ✅ الطلاب المقبولون في المدارس ({filteredApprovedStudents.length})
              </Text>

              {filteredApprovedStudents.length === 0 ? (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: C.bgCard, borderColor: C.border },
                  ]}
                >
                  <Text
                    style={{
                      color: C.textMuted,
                      fontSize: sf(13, fontScale),
                      textAlign: 'center',
                    }}
                  >
                    لا يوجد طالب مطابق لاسم البحث.
                  </Text>
                </View>
              ) : (
                filteredApprovedStudents.map((std) => (
                  <View
                    key={std.id}
                    style={[
                      styles.approvedStudentRow,
                      { backgroundColor: C.bgCard, borderColor: C.border },
                    ]}
                  >
                    <View style={styles.approvedLeft}>
                      <TouchableOpacity
                        onPress={() =>
                          setConfirmDelete({
                            type: 'student',
                            id: std.id,
                            name: std.name,
                          })
                        }
                        style={[
                          styles.smallTrashBtn,
                          { backgroundColor: C.badgeRoseBg },
                        ]}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={15}
                          color={C.accentRose}
                        />
                      </TouchableOpacity>
                      <View
                        style={[
                          styles.ptsBadge,
                          { backgroundColor: C.badgeAmberBg },
                        ]}
                      >
                        <Text
                          style={{
                            color: C.badgeAmberText,
                            fontSize: sf(11.5, fontScale),
                            fontWeight: '900',
                          }}
                        >
                          💎 {std.points || 0} نقطة
                        </Text>
                      </View>
                    </View>

                    <View style={styles.approvedRight}>
                      <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Text
                          style={{
                            color: C.text,
                            fontSize: sf(13.5, fontScale),
                            fontWeight: '900',
                          }}
                          numberOfLines={1}
                        >
                          {std.name}
                        </Text>
                        <Text
                          style={{
                            color: C.textMuted,
                            fontSize: sf(11, fontScale),
                          }}
                          numberOfLines={1}
                        >
                          {getSchoolName(std.schoolId)} •{' '}
                          {getStageName(std.stageId)}
                        </Text>
                      </View>
                      <AvatarBadge
                        avatar={std.avatar}
                        size={38}
                        bgColor={
                          COLOR_THEMES[std.profileColor]?.primary ||
                          C.accentIndigo
                        }
                      />
                    </View>
                  </View>
                ))
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {/* نافذة تأكيد الحذف (الأستاذ: الاسم والمدرسة فقط + حذف / إلغاء) */}
      <Modal
        visible={!!confirmDelete}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDelete(null)}
      >
        <TouchableOpacity
          style={[styles.modalOverlay, { backgroundColor: C.bgOverlay }]}
          activeOpacity={1}
          onPress={() => setConfirmDelete(null)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.confirmCard,
              { backgroundColor: C.bgCard, borderColor: C.borderStrong },
            ]}
          >
            <View
              style={[
                styles.confirmIconBox,
                { backgroundColor: C.badgeRoseBg },
              ]}
            >
              <Ionicons name="trash-outline" size={26} color={C.accentRose} />
            </View>

            <Text
              style={{
                color: C.text,
                fontSize: sf(15, fontScale),
                fontWeight: '900',
                textAlign: 'center',
              }}
            >
              {confirmDelete?.type === 'school'
                ? 'هل تريد حقاً حذف هذه المدرسة؟'
                : confirmDelete?.type === 'stage'
                ? 'هل تريد حقاً حذف هذه المرحلة؟'
                : confirmDelete?.type === 'student'
                ? 'هل تريد حقاً حذف هذا الطالب؟'
                : 'هل تريد حقاً حذف الأستاذ؟'}
            </Text>

            {confirmDelete?.type === 'subject' ? (
              <View
                style={[
                  styles.teacherDetailBox,
                  { backgroundColor: C.bgCardAlt, borderColor: C.border },
                ]}
              >
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(13, fontScale),
                    fontWeight: '800',
                    textAlign: 'right',
                  }}
                >
                  👨‍🏫 الأستاذ:{' '}
                  <Text style={{ color: C.accentAmber }}>
                    {confirmDelete.name}
                  </Text>
                </Text>
                <Text
                  style={{
                    color: C.textSecondary,
                    fontSize: sf(13, fontScale),
                    fontWeight: '800',
                    textAlign: 'right',
                  }}
                >
                  🏫 المدرسة:{' '}
                  <Text style={{ color: C.accentEmerald }}>
                    {confirmDelete.schoolName}
                  </Text>
                </Text>
              </View>
            ) : (
              <Text
                style={{
                  color: C.accentAmber,
                  fontSize: sf(13.5, fontScale),
                  fontWeight: '800',
                  textAlign: 'center',
                }}
              >
                ({confirmDelete?.name})
              </Text>
            )}

            <View style={styles.formRow}>
              <TouchableOpacity
                onPress={() => setConfirmDelete(null)}
                style={[
                  styles.modalBtn,
                  { backgroundColor: C.bgCardAlt, borderColor: C.border },
                ]}
              >
                <Text
                  style={{
                    color: C.textSecondary,
                    fontSize: sf(13.5, fontScale),
                    fontWeight: '800',
                  }}
                >
                  إلغاء
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={executeConfirmDelete}
                style={[styles.modalBtn, { backgroundColor: C.accentRose }]}
              >
                <Text
                  style={{
                    color: '#ffffff',
                    fontSize: sf(13.5, fontScale),
                    fontWeight: '900',
                  }}
                >
                  حذف
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* نافذة إعدادات الربط والـ AI */}
      <Modal
        visible={showSettingsModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSettingsModal(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: C.bgOverlay }]}>
          <View
            style={[
              styles.settingsCard,
              { backgroundColor: C.bgCard, borderColor: C.borderStrong },
            ]}
          >
            <View style={styles.settingsHeader}>
              <TouchableOpacity onPress={() => setShowSettingsModal(false)}>
                <Ionicons name="close" size={22} color={C.textMuted} />
              </TouchableOpacity>
              <Text
                style={{
                  color: C.text,
                  fontSize: sf(15.5, fontScale),
                  fontWeight: '900',
                }}
              >
                ⚙️ إعدادات الربط والذكاء الاصطناعي
              </Text>
            </View>

            <View
              style={[
                styles.statusBox,
                {
                  backgroundColor: syncStatus.isCloudSyncActive
                    ? C.badgeEmeraldBg
                    : C.badgeAmberBg,
                },
              ]}
            >
              <Ionicons
                name={syncStatus.isCloudSyncActive ? 'cloud-done' : 'cloud-offline'}
                size={18}
                color={
                  syncStatus.isCloudSyncActive
                    ? C.badgeEmeraldText
                    : C.badgeAmberText
                }
              />
              <Text
                style={{
                  color: syncStatus.isCloudSyncActive
                    ? C.badgeEmeraldText
                    : C.badgeAmberText,
                  fontSize: sf(12.5, fontScale),
                  fontWeight: '800',
                }}
              >
                {syncStatus.isCloudSyncActive
                  ? 'متصل بسحابة Firebase بالوقت الفعلي (متزامن مع الويب)'
                  : 'وضع العمل المحلي (يتزامن فور عودة الإنترنت)'}
              </Text>
            </View>

            <Text
              style={{
                color: C.textSecondary,
                fontSize: sf(12.5, fontScale),
                fontWeight: '800',
                textAlign: 'right',
              }}
            >
              مفتاح Gemini API (للمساعد الذكي والصوت الفصيح وتحليل الدروس)
            </Text>
            <TextInput
              value={apiKeyInput}
              onChangeText={setApiKeyInput}
              placeholder="AIzaSy..."
              placeholderTextColor={C.textMuted}
              autoCapitalize="none"
              style={[
                styles.inputBox,
                {
                  backgroundColor: C.bgInput,
                  borderColor: C.borderStrong,
                  color: C.text,
                  fontSize: sf(13, fontScale),
                  textAlign: 'left',
                },
              ]}
            />

            {!!settingsSavedMsg && (
              <Text
                style={{
                  color: C.accentEmerald,
                  fontSize: sf(12, fontScale),
                  fontWeight: '800',
                  textAlign: 'center',
                }}
              >
                {settingsSavedMsg}
              </Text>
            )}

            <TouchableOpacity
              onPress={handleSaveApiKey}
              style={[styles.primaryBtn, { backgroundColor: C.accentIndigo }]}
            >
              <Ionicons name="save-outline" size={18} color="#ffffff" />
              <Text
                style={{
                  color: '#ffffff',
                  fontSize: sf(13.5, fontScale),
                  fontWeight: '900',
                }}
              >
                حفظ ومزامنة مفتاح الذكاء الاصطناعي
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                Alert.alert(
                  'إعادة ضبط البيانات التجريبية',
                  'هل أنت متأكد؟ سيتم استرجاع المدارس والدروس الافتراضية.',
                  [
                    { text: 'إلغاء', style: 'cancel' },
                    {
                      text: 'نعم، إعادة ضبط',
                      style: 'destructive',
                      onPress: () => {
                        resetDemoDatabase();
                        setShowSettingsModal(false);
                      },
                    },
                  ]
                );
              }}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: C.badgeRoseBg,
                  borderWidth: 1,
                  borderColor: C.accentRose,
                },
              ]}
            >
              <Ionicons name="refresh" size={17} color={C.accentRose} />
              <Text
                style={{
                  color: C.badgeRoseText,
                  fontSize: sf(12.5, fontScale),
                  fontWeight: '800',
                }}
              >
                إعادة ضبط البيانات الافتراضية
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerRight: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  shieldBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#f59e0b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontWeight: '900' },
  headerActions: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 7,
  },
  aiBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
  },
  iconBtn: {
    width: 35,
    height: 35,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsBar: {
    flexDirection: 'row-reverse',
    padding: 10,
    gap: 8,
    borderBottomWidth: 1,
  },
  topTab: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
  },
  badgeRed: {
    backgroundColor: '#FF375F',
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRedText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  scrollContent: {
    padding: 16,
    paddingBottom: 30,
  },
  sectionGap: { gap: 14 },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 11,
    ...APPLE_CARD_SHADOW,
  },
  sectionTitle: {
    fontWeight: '900',
    textAlign: 'right',
  },
  chipList: { gap: 8 },
  schoolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  stageChipsWrap: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
  },
  stageChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  formRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  inputBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontWeight: '600',
  },
  inlineAddBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 13,
  },
  smallTrashBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teacherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  addSubBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 10,
    marginTop: 4,
  },
  emojiPickBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPendingBox: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 6,
  },
  studentCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  studentTopRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  actionSmallBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 8,
    fontWeight: '700',
  },
  approvedStudentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    padding: 11,
    borderRadius: 16,
    borderWidth: 1,
  },
  approvedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  approvedRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
  },
  ptsBadge: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  confirmIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  teacherDetailBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  settingsCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
  },
});
