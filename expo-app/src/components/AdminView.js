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
  updateSubject,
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
  theme = 'light',
  onToggleTheme,
  fontScale = DEFAULT_FONT_SCALE,
}) {
  const C = getThemePalette(theme);
  const [activeTab, setActiveTab] = useState('schools'); // 'schools' | 'students'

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
  const [teacherPass, setTeacherPass] = useState('');

  // تعديل بيانات الأستاذ والمادة (مباشرة داخل البطاقة)
  const [editingSubjectId, setEditingSubjectId] = useState(null);
  const [editSubName, setEditSubName] = useState('');
  const [editSubTeacher, setEditSubTeacher] = useState('');
  const [editSubUser, setEditSubUser] = useState('');
  const [editSubPass, setEditSubPass] = useState('');

  const [studentSearch, setStudentSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(getGeminiApiKey());
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  const syncStatus = getSyncStatus();

  const schools = dbState?.schools || [];
  const stages = dbState?.stages || [];
  const subjects = dbState?.subjects || [];
  const students = dbState?.students || [];

  const activeSchoolId = schools.some((s) => s.id === selectedSchoolId)
    ? selectedSchoolId
    : schools[0]?.id || '';

  const schoolStages = stages.filter((st) => st.schoolId === activeSchoolId);
  const activeStageId = schoolStages.some((st) => st.id === selectedStageId)
    ? selectedStageId
    : schoolStages[0]?.id || '';

  const stageSubjects = subjects.filter((sub) => sub.stageId === activeStageId);

  const pendingStudents = students.filter((s) => s.status === 'pending');
  const approvedStudents = students.filter((s) => s.status === 'approved');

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
      Alert.alert('تنبيه', 'أدخل المادة واليوزر والرمز.');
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
    setTeacherPass('');
  };

  const startEditSubject = (sub) => {
    setEditingSubjectId(sub.id);
    setEditSubName(sub.name || '');
    setEditSubTeacher(sub.teacherName || '');
    setEditSubUser(sub.teacherUsername || '');
    setEditSubPass(sub.teacherPassword || '');
  };

  const handleSaveEditSubject = () => {
    if (!editingSubjectId) return;
    const res = updateSubject(editingSubjectId, {
      name: editSubName,
      teacherName: editSubTeacher,
      teacherUsername: editSubUser,
      teacherPassword: editSubPass,
    });
    if (res?.error) {
      Alert.alert('تنبيه', res.error);
      return;
    }
    setEditingSubjectId(null);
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
    setSettingsSavedMsg('تم الحفظ ✓');
    setTimeout(() => setSettingsSavedMsg(''), 2500);
  };

  return (
    <View style={[styles.container, { backgroundColor: C.bg }]}>
      {/* هيدر كلاسيكي مرتب */}
      <View
        style={[
          styles.header,
          { backgroundColor: C.headerBg, borderBottomColor: C.border },
        ]}
      >
        <View style={styles.headerRight}>
          <View style={[styles.shieldBox, { backgroundColor: C.accentAmber }]}>
            <Ionicons name="shield-checkmark" size={19} color="#FFFFFF" />
          </View>
          <Text
            style={[
              styles.headerTitle,
              { color: C.text, fontSize: sf(16, fontScale) },
            ]}
          >
            الإدارة
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => {
              setApiKeyInput(getGeminiApiKey());
              setShowSettingsModal(true);
            }}
            style={[styles.iconBtn, { backgroundColor: C.bgCardAlt }]}
          >
            <Ionicons name="settings-outline" size={18} color={C.accentIndigo} />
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

      {/* شريط التبويب */}
      <View
        style={[
          styles.segmentedWrap,
          { backgroundColor: C.headerBg, borderBottomColor: C.border },
        ]}
      >
        <View
          style={[
            styles.segmentedTrack,
            { backgroundColor: C.bgCardAlt, borderColor: C.border },
          ]}
        >
          <TouchableOpacity
            onPress={() => setActiveTab('schools')}
            style={[
              styles.segBtn,
              activeTab === 'schools' && [
                { backgroundColor: C.bgCard },
                APPLE_SOFT_SHADOW,
              ],
            ]}
          >
            <Ionicons
              name="business-outline"
              size={15}
              color={activeTab === 'schools' ? C.accentAmber : C.textSecondary}
            />
            <Text
              style={{
                color: activeTab === 'schools' ? C.text : C.textSecondary,
                fontSize: sf(13, fontScale),
                fontWeight: '800',
              }}
            >
              المدارس
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('students')}
            style={[
              styles.segBtn,
              activeTab === 'students' && [
                { backgroundColor: C.bgCard },
                APPLE_SOFT_SHADOW,
              ],
            ]}
          >
            <Ionicons
              name="people-outline"
              size={15}
              color={activeTab === 'students' ? C.accentIndigo : C.textSecondary}
            />
            <Text
              style={{
                color: activeTab === 'students' ? C.text : C.textSecondary,
                fontSize: sf(13, fontScale),
                fontWeight: '800',
              }}
            >
              الطلاب
            </Text>
            {pendingStudents.length > 0 && (
              <View style={styles.badgeRed}>
                <Text style={styles.badgeRedText}>{pendingStudents.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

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
              <View style={styles.cardTitleWrap}>
                <Text
                  style={{
                    color: C.textMuted,
                    fontSize: sf(12, fontScale),
                    fontWeight: '700',
                  }}
                >
                  ({schools.length})
                </Text>
                <Text
                  style={[
                    styles.sectionTitle,
                    { color: C.text, fontSize: sf(14.5, fontScale) },
                  ]}
                >
                  المدارس
                </Text>
              </View>

              <View style={styles.chipsWrap}>
                {schools.map((sch) => {
                  const active = sch.id === activeSchoolId;
                  return (
                    <View
                      key={sch.id}
                      style={[
                        styles.classicChip,
                        {
                          backgroundColor: active ? C.badgeAmberBg : C.bgCardAlt,
                          borderColor: active ? C.accentAmber : C.border,
                        },
                      ]}
                    >
                      <TouchableOpacity
                        onPress={() => setSelectedSchoolId(sch.id)}
                      >
                        <Text
                          style={{
                            color: active ? C.badgeAmberText : C.text,
                            fontSize: sf(12.5, fontScale),
                            fontWeight: active ? '800' : '600',
                          }}
                        >
                          {sch.name}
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
                        hitSlop={6}
                      >
                        <Ionicons
                          name="close-circle"
                          size={16}
                          color={C.accentRose}
                        />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>

              <View style={styles.formRow}>
                <TouchableOpacity
                  onPress={handleAddSchool}
                  style={[
                    styles.inlineAddBtn,
                    { backgroundColor: C.accentAmber },
                  ]}
                >
                  <Ionicons name="add" size={20} color="#FFFFFF" />
                </TouchableOpacity>
                <TextInput
                  value={schoolCity}
                  onChangeText={setSchoolCity}
                  placeholder="المدينة"
                  placeholderTextColor={C.textMuted}
                  textAlign="right"
                  style={[
                    styles.inputBox,
                    {
                      flex: 0.75,
                      backgroundColor: C.bgInput,
                      borderColor: C.borderStrong,
                      color: C.text,
                      fontSize: sf(13, fontScale),
                    },
                  ]}
                />
                <TextInput
                  value={schoolName}
                  onChangeText={setSchoolName}
                  placeholder="اسم المدرسة"
                  placeholderTextColor={C.textMuted}
                  textAlign="right"
                  style={[
                    styles.inputBox,
                    {
                      flex: 1.35,
                      backgroundColor: C.bgInput,
                      borderColor: C.borderStrong,
                      color: C.text,
                      fontSize: sf(13, fontScale),
                    },
                  ]}
                />
              </View>
            </View>

            {/* 2. المراحل */}
            {!!activeSchoolId && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                ]}
              >
                <View style={styles.cardTitleWrap}>
                  <Text
                    style={{
                      color: C.textMuted,
                      fontSize: sf(11.5, fontScale),
                      fontWeight: '600',
                    }}
                    numberOfLines={1}
                  >
                    {getSchoolName(activeSchoolId)}
                  </Text>
                  <Text
                    style={[
                      styles.sectionTitle,
                      { color: C.text, fontSize: sf(14.5, fontScale) },
                    ]}
                  >
                    المراحل
                  </Text>
                </View>

                {schoolStages.length > 0 && (
                  <View style={styles.chipsWrap}>
                    {schoolStages.map((st) => {
                      const active = st.id === activeStageId;
                      return (
                        <View
                          key={st.id}
                          style={[
                            styles.classicChip,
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
                                fontWeight: active ? '800' : '600',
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
                            hitSlop={6}
                          >
                            <Ionicons
                              name="close-circle"
                              size={16}
                              color={C.accentRose}
                            />
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                )}

                <View style={styles.formRow}>
                  <TouchableOpacity
                    onPress={handleAddStage}
                    style={[
                      styles.inlineAddBtn,
                      { backgroundColor: C.accentIndigo },
                    ]}
                  >
                    <Ionicons name="add" size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                  <TextInput
                    value={stageName}
                    onChangeText={setStageName}
                    placeholder="اسم المرحلة"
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
                <View style={styles.cardTitleWrap}>
                  <Text
                    style={{
                      color: C.textMuted,
                      fontSize: sf(11.5, fontScale),
                      fontWeight: '600',
                    }}
                    numberOfLines={1}
                  >
                    {getStageName(activeStageId)}
                  </Text>
                  <Text
                    style={[
                      styles.sectionTitle,
                      { color: C.text, fontSize: sf(14.5, fontScale) },
                    ]}
                  >
                    الأساتذة
                  </Text>
                </View>

                {stageSubjects.length > 0 && (
                  <View style={{ gap: 8 }}>
                    {stageSubjects.map((sub) => {
                      const isEditing = editingSubjectId === sub.id;
                      if (isEditing) {
                        return (
                          <View
                            key={sub.id}
                            style={[
                              styles.teacherEditCard,
                              {
                                backgroundColor: C.bgCardAlt,
                                borderColor: C.accentIndigo,
                              },
                            ]}
                          >
                            <View style={styles.formRow}>
                              <TextInput
                                value={editSubTeacher}
                                onChangeText={setEditSubTeacher}
                                placeholder="الأستاذ"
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
                                value={editSubName}
                                onChangeText={setEditSubName}
                                placeholder="المادة"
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
                                value={editSubPass}
                                onChangeText={setEditSubPass}
                                placeholder="الرمز"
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
                                value={editSubUser}
                                onChangeText={setEditSubUser}
                                placeholder="اليوزر"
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
                            <View style={styles.formRow}>
                              <TouchableOpacity
                                onPress={() => setEditingSubjectId(null)}
                                style={[
                                  styles.actionSmallBtn,
                                  { backgroundColor: C.bgCard },
                                ]}
                              >
                                <Text
                                  style={{
                                    color: C.textSecondary,
                                    fontSize: sf(12.5, fontScale),
                                    fontWeight: '800',
                                  }}
                                >
                                  إلغاء
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={handleSaveEditSubject}
                                style={[
                                  styles.actionSmallBtn,
                                  { backgroundColor: C.accentIndigo },
                                ]}
                              >
                                <Text
                                  style={{
                                    color: '#FFFFFF',
                                    fontSize: sf(12.5, fontScale),
                                    fontWeight: '800',
                                  }}
                                >
                                  حفظ
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        );
                      }

                      return (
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
                          <View style={styles.teacherActionGroup}>
                            <TouchableOpacity
                              onPress={() =>
                                setConfirmDelete({
                                  type: 'subject',
                                  id: sub.id,
                                  name: sub.teacherName,
                                  schoolName: getSchoolName(sub.schoolId),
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

                            <TouchableOpacity
                              onPress={() => startEditSubject(sub)}
                              style={[
                                styles.smallTrashBtn,
                                { backgroundColor: C.badgeIndigoBg },
                              ]}
                            >
                              <Ionicons
                                name="create-outline"
                                size={15}
                                color={C.badgeIndigoText}
                              />
                            </TouchableOpacity>
                          </View>

                          <View
                            style={{ flex: 1, alignItems: 'flex-end', gap: 2 }}
                          >
                            <Text
                              style={{
                                color: C.text,
                                fontSize: sf(13.5, fontScale),
                                fontWeight: '800',
                              }}
                            >
                              {sub.name}
                            </Text>
                            <Text
                              style={{
                                color: C.textSecondary,
                                fontSize: sf(12, fontScale),
                                fontWeight: '600',
                              }}
                            >
                              {sub.teacherName} • {sub.teacherUsername} /{' '}
                              {sub.teacherPassword}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}

                <View style={[styles.dividerTop, { borderTopColor: C.border }]}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{
                      gap: 6,
                      flexDirection: 'row-reverse',
                    }}
                  >
                    {SUBJECT_ICONS.map((ic) => (
                      <TouchableOpacity
                        key={ic}
                        onPress={() => setSubjectIcon(ic)}
                        style={[
                          styles.emojiPickBtn,
                          {
                            backgroundColor:
                              subjectIcon === ic ? C.accentEmerald : C.bgCardAlt,
                            borderColor:
                              subjectIcon === ic ? C.accentEmerald : C.border,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 16 }}>{ic}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <View style={styles.formRow}>
                    <TextInput
                      value={teacherName}
                      onChangeText={setTeacherName}
                      placeholder="الأستاذ"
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
                      placeholder="المادة"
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
                      placeholder="الرمز"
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
                      placeholder="اليوزر"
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
                    <Ionicons name="add" size={17} color="#FFFFFF" />
                    <Text
                      style={{
                        color: '#FFFFFF',
                        fontSize: sf(13, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      إضافة أستاذ
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        ) : (
          /* تبويب الطلاب */
          <View style={styles.sectionGap}>
            {pendingStudents.length > 0 ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                ]}
              >
                <Text
                  style={[
                    styles.sectionTitle,
                    { color: C.text, fontSize: sf(14, fontScale) },
                  ]}
                >
                  الطلبات ({pendingStudents.length})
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
                        size={38}
                        bgColor={
                          COLOR_THEMES[std.profileColor]?.primary ||
                          C.accentIndigo
                        }
                      />
                      <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Text
                          style={{
                            color: C.text,
                            fontSize: sf(13.5, fontScale),
                            fontWeight: '800',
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
                            fontWeight: '800',
                          }}
                        >
                          رفض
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
                            color: '#FFFFFF',
                            fontSize: sf(12.5, fontScale),
                            fontWeight: '800',
                          }}
                        >
                          قبول
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View
                style={[
                  styles.compactNotice,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                ]}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={24}
                  color={C.accentEmerald}
                />
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(17, fontScale),
                    fontWeight: '900',
                  }}
                >
                  لا توجد طلبات
                </Text>
              </View>
            )}

            <View
              style={[
                styles.searchRow,
                { backgroundColor: C.bgCard, borderColor: C.border },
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
                placeholder="بحث عن طالب..."
                placeholderTextColor={C.textMuted}
                textAlign="right"
                style={[
                  styles.searchInput,
                  { color: C.text, fontSize: sf(13.5, fontScale) },
                ]}
              />
              <Ionicons name="search" size={18} color={C.accentIndigo} />
            </View>

            <View style={{ gap: 8 }}>
              <Text
                style={{
                  color: C.textSecondary,
                  fontSize: sf(12.5, fontScale),
                  fontWeight: '800',
                  textAlign: 'right',
                }}
              >
                الطلاب ({filteredApprovedStudents.length})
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
                      fontSize: sf(12.5, fontScale),
                      textAlign: 'center',
                    }}
                  >
                    لا توجد نتائج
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
                            fontWeight: '800',
                          }}
                        >
                          💎 {std.points || 0}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.approvedRight}>
                      <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Text
                          style={{
                            color: C.text,
                            fontSize: sf(13.5, fontScale),
                            fontWeight: '800',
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
                        size={36}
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

      {/* تأكيد الحذف (للأستاذ: الاسم والمدرسة فقط + حذف / إلغاء) */}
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
              <Ionicons name="trash-outline" size={24} color={C.accentRose} />
            </View>

            <Text
              style={{
                color: C.text,
                fontSize: sf(15, fontScale),
                fontWeight: '800',
                textAlign: 'center',
              }}
            >
              {confirmDelete?.type === 'school'
                ? 'حذف المدرسة؟'
                : confirmDelete?.type === 'stage'
                ? 'حذف المرحلة؟'
                : confirmDelete?.type === 'student'
                ? 'حذف الطالب؟'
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
                  الأستاذ:{' '}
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
                  المدرسة:{' '}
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
                  fontWeight: '700',
                  textAlign: 'center',
                }}
              >
                {confirmDelete?.name}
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
                    fontSize: sf(13, fontScale),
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
                    color: '#FFFFFF',
                    fontSize: sf(13, fontScale),
                    fontWeight: '800',
                  }}
                >
                  حذف
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* الإعدادات */}
      <Modal
        visible={showSettingsModal}
        transparent
        animationType="fade"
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
                <Ionicons name="close" size={21} color={C.textMuted} />
              </TouchableOpacity>
              <Text
                style={{
                  color: C.text,
                  fontSize: sf(15, fontScale),
                  fontWeight: '800',
                }}
              >
                الإعدادات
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
                size={16}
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
                  fontSize: sf(12, fontScale),
                  fontWeight: '700',
                }}
              >
                {syncStatus.isCloudSyncActive ? 'متصل بالسحابة' : 'عمل محلي'}
              </Text>
            </View>

            <Text
              style={{
                color: C.textSecondary,
                fontSize: sf(12, fontScale),
                fontWeight: '700',
                textAlign: 'right',
              }}
            >
              مفتاح Gemini API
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
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: sf(13, fontScale),
                  fontWeight: '800',
                }}
              >
                حفظ
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                Alert.alert('إعادة ضبط', 'استرجاع البيانات الافتراضية؟', [
                  { text: 'إلغاء', style: 'cancel' },
                  {
                    text: 'نعم',
                    style: 'destructive',
                    onPress: () => {
                      resetDemoDatabase();
                      setShowSettingsModal(false);
                    },
                  },
                ]);
              }}
              style={[styles.primaryBtn, { backgroundColor: C.badgeRoseBg }]}
            >
              <Text
                style={{
                  color: C.badgeRoseText,
                  fontSize: sf(12.5, fontScale),
                  fontWeight: '800',
                }}
              >
                إعادة ضبط البيانات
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
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  headerRight: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  shieldBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontWeight: '800' },
  headerActions: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 7,
  },
  iconBtn: {
    width: 35,
    height: 35,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  segmentedTrack: {
    flexDirection: 'row-reverse',
    borderRadius: 14,
    padding: 3,
    borderWidth: 1,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 11,
  },
  badgeRed: {
    backgroundColor: '#FF375F',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRedText: { color: '#fff', fontSize: 10.5, fontWeight: '800' },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
  },
  sectionGap: { gap: 12 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    ...APPLE_CARD_SHADOW,
  },
  cardTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'flex-end',
  },
  sectionTitle: {
    fontWeight: '800',
    textAlign: 'right',
  },
  chipsWrap: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
  },
  classicChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  dividerTop: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8,
  },
  formRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  inputBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontWeight: '600',
  },
  inlineAddBtn: {
    width: 41,
    height: 41,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
  },
  smallTrashBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teacherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
  },
  teacherActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  teacherEditCard: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 11,
    gap: 8,
  },
  emojiPickBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactNotice: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    ...APPLE_SOFT_SHADOW,
  },
  studentCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 11,
    gap: 9,
  },
  studentTopRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  actionSmallBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 44,
    ...APPLE_SOFT_SHADOW,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 8,
    fontWeight: '600',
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
    paddingVertical: 5,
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
    maxWidth: 330,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 13,
  },
  confirmIconBox: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  teacherDetailBox: {
    borderWidth: 1,
    borderRadius: 13,
    padding: 12,
    gap: 6,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  settingsCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 11,
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 7,
    padding: 10,
    borderRadius: 12,
  },
});
