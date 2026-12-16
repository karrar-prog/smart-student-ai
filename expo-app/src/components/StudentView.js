import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { File } from 'expo-file-system';
import SmartBookIcon from './SmartBookIcon';
import { AvatarBadge } from './RareAvatars';
import StudentSettingsModal from './StudentSettingsModal';
import StudentLeaderboardTab from './StudentLeaderboardTab';
import StudentChallengesTab from './StudentChallengesTab';
import { COLOR_THEMES, getThemePalette, sf, DEFAULT_FONT_SCALE } from '../theme';
import {
  requestStudentJoinSchoolStage,
  updateStudentJoinStatus,
  acceptChallengeInvitation,
  declineChallengeInvitation,
  createChallengeRoom,
} from '../services/dbService';
import {
  askSmartTutor,
  speakMessageWithGeminiFusha,
  prefetchGeminiSpeechSegments,
  stopAllAudioAndSpeech,
  playRawAudioSource,
  writeDataUrlToCacheFile,
} from '../services/aiService';

function getLessonImagesList(lesson) {
  if (!lesson) return [];
  if (Array.isArray(lesson.imagePreviews) && lesson.imagePreviews.length > 0) {
    return lesson.imagePreviews.filter(Boolean);
  }
  return lesson.imagePreview ? [lesson.imagePreview] : [];
}

function stripMarkdownBold(text = '') {
  return String(text || '').replace(/\*\*/g, '');
}

export default function StudentView({
  studentId,
  dbState,
  onLogout,
  theme = 'dark',
  onToggleTheme,
  fontScale = DEFAULT_FONT_SCALE,
  onApplyFontScale,
}) {
  const C = getThemePalette(theme);
  const student = (dbState?.students || []).find((s) => s.id === studentId);

  // التنقل بين التبويبات الثلاثة
  const [activeTab, setActiveTab] = useState('review'); // 'review' | 'challenges' | 'leaderboard'
  const [challengesSubTab, setChallengesSubTab] = useState('friends');
  const [initialQuizLesson, setInitialQuizLesson] = useState(null);
  const [activeRoomId, setActiveRoomId] = useState(null);

  // حالة اختيار المدرسة والمرحلة (Onboarding)
  const [pickedSchoolId, setPickedSchoolId] = useState(
    student?.schoolId || dbState?.schools?.[0]?.id || ''
  );
  const [pickedStageId, setPickedStageId] = useState(student?.stageId || '');
  const [isChangingSchool, setIsChangingSchool] = useState(false);

  // تصفية المواد والدروس في تبويب المراجعة
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('all');
  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [showLessonPickerModal, setShowLessonPickerModal] = useState(false);

  // محادثة المساعد الذكي + الصوتيات
  const [chatByLesson, setChatByLesson] = useState({});
  const [chatInput, setChatInput] = useState('');
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [loadingAudioMsgId, setLoadingAudioMsgId] = useState(null);
  const chatScrollRef = useRef(null);

  // النوافذ المنبثقة
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [showInvitesModal, setShowInvitesModal] = useState(false);
  const [isPlayingTeacherAudio, setIsPlayingTeacherAudio] = useState(false);
  const [zoomImageUri, setZoomImageUri] = useState(null);

  useEffect(() => {
    return () => {
      stopAllAudioAndSpeech();
    };
  }, []);

  const schools = dbState?.schools || [];
  const stages = dbState?.stages || [];

  const studentSchool = schools.find((s) => s.id === student?.schoolId);
  const studentStage = stages.find((st) => st.id === student?.stageId);

  const stageSubjects = useMemo(
    () =>
      (dbState?.subjects || []).filter(
        (sub) =>
          sub.schoolId === student?.schoolId && sub.stageId === student?.stageId
      ),
    [dbState?.subjects, student?.schoolId, student?.stageId]
  );

  const stageLessons = useMemo(
    () =>
      (dbState?.lessons || []).filter(
        (l) =>
          l.schoolId === student?.schoolId && l.stageId === student?.stageId
      ),
    [dbState?.lessons, student?.schoolId, student?.stageId]
  );

  const classmates = useMemo(
    () =>
      (dbState?.students || []).filter(
        (s) =>
          s.status === 'approved' &&
          s.schoolId === student?.schoolId &&
          s.stageId === student?.stageId
      ),
    [dbState?.students, student?.schoolId, student?.stageId]
  );

  // دعوات التحدي الواردة الحية
  const pendingInvitations = useMemo(() => {
    if (!student?.id) return [];
    return (dbState?.rooms || []).filter(
      (r) =>
        r.status === 'waiting' &&
        r.hostId !== student.id &&
        (r.players || []).some(
          (p) => p.id === student.id && p.hasAccepted === false
        )
    );
  }, [dbState?.rooms, student?.id]);

  // الدروس المصفاة حسب المادة + خيار "كل دروس المادة"
  const filteredLessonsForSubject = useMemo(() => {
    if (selectedSubjectFilter === 'all') return stageLessons;
    return stageLessons.filter((l) => l.subjectId === selectedSubjectFilter);
  }, [stageLessons, selectedSubjectFilter]);

  const combinedSubjectLesson = useMemo(() => {
    if (
      selectedSubjectFilter === 'all' ||
      filteredLessonsForSubject.length < 2
    ) {
      return null;
    }
    const sub = stageSubjects.find((s) => s.id === selectedSubjectFilter);
    return {
      id: `all_lessons_${selectedSubjectFilter}`,
      subjectId: selectedSubjectFilter,
      subjectName: sub?.name || filteredLessonsForSubject[0]?.subjectName || '',
      title: `كل دروس مادة ${sub?.name || ''}`,
      rawText: filteredLessonsForSubject
        .map((l) => `【${l.title}】\n${l.rawText || l.aiSummary || ''}`)
        .join('\n\n'),
      imagePreviews: filteredLessonsForSubject.flatMap((l) =>
        getLessonImagesList(l)
      ),
      aiSummary: filteredLessonsForSubject
        .map((l) => `• ${l.title}: ${l.aiSummary}`)
        .join('\n\n'),
      aiKeyPoints: filteredLessonsForSubject.flatMap(
        (l) => l.aiKeyPoints || []
      ),
      aiGoldenTip:
        filteredLessonsForSubject[0]?.aiGoldenTip ||
        'راجع ملخصات جميع الدروس لتتفوق في الامتحان الشامل!',
      aiQuestions: filteredLessonsForSubject.flatMap(
        (l) => l.aiQuestions || []
      ),
    };
  }, [selectedSubjectFilter, filteredLessonsForSubject, stageSubjects]);

  const activeLesson = useMemo(() => {
    if (
      combinedSubjectLesson &&
      selectedLessonId === combinedSubjectLesson.id
    ) {
      return combinedSubjectLesson;
    }
    const found = filteredLessonsForSubject.find(
      (l) => l.id === selectedLessonId
    );
    return found || filteredLessonsForSubject[0] || null;
  }, [filteredLessonsForSubject, selectedLessonId, combinedSubjectLesson]);

  const currentMessages = activeLesson
    ? chatByLesson[activeLesson.id] || []
    : [];

  const accentColor =
    COLOR_THEMES[student?.profileColor]?.primary || C.accentIndigo;

  const voiceGender = student?.voiceGender === 'female' ? 'female' : 'male';

  const handleSendChat = async (overrideText) => {
    const text = String(overrideText ?? chatInput).trim();
    if (!text || !activeLesson || isAiTyping) return;
    if (overrideText === undefined) setChatInput('');

    const userMsg = {
      id: `u_${Date.now()}`,
      sender: 'student',
      text,
    };

    const nextHistory = [...currentMessages, userMsg];
    setChatByLesson((prev) => ({
      ...prev,
      [activeLesson.id]: nextHistory,
    }));
    setIsAiTyping(true);
    setTimeout(
      () => chatScrollRef.current?.scrollToEnd({ animated: true }),
      120
    );

    try {
      const reply = await askSmartTutor({
        question: text,
        lesson: activeLesson,
        chatHistory: nextHistory,
      });
      const aiMsg = {
        id: `ai_${Date.now()}`,
        sender: 'ai',
        text: stripMarkdownBold(reply),
      };
      setChatByLesson((prev) => ({
        ...prev,
        [activeLesson.id]: [...nextHistory, aiMsg],
      }));
      // تجهيز أول مقطع صوتي بالخلفية ليشتغل زر استماع فوراً
      prefetchGeminiSpeechSegments(aiMsg.text, voiceGender).catch(() => {});
      setTimeout(
        () => chatScrollRef.current?.scrollToEnd({ animated: true }),
        150
      );
    } finally {
      setIsAiTyping(false);
    }
  };

  const handleToggleSpeakMsg = async (msg) => {
    if (speakingMsgId === msg.id || loadingAudioMsgId === msg.id) {
      stopAllAudioAndSpeech();
      setSpeakingMsgId(null);
      setLoadingAudioMsgId(null);
      return;
    }

    setLoadingAudioMsgId(msg.id);
    setSpeakingMsgId(null);

    await speakMessageWithGeminiFusha(msg.text, {
      voiceGender,
      onStartPlaying: () => {
        setLoadingAudioMsgId(null);
        setSpeakingMsgId(msg.id);
      },
      onFinish: () => {
        setLoadingAudioMsgId(null);
        setSpeakingMsgId(null);
      },
    });
  };

  const handleResetChat = () => {
    if (!activeLesson) return;
    stopAllAudioAndSpeech();
    setSpeakingMsgId(null);
    setLoadingAudioMsgId(null);
    setChatByLesson((prev) => ({
      ...prev,
      [activeLesson.id]: [],
    }));
  };

  const handleOpenQuizFromChat = () => {
    if (!activeLesson) return;
    setInitialQuizLesson(activeLesson);
    setChallengesSubTab('quiz');
    setActiveTab('challenges');
  };

  const handleStartChallengeFromChat = () => {
    if (!activeLesson || !student) return;
    if (!activeLesson.aiQuestions?.length) {
      Alert.alert('تنبيه', 'هذا الدرس لا يحتوي على أسئلة للتحدي.');
      return;
    }
    const created = createChallengeRoom({
      hostStudent: student,
      lesson: activeLesson,
      challengeTier: 'standard',
    });
    setActiveRoomId(created.id);
    setChallengesSubTab('friends');
    setActiveTab('challenges');
  };

  const handleOpenPdfNative = async (pdfDataUrl) => {
    try {
      const uri = await writeDataUrlToCacheFile(pdfDataUrl, 'student_pdf');
      if (!uri) return;
      const f = new File(uri);
      await f.preview();
    } catch {
      Alert.alert('ملف PDF', 'تعذر فتح معاينة ملف PDF على هذا الجهاز.');
    }
  };

  if (!student) {
    return (
      <View
        style={[
          styles.centeredContainer,
          { backgroundColor: C.bg, padding: 24 },
        ]}
      >
        <Text
          style={{
            color: C.text,
            fontSize: sf(16, fontScale),
            fontWeight: '900',
            textAlign: 'center',
          }}
        >
          لم يتم العثور على حساب الطالب!
        </Text>
        <TouchableOpacity
          onPress={onLogout}
          style={[styles.primaryBtn, { backgroundColor: C.accentIndigo, marginTop: 14, width: '100%' }]}
        >
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: sf(14, fontScale) }}>
            العودة لتسجيل الدخول
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ========================================================
  // 1. شاشة اختيار المدرسة والمرحلة (Onboarding)
  // ========================================================
  if (student.status === 'none' || isChangingSchool) {
    const activeSchId =
      schools.some((s) => s.id === pickedSchoolId)
        ? pickedSchoolId
        : schools[0]?.id || '';
    const availableStages = stages.filter((st) => st.schoolId === activeSchId);
    const activeStgId =
      availableStages.some((st) => st.id === pickedStageId)
        ? pickedStageId
        : availableStages[0]?.id || '';

    return (
      <View style={[styles.container, { backgroundColor: C.bg }]}>
        <View
          style={[
            styles.header,
            { backgroundColor: C.headerBg, borderBottomColor: C.border },
          ]}
        >
          <Text
            style={{
              color: C.text,
              fontSize: sf(15, fontScale),
              fontWeight: '900',
            }}
          >
            👋 أهلاً بك يا {student.name}
          </Text>
          <TouchableOpacity
            onPress={onLogout}
            style={[styles.iconBtn, { backgroundColor: C.badgeRoseBg }]}
          >
            <Ionicons name="log-out-outline" size={18} color={C.accentRose} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
          <View
            style={[
              styles.card,
              { backgroundColor: C.bgCard, borderColor: C.border },
            ]}
          >
            <Text
              style={{
                color: C.text,
                fontSize: sf(16, fontScale),
                fontWeight: '900',
                textAlign: 'right',
              }}
            >
              🏫 اختر مدرستك ومرحلتك الدراسية
            </Text>
            <Text
              style={{
                color: C.textMuted,
                fontSize: sf(12.5, fontScale),
                textAlign: 'right',
              }}
            >
              بعد الاختيار سيتم إرسال طلب انضمام سريع إلى إدارة المدرسة.
            </Text>

            <Text
              style={{
                color: C.textSecondary,
                fontSize: sf(13, fontScale),
                fontWeight: '800',
                textAlign: 'right',
                marginTop: 4,
              }}
            >
              1. المدرسة:
            </Text>
            <View style={{ gap: 8 }}>
              {schools.map((sch) => {
                const selected = sch.id === activeSchId;
                return (
                  <TouchableOpacity
                    key={sch.id}
                    onPress={() => {
                      setPickedSchoolId(sch.id);
                      const firstStg = stages.find(
                        (st) => st.schoolId === sch.id
                      );
                      setPickedStageId(firstStg?.id || '');
                    }}
                    style={[
                      styles.selectOption,
                      {
                        backgroundColor: selected
                          ? C.badgeIndigoBg
                          : C.bgCardAlt,
                        borderColor: selected ? C.accentIndigo : C.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? C.badgeIndigoText : C.text,
                        fontSize: sf(13.5, fontScale),
                        fontWeight: '900',
                        textAlign: 'right',
                      }}
                    >
                      🏫 {sch.name} ({sch.city})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text
              style={{
                color: C.textSecondary,
                fontSize: sf(13, fontScale),
                fontWeight: '800',
                textAlign: 'right',
                marginTop: 6,
              }}
            >
              2. المرحلة / الصف:
            </Text>
            <View style={{ gap: 8 }}>
              {availableStages.map((st) => {
                const selected = st.id === activeStgId;
                return (
                  <TouchableOpacity
                    key={st.id}
                    onPress={() => setPickedStageId(st.id)}
                    style={[
                      styles.selectOption,
                      {
                        backgroundColor: selected
                          ? C.badgeEmeraldBg
                          : C.bgCardAlt,
                        borderColor: selected ? C.accentEmerald : C.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? C.badgeEmeraldText : C.text,
                        fontSize: sf(13.5, fontScale),
                        fontWeight: '900',
                        textAlign: 'right',
                      }}
                    >
                      🎓 {st.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={() => {
                if (!activeSchId || !activeStgId) {
                  Alert.alert('تنبيه', 'يرجى اختيار المدرسة والصف.');
                  return;
                }
                requestStudentJoinSchoolStage(
                  student.id,
                  activeSchId,
                  activeStgId
                );
                setIsChangingSchool(false);
              }}
              style={[
                styles.primaryBtn,
                { backgroundColor: C.accentIndigo, marginTop: 6 },
              ]}
            >
              <Ionicons name="paper-plane" size={18} color="#ffffff" />
              <Text
                style={{
                  color: '#ffffff',
                  fontSize: sf(14, fontScale),
                  fontWeight: '900',
                }}
              >
                إرسال طلب الانضمام
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ========================================================
  // 2. شاشة انتظار موافقة الإدارة أو الرفض
  // ========================================================
  if (student.status === 'pending' || student.status === 'rejected') {
    const isRejected = student.status === 'rejected';
    return (
      <View
        style={[
          styles.centeredContainer,
          { backgroundColor: C.bg, padding: 20 },
        ]}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: C.bgCard,
              borderColor: isRejected ? C.accentRose : C.accentAmber,
              width: '100%',
              maxWidth: 360,
              alignItems: 'center',
              paddingVertical: 26,
            },
          ]}
        >
          <Text style={{ fontSize: 48 }}>{isRejected ? '❌' : '⏳'}</Text>
          <Text
            style={{
              color: C.text,
              fontSize: sf(17, fontScale),
              fontWeight: '900',
              textAlign: 'center',
            }}
          >
            {isRejected
              ? 'تم رفض طلب الانضمام'
              : 'طلبك قيد المراجعة من الإدارة'}
          </Text>
          <Text
            style={{
              color: C.textSecondary,
              fontSize: sf(13, fontScale),
              textAlign: 'center',
              lineHeight: sf(21, fontScale),
            }}
          >
            🏫 {studentSchool?.name || 'المدرسة'} •{' '}
            {studentStage?.name || 'المرحلة'}
            {'\n'}
            {isRejected
              ? 'يمكنك اختيار مدرسة أو صف آخر وإعادة إرسال الطلب.'
              : 'سيفتح حسابك تلقائياً فور موافقة مدير النظام على طلبك!'}
          </Text>

          <TouchableOpacity
            onPress={() => setIsChangingSchool(true)}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: C.bgCardAlt,
                borderWidth: 1,
                borderColor: C.borderStrong,
                width: '100%',
              },
            ]}
          >
            <Text
              style={{
                color: C.text,
                fontSize: sf(13, fontScale),
                fontWeight: '800',
              }}
            >
              تغيير المدرسة أو الصف
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => updateStudentJoinStatus(student.id, 'approved')}
            style={[
              styles.primaryBtn,
              { backgroundColor: C.badgeEmeraldBg, width: '100%' },
            ]}
          >
            <Text
              style={{
                color: C.badgeEmeraldText,
                fontSize: sf(12.5, fontScale),
                fontWeight: '900',
              }}
            >
              ⚡ قبول تجريبي فوري (للمعاينة)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onLogout} style={{ marginTop: 6 }}>
            <Text
              style={{
                color: C.accentRose,
                fontSize: sf(13, fontScale),
                fontWeight: '800',
              }}
            >
              تسجيل الخروج
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ========================================================
  // 3. الشاشة الرئيسية للطالب المقبول (المراجعة / تحديات / المتصدرون)
  // ========================================================
  const activeLessonImages = getLessonImagesList(activeLesson);

  return (
    <View style={[styles.container, { backgroundColor: C.bg }]}>
      {/* الهيدر العلوي الثابت */}
      <View
        style={[
          styles.header,
          { backgroundColor: C.headerBg, borderBottomColor: C.border },
        ]}
      >
        {/* اليمين: الأفاتار (يفتح الإعدادات) + الاسم والمدرسة */}
        <TouchableOpacity
          onPress={() => setShowSettingsModal(true)}
          style={styles.studentHeaderRight}
          activeOpacity={0.8}
        >
          <AvatarBadge
            avatar={student.avatar}
            size={42}
            bgColor={accentColor}
          />
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text
              style={{
                color: C.text,
                fontSize: sf(14, fontScale),
                fontWeight: '900',
              }}
              numberOfLines={1}
            >
              {student.name}
            </Text>
            <Text
              style={{
                color: C.textMuted,
                fontSize: sf(10.5, fontScale),
                fontWeight: '700',
              }}
              numberOfLines={1}
            >
              {studentSchool?.name || ''} • {studentStage?.name || ''}
            </Text>
          </View>
        </TouchableOpacity>

        {/* اليسار: النقاط + جرس الدعوات + الثيم + الخروج */}
        <View style={styles.headerActions}>
          <View style={[styles.pointsPill, { backgroundColor: C.badgeAmberBg }]}>
            <Text
              style={{
                color: C.badgeAmberText,
                fontSize: sf(12, fontScale),
                fontWeight: '900',
              }}
            >
              💎 {student.points || 0}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => setShowInvitesModal(true)}
            style={[styles.iconBtn, { backgroundColor: C.bgCardAlt }]}
          >
            <Ionicons
              name="notifications-outline"
              size={18}
              color={pendingInvitations.length > 0 ? C.accentAmber : C.text}
            />
            {pendingInvitations.length > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {pendingInvitations.length}
                </Text>
              </View>
            )}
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
            <Ionicons name="log-out-outline" size={17} color={C.accentRose} />
          </TouchableOpacity>
        </View>
      </View>

      {/* محتوى التبويب النشط */}
      <View style={{ flex: 1 }}>
        {activeTab === 'review' && (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
          >
            {/* شريط تصفية المواد */}
            <View style={{ paddingTop: 10, paddingHorizontal: 12 }}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  gap: 7,
                  flexDirection: 'row-reverse',
                  paddingBottom: 6,
                }}
              >
                <TouchableOpacity
                  onPress={() => {
                    setSelectedSubjectFilter('all');
                    setSelectedLessonId('');
                  }}
                  style={[
                    styles.subjectPill,
                    {
                      backgroundColor:
                        selectedSubjectFilter === 'all'
                          ? C.accentPurple
                          : C.bgCard,
                      borderColor:
                        selectedSubjectFilter === 'all'
                          ? C.accentPurple
                          : C.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color:
                        selectedSubjectFilter === 'all' ? '#ffffff' : C.text,
                      fontSize: sf(12, fontScale),
                      fontWeight: '900',
                    }}
                  >
                    الكل ({stageLessons.length})
                  </Text>
                </TouchableOpacity>

                {stageSubjects.map((sub) => {
                  const count = stageLessons.filter(
                    (l) => l.subjectId === sub.id
                  ).length;
                  const active = selectedSubjectFilter === sub.id;
                  return (
                    <TouchableOpacity
                      key={sub.id}
                      onPress={() => {
                        setSelectedSubjectFilter(sub.id);
                        setSelectedLessonId('');
                      }}
                      style={[
                        styles.subjectPill,
                        {
                          backgroundColor: active ? C.accentIndigo : C.bgCard,
                          borderColor: active ? C.accentIndigo : C.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? '#ffffff' : C.text,
                          fontSize: sf(12, fontScale),
                          fontWeight: '800',
                        }}
                      >
                        {sub.name} ({count})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* شريط اختيار الدرس + إعادة المحادثة + عرض المادة */}
              <View style={styles.lessonBarRow}>
                <TouchableOpacity
                  onPress={handleResetChat}
                  style={[
                    styles.lessonUtilBtn,
                    { backgroundColor: C.bgCard, borderColor: C.border },
                  ]}
                >
                  <Ionicons name="refresh" size={18} color={C.textSecondary} />
                </TouchableOpacity>

                {!!activeLesson && (
                  <TouchableOpacity
                    onPress={() => setShowMaterialModal(true)}
                    style={[
                      styles.materialBtn,
                      {
                        backgroundColor: C.badgeSkyBg,
                        borderColor: C.accentSky,
                      },
                    ]}
                  >
                    <Ionicons
                      name="eye-outline"
                      size={15}
                      color={C.badgeSkyText}
                    />
                    <Text
                      style={{
                        color: C.badgeSkyText,
                        fontSize: sf(11.5, fontScale),
                        fontWeight: '900',
                      }}
                    >
                      اعرض المادة
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  onPress={() => setShowLessonPickerModal(true)}
                  style={[
                    styles.lessonSelectBtn,
                    { backgroundColor: C.bgCard, borderColor: C.borderStrong },
                  ]}
                >
                  <Ionicons
                    name="chevron-down"
                    size={16}
                    color={C.textMuted}
                  />
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(13, fontScale),
                      fontWeight: '800',
                      flex: 1,
                      textAlign: 'right',
                    }}
                    numberOfLines={1}
                  >
                    📖 {activeLesson ? activeLesson.title : 'لا توجد دروس متوفرة'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* منطقة المحادثة مع المساعد الذكي */}
            <ScrollView
              ref={chatScrollRef}
              style={{ flex: 1 }}
              contentContainerStyle={styles.chatScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {!activeLesson ? (
                <View style={styles.welcomeWrap}>
                  <SmartBookIcon size={58} />
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(15.5, fontScale),
                      fontWeight: '900',
                      textAlign: 'center',
                    }}
                  >
                    لا توجد دروس مرفوعة لهذه المادة حالياً
                  </Text>
                </View>
              ) : currentMessages.length === 0 ? (
                /* شاشة الترحيب داخل الدرس بأيقونة الكتاب الخيار 10 */
                <View style={styles.welcomeWrap}>
                  <View
                    style={[
                      styles.welcomeIconBox,
                      {
                        backgroundColor: C.bgCard,
                        borderColor: C.borderStrong,
                      },
                    ]}
                  >
                    <SmartBookIcon size={46} />
                  </View>
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(17, fontScale),
                      fontWeight: '900',
                      textAlign: 'center',
                    }}
                  >
                    أهلاً بك يا {student.name.split(' ')[0]}! ✨
                  </Text>
                  <Text
                    style={{
                      color: C.textSecondary,
                      fontSize: sf(13, fontScale),
                      textAlign: 'center',
                      lineHeight: sf(20, fontScale),
                    }}
                  >
                    أنا مساعدك الذكي في درس «{activeLesson.title}». اسألني أي سؤال أو اختر أحد الخيارات السريعة للبدء:
                  </Text>

                  <View style={styles.startersWrap}>
                    {[
                      { label: '✨ اشرح لي الدرس ببساطة', prompt: 'اشرح لي الدرس بأسلوب بسيط وواضح' },
                      { label: '🎯 لخص أهم نقاط الامتحان', prompt: 'لخص لي أهم نقاط الدرس المرشحة للامتحان' },
                      { label: '💡 أعطني مثالاً سهلاً للفهم', prompt: 'أعطني مثالاً سهلاً وعملياً لتثبيت الفكرة' },
                      { label: '❓ اختبرني بسؤال سريع', prompt: 'اسألني سؤالاً تدريبياً من الدرس' },
                    ].map((btn, i) => (
                      <TouchableOpacity
                        key={i}
                        onPress={() => handleSendChat(btn.prompt)}
                        style={[
                          styles.starterBtn,
                          { backgroundColor: C.bgCard, borderColor: C.border },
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
                          {btn.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity
                      onPress={() => setShowMaterialModal(true)}
                      style={[
                        styles.starterBtn,
                        {
                          backgroundColor: C.badgeSkyBg,
                          borderColor: C.accentSky,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: C.badgeSkyText,
                          fontSize: sf(13, fontScale),
                          fontWeight: '900',
                          textAlign: 'right',
                        }}
                      >
                        📄 اعرض المادة الأصلية وصور الأستاذ
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                /* فقاعات المحادثة */
                <View style={{ gap: 12 }}>
                  {currentMessages.map((msg) => {
                    const isUser = msg.sender === 'student';
                    const isSpeaking = speakingMsgId === msg.id;
                    const isLoadingAudio = loadingAudioMsgId === msg.id;

                    if (isUser) {
                      return (
                        <View key={msg.id} style={styles.userBubbleWrap}>
                          <View
                            style={[
                              styles.userBubble,
                              { backgroundColor: C.bubbleUserBg },
                            ]}
                          >
                            <Text
                              style={{
                                color: '#ffffff',
                                fontSize: sf(14, fontScale),
                                fontWeight: '700',
                                textAlign: 'right',
                                lineHeight: sf(22, fontScale),
                              }}
                            >
                              {msg.text}
                            </Text>
                          </View>
                        </View>
                      );
                    }

                    return (
                      <View
                        key={msg.id}
                        style={[
                          styles.aiBubble,
                          {
                            backgroundColor: C.bubbleAiBg,
                            borderColor: C.bubbleAiBorder,
                          },
                        ]}
                      >
                        {/* رأس فقاعة المساعد الذكي + زر استماع/ايقاف */}
                        <View style={styles.aiBubbleHeader}>
                          <TouchableOpacity
                            onPress={() => handleToggleSpeakMsg(msg)}
                            style={[
                              styles.listenBtn,
                              {
                                backgroundColor:
                                  isSpeaking || isLoadingAudio
                                    ? C.accentRose
                                    : voiceGender === 'female'
                                    ? C.badgePinkBg
                                    : C.badgeSkyBg,
                                borderColor:
                                  isSpeaking || isLoadingAudio
                                    ? C.accentRose
                                    : voiceGender === 'female'
                                    ? '#ec4899'
                                    : '#0284c7',
                              },
                            ]}
                          >
                            {isLoadingAudio ? (
                              <ActivityIndicator size="small" color="#ffffff" />
                            ) : (
                              <Ionicons
                                name={
                                  isSpeaking
                                    ? 'stop-circle'
                                    : 'volume-high'
                                }
                                size={15}
                                color={
                                  isSpeaking
                                    ? '#ffffff'
                                    : voiceGender === 'female'
                                    ? C.badgePinkText
                                    : C.badgeSkyText
                                }
                              />
                            )}
                            <Text
                              style={{
                                color:
                                  isSpeaking || isLoadingAudio
                                    ? '#ffffff'
                                    : voiceGender === 'female'
                                    ? C.badgePinkText
                                    : C.badgeSkyText,
                                fontSize: sf(11.5, fontScale),
                                fontWeight: '900',
                              }}
                            >
                              {isLoadingAudio
                                ? 'جاري التحميل...'
                                : isSpeaking
                                ? 'إيقاف'
                                : 'استماع'}
                            </Text>
                          </TouchableOpacity>

                          <View
                            style={{
                              flexDirection: 'row-reverse',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <SmartBookIcon size={20} />
                            <Text
                              style={{
                                color: C.accentIndigo,
                                fontSize: sf(12.5, fontScale),
                                fontWeight: '900',
                              }}
                            >
                              مساعد الطالب الذكي
                            </Text>
                          </View>
                        </View>

                        {/* نص شرح المساعد الذكي (يتأثر بتغيير حجم الخط بالكامل!) */}
                        <Text
                          style={{
                            color: C.text,
                            fontSize: sf(14, fontScale),
                            fontWeight: '600',
                            textAlign: 'right',
                            lineHeight: sf(24, fontScale),
                          }}
                        >
                          {msg.text}
                        </Text>

                        {/* أزرار الكويز والتحدي السريعة */}
                        <View style={styles.aiActionsRow}>
                          <TouchableOpacity
                            onPress={handleStartChallengeFromChat}
                            style={[
                              styles.aiQuickBtn,
                              {
                                backgroundColor: C.badgeRoseBg,
                                borderColor: C.accentRose,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                color: C.badgeRoseText,
                                fontSize: sf(11.5, fontScale),
                                fontWeight: '900',
                              }}
                            >
                              ⚔️ تحدي الأصدقاء
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={handleOpenQuizFromChat}
                            style={[
                              styles.aiQuickBtn,
                              {
                                backgroundColor: C.badgeIndigoBg,
                                borderColor: C.accentIndigo,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                color: C.badgeIndigoText,
                                fontSize: sf(11.5, fontScale),
                                fontWeight: '900',
                              }}
                            >
                              🎯 ابدأ كويز الدرس (+20 نقطة)
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}

                  {isAiTyping && (
                    <View
                      style={[
                        styles.typingBox,
                        { backgroundColor: C.bgCard, borderColor: C.border },
                      ]}
                    >
                      <ActivityIndicator size="small" color={C.accentIndigo} />
                      <Text
                        style={{
                          color: C.textSecondary,
                          fontSize: sf(12.5, fontScale),
                          fontWeight: '700',
                        }}
                      >
                        المساعد الذكي يكتب الشرح...
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>

            {/* خانة الإدخال النظيفة (تم إلغاء الأزرار الثلاثة السريعة فوقها بطلب المستخدم) */}
            <View
              style={[
                styles.chatInputBar,
                { backgroundColor: C.headerBg, borderTopColor: C.border },
              ]}
            >
              <TouchableOpacity
                onPress={() => handleSendChat()}
                disabled={!chatInput.trim() || isAiTyping || !activeLesson}
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor:
                      !chatInput.trim() || isAiTyping || !activeLesson
                        ? C.borderStrong
                        : C.accentIndigo,
                  },
                ]}
              >
                <Ionicons name="send" size={18} color="#ffffff" />
              </TouchableOpacity>

              <TextInput
                value={chatInput}
                onChangeText={setChatInput}
                placeholder="اسأل المساعد الذكي..."
                placeholderTextColor={C.textMuted}
                textAlign="right"
                multiline
                style={[
                  styles.chatInput,
                  {
                    backgroundColor: C.bgInput,
                    borderColor: C.borderStrong,
                    color: C.text,
                    fontSize: sf(14, fontScale),
                  },
                ]}
              />
            </View>
          </KeyboardAvoidingView>
        )}

        {activeTab === 'challenges' && (
          <StudentChallengesTab
            student={student}
            dbState={dbState}
            lessons={stageLessons}
            classmates={classmates}
            activeRoomId={activeRoomId}
            setActiveRoomId={setActiveRoomId}
            initialSubTab={challengesSubTab}
            initialQuizLesson={initialQuizLesson}
            onClearInitialQuiz={() => setInitialQuizLesson(null)}
            theme={theme}
            fontScale={fontScale}
          />
        )}

        {activeTab === 'leaderboard' && (
          <StudentLeaderboardTab
            student={student}
            classmates={classmates}
            theme={theme}
            fontScale={fontScale}
          />
        )}
      </View>

      {/* الشريط السفلي الثابت (3 تبويبات) */}
      <View
        style={[
          styles.bottomBar,
          { backgroundColor: C.tabBarBg, borderTopColor: C.border },
        ]}
      >
        {[
          { id: 'leaderboard', label: 'المتصدرون', icon: 'trophy-outline', activeIcon: 'trophy', color: C.accentAmber },
          { id: 'challenges', label: 'تحديات', icon: 'flash-outline', activeIcon: 'flash', color: C.accentRose },
          { id: 'review', label: 'المراجعة', icon: 'book-outline', activeIcon: 'book', color: C.accentIndigo },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={[
                styles.bottomTab,
                active && {
                  backgroundColor: C.isLight
                    ? 'rgba(79,70,229,0.1)'
                    : 'rgba(99,102,241,0.16)',
                },
              ]}
            >
              <Ionicons
                name={active ? tab.activeIcon : tab.icon}
                size={21}
                color={active ? tab.color : C.textMuted}
              />
              <Text
                style={{
                  color: active ? tab.color : C.textMuted,
                  fontSize: sf(11.5, fontScale),
                  fontWeight: active ? '900' : '700',
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* نافذة اختيار الدرس */}
      <Modal
        visible={showLessonPickerModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLessonPickerModal(false)}
      >
        <TouchableOpacity
          style={[styles.modalOverlay, { backgroundColor: C.bgOverlay }]}
          activeOpacity={1}
          onPress={() => setShowLessonPickerModal(false)}
        >
          <View
            style={[
              styles.pickerCard,
              { backgroundColor: C.bgCard, borderColor: C.borderStrong },
            ]}
          >
            <Text
              style={{
                color: C.text,
                fontSize: sf(15, fontScale),
                fontWeight: '900',
                textAlign: 'right',
              }}
            >
              📚 اختر الدرس للمراجعة
            </Text>
            <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
              {combinedSubjectLesson && (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedLessonId(combinedSubjectLesson.id);
                    setShowLessonPickerModal(false);
                  }}
                  style={[
                    styles.selectOption,
                    {
                      backgroundColor:
                        activeLesson?.id === combinedSubjectLesson.id
                          ? C.badgeAmberBg
                          : C.bgCardAlt,
                      borderColor: C.accentAmber,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: C.accentAmber,
                      fontSize: sf(13.5, fontScale),
                      fontWeight: '900',
                      textAlign: 'right',
                    }}
                  >
                    🌟 {combinedSubjectLesson.title} (مراجعة شاملة)
                  </Text>
                </TouchableOpacity>
              )}

              {filteredLessonsForSubject.map((les) => {
                const selected = activeLesson?.id === les.id;
                return (
                  <TouchableOpacity
                    key={les.id}
                    onPress={() => {
                      setSelectedLessonId(les.id);
                      setShowLessonPickerModal(false);
                    }}
                    style={[
                      styles.selectOption,
                      {
                        backgroundColor: selected
                          ? C.badgeIndigoBg
                          : C.bgCardAlt,
                        borderColor: selected ? C.accentIndigo : C.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? C.badgeIndigoText : C.text,
                        fontSize: sf(13.5, fontScale),
                        fontWeight: '800',
                        textAlign: 'right',
                      }}
                    >
                      📘 {les.title}
                    </Text>
                    <Text
                      style={{
                        color: C.textMuted,
                        fontSize: sf(11, fontScale),
                        textAlign: 'right',
                      }}
                    >
                      {les.subjectName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* نافذة "اعرض المادة" (صور الأستاذ المتعددة + الصوت + PDF + النص) */}
      <Modal
        visible={showMaterialModal}
        animationType="slide"
        onRequestClose={() => {
          stopAllAudioAndSpeech();
          setIsPlayingTeacherAudio(false);
          setShowMaterialModal(false);
        }}
      >
        <View style={[styles.container, { backgroundColor: C.bg }]}>
          <View
            style={[
              styles.header,
              { backgroundColor: C.headerBg, borderBottomColor: C.border },
            ]}
          >
            <TouchableOpacity
              onPress={() => {
                stopAllAudioAndSpeech();
                setIsPlayingTeacherAudio(false);
                setShowMaterialModal(false);
              }}
              style={[styles.iconBtn, { backgroundColor: C.bgCardAlt }]}
            >
              <Ionicons name="close" size={20} color={C.text} />
            </TouchableOpacity>
            <Text
              style={{
                color: C.text,
                fontSize: sf(15, fontScale),
                fontWeight: '900',
                flex: 1,
                textAlign: 'right',
                marginRight: 10,
              }}
              numberOfLines={1}
            >
              📄 المادة الأصلية: {activeLesson?.title}
            </Text>
          </View>

          <ScrollView contentContainerStyle={{ padding: 14, gap: 14 }}>
            {!!activeLesson?.audioPreview && (
              <TouchableOpacity
                onPress={async () => {
                  if (isPlayingTeacherAudio) {
                    stopAllAudioAndSpeech();
                    setIsPlayingTeacherAudio(false);
                    return;
                  }
                  setIsPlayingTeacherAudio(true);
                  await playRawAudioSource(activeLesson.audioPreview, {
                    onFinish: () => setIsPlayingTeacherAudio(false),
                  });
                }}
                style={[styles.primaryBtn, { backgroundColor: C.accentPurple }]}
              >
                <Ionicons
                  name={isPlayingTeacherAudio ? 'stop-circle' : 'play-circle'}
                  size={20}
                  color="#ffffff"
                />
                <Text
                  style={{
                    color: '#ffffff',
                    fontSize: sf(13.5, fontScale),
                    fontWeight: '900',
                  }}
                >
                  {isPlayingTeacherAudio
                    ? 'إيقاف شرح الأستاذ الصوتي'
                    : '🎙️ استمع إلى توجيه الأستاذ الصوتي'}
                </Text>
              </TouchableOpacity>
            )}

            {activeLessonImages.length > 0 && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                ]}
              >
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(14, fontScale),
                    fontWeight: '900',
                    textAlign: 'right',
                  }}
                >
                  🖼️ صور الدرس ({activeLessonImages.length}) — اضغط على أي صورة للتكبير
                </Text>
                {activeLessonImages.map((imgUri, idx) => (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => setZoomImageUri(imgUri)}
                    activeOpacity={0.9}
                  >
                    <Image
                      source={{ uri: imgUri }}
                      style={styles.materialImage}
                      resizeMode="contain"
                    />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {!!activeLesson?.pdfPreview && (
              <TouchableOpacity
                onPress={() => handleOpenPdfNative(activeLesson.pdfPreview)}
                style={[styles.primaryBtn, { backgroundColor: C.badgeAmberBg }]}
              >
                <Ionicons
                  name="document-text"
                  size={19}
                  color={C.badgeAmberText}
                />
                <Text
                  style={{
                    color: C.badgeAmberText,
                    fontSize: sf(13.5, fontScale),
                    fontWeight: '900',
                  }}
                >
                  📄 فتح ملف PDF الأصلي ({activeLesson.fileName || 'الدرس.pdf'})
                </Text>
              </TouchableOpacity>
            )}

            {!!activeLesson?.rawText && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                ]}
              >
                <Text
                  style={{
                    color: C.accentIndigo,
                    fontSize: sf(14, fontScale),
                    fontWeight: '900',
                    textAlign: 'right',
                  }}
                >
                  📝 نص الدرس
                </Text>
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(14, fontScale),
                    textAlign: 'right',
                    lineHeight: sf(24, fontScale),
                  }}
                >
                  {activeLesson.rawText}
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* نافذة دعوات التحدي الواردة */}
      <Modal
        visible={showInvitesModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowInvitesModal(false)}
      >
        <TouchableOpacity
          style={[styles.modalOverlay, { backgroundColor: C.bgOverlay }]}
          activeOpacity={1}
          onPress={() => setShowInvitesModal(false)}
        >
          <View
            style={[
              styles.pickerCard,
              { backgroundColor: C.bgCard, borderColor: C.borderStrong },
            ]}
          >
            <Text
              style={{
                color: C.text,
                fontSize: sf(15, fontScale),
                fontWeight: '900',
                textAlign: 'right',
              }}
            >
              🔔 دعوات التحدي المباشرة ({pendingInvitations.length})
            </Text>
            {pendingInvitations.length === 0 ? (
              <Text
                style={{
                  color: C.textMuted,
                  fontSize: sf(13, fontScale),
                  textAlign: 'center',
                  paddingVertical: 18,
                }}
              >
                لا توجد دعوات تحدي جديدة حالياً.
              </Text>
            ) : (
              pendingInvitations.map((room) => (
                <View
                  key={room.id}
                  style={[
                    styles.card,
                    { backgroundColor: C.bgCardAlt, borderColor: C.border },
                  ]}
                >
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(13.5, fontScale),
                      fontWeight: '900',
                      textAlign: 'right',
                    }}
                  >
                    ⚔️ يدعوك {room.hostName} لتحدي في «{room.lessonTitle}»
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() =>
                        declineChallengeInvitation(room.id, student.id)
                      }
                      style={[
                        styles.aiQuickBtn,
                        { backgroundColor: C.badgeRoseBg, borderColor: C.accentRose },
                      ]}
                    >
                      <Text
                        style={{
                          color: C.badgeRoseText,
                          fontSize: sf(12.5, fontScale),
                          fontWeight: '900',
                        }}
                      >
                        رفض
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        acceptChallengeInvitation(room.id, student.id);
                        setShowInvitesModal(false);
                        setActiveRoomId(room.id);
                        setChallengesSubTab('friends');
                        setActiveTab('challenges');
                      }}
                      style={[
                        styles.aiQuickBtn,
                        {
                          backgroundColor: C.accentEmerald,
                          borderColor: C.accentEmerald,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: '#ffffff',
                          fontSize: sf(12.5, fontScale),
                          fontWeight: '900',
                        }}
                      >
                        قبول ودخول التحدي!
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* نافذة إعدادات الطالب القصيرة والقابلة للتمرير */}
      <StudentSettingsModal
        visible={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        student={student}
        theme={theme}
        currentFontScale={fontScale}
        onApplyFontScale={onApplyFontScale}
      />

      {/* عارض الصور بملء الشاشة */}
      <Modal
        visible={!!zoomImageUri}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomImageUri(null)}
      >
        <TouchableOpacity
          style={styles.zoomOverlay}
          activeOpacity={1}
          onPress={() => setZoomImageUri(null)}
        >
          {!!zoomImageUri && (
            <Image
              source={{ uri: zoomImageUri }}
              style={styles.zoomImage}
              resizeMode="contain"
            />
          )}
          <TouchableOpacity
            onPress={() => setZoomImageUri(null)}
            style={styles.zoomCloseBtn}
          >
            <Ionicons name="close" size={24} color="#ffffff" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centeredContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  studentHeaderRight: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  pointsPill: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 11,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: '#ef4444',
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  subjectPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  lessonBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 6,
    marginBottom: 8,
  },
  lessonUtilBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  materialBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
  },
  lessonSelectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  chatScrollContent: {
    flexGrow: 1,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 16,
  },
  welcomeWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  welcomeIconBox: {
    width: 76,
    height: 76,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startersWrap: {
    width: '100%',
    gap: 8,
    marginTop: 6,
  },
  starterBtn: {
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  userBubbleWrap: {
    alignItems: 'flex-start',
  },
  userBubble: {
    maxWidth: '86%',
    borderRadius: 18,
    borderTopLeftRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  aiBubble: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  aiBubbleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listenBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 11,
    borderWidth: 1,
  },
  aiActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  aiQuickBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typingBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  chatInputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderTopWidth: 1,
  },
  chatInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxHeight: 105,
    fontWeight: '600',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 6,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 14,
    gap: 3,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  selectOption: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  primaryBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    borderRadius: 14,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  pickerCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  materialImage: {
    width: '100%',
    height: 240,
    borderRadius: 14,
    backgroundColor: 'rgba(15,23,42,0.1)',
  },
  zoomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  zoomImage: {
    width: '100%',
    height: '82%',
  },
  zoomCloseBtn: {
    position: 'absolute',
    top: 46,
    right: 20,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
