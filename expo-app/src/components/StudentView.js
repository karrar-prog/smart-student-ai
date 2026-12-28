import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Vibration,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { File } from 'expo-file-system';
import SmartBookIcon from './SmartBookIcon';
import { AvatarBadge } from './RareAvatars';
import StudentSettingsModal from './StudentSettingsModal';
import StudentLeaderboardTab from './StudentLeaderboardTab';
import StudentChallengesTab from './StudentChallengesTab';
import AppDialogModal from './AppDialogModal';
import {
  COLOR_THEMES,
  getThemePalette,
  sf,
  DEFAULT_FONT_SCALE,
  APPLE_CARD_SHADOW,
  APPLE_SOFT_SHADOW,
  useTabletLayout,
} from '../theme';
import {
  requestStudentJoinSchoolStage,
  updateStudentJoinStatus,
  acceptChallengeInvitation,
  declineChallengeInvitation,
  createChallengeRoom,
  deleteStudent,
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

const SUBJECT_PILL_ACCENTS = [
  '#007AFF',
  '#5856D6',
  '#28CD41',
  '#FF9500',
  '#FF375F',
  '#AF52DE',
];

export default function StudentView({
  studentId,
  dbState,
  onLogout,
  theme = 'light',
  onToggleTheme,
  fontScale = DEFAULT_FONT_SCALE,
  onApplyFontScale,
}) {
  const C = getThemePalette(theme);
  const { isTablet, contentMaxWidth } = useTabletLayout();
  const student = (dbState?.students || []).find((s) => s.id === studentId);

  const [activeTab, setActiveTab] = useState('review');
  const [challengesSubTab, setChallengesSubTab] = useState('friends');
  const [initialQuizLesson, setInitialQuizLesson] = useState(null);
  const [activeRoomId, setActiveRoomId] = useState(null);

  const [pickedSchoolId, setPickedSchoolId] = useState(
    student?.schoolId || dbState?.schools?.[0]?.id || ''
  );
  const [pickedStageId, setPickedStageId] = useState(student?.stageId || '');
  const [isChangingSchool, setIsChangingSchool] = useState(false);

  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('all');
  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [showLessonPickerModal, setShowLessonPickerModal] = useState(false);

  const [chatByLesson, setChatByLesson] = useState({});
  const [chatInput, setChatInput] = useState('');
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [loadingAudioMsgId, setLoadingAudioMsgId] = useState(null);
  const chatScrollRef = useRef(null);
  const subjectsScrollRef = useRef(null);
  const subjectsScrolledCountRef = useRef(-1);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [showInvitesModal, setShowInvitesModal] = useState(false);
  const [dismissedInviteIds, setDismissedInviteIds] = useState([]);
  const seenInviteIdsRef = useRef(new Set());
  const [isPlayingTeacherAudio, setIsPlayingTeacherAudio] = useState(false);
  const [zoomImageUri, setZoomImageUri] = useState(null);
  const [dialog, setDialog] = useState(null);

  const closeDialog = () => setDialog(null);
  const openDialog = (config) => setDialog({ visible: true, ...config });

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

  const schoolStudents = useMemo(
    () =>
      (dbState?.students || []).filter(
        (s) => s.status === 'approved' && s.schoolId === student?.schoolId
      ),
    [dbState?.students, student?.schoolId]
  );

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

  // إشعار فوري مرئي واهتزاز لطيف عند وصول دعوة مسابقة جديدة من زميل في نفس المرحلة
  const liveInviteRoom = useMemo(() => {
    return (
      pendingInvitations.find(
        (r) => r.id !== activeRoomId && !dismissedInviteIds.includes(r.id)
      ) || null
    );
  }, [pendingInvitations, activeRoomId, dismissedInviteIds]);

  useEffect(() => {
    let hasBrandNew = false;
    pendingInvitations.forEach((r) => {
      if (!seenInviteIdsRef.current.has(r.id)) {
        seenInviteIdsRef.current.add(r.id);
        hasBrandNew = true;
      }
    });
    if (hasBrandNew) {
      try {
        Vibration.vibrate(180);
      } catch {
        // ignore
      }
    }
  }, [pendingInvitations]);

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
  const voiceQuality = student?.voiceQuality === 'flash' ? 'flash' : 'pro';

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
      // تجهيز أول مقطع صوتي بأعلى جودة بالخلفية فور وصول الرد
      prefetchGeminiSpeechSegments(aiMsg.text, voiceGender, voiceQuality).catch(
        () => {}
      );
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
      voiceQuality,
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
      openDialog({
        title: 'لا توجد أسئلة للتحدي',
        subtitle: 'هذا الدرس لا يحتوي على أسئلة للتحدي حالياً.',
        icon: 'alert-circle-outline',
        iconColor: C.accentAmber,
        iconBg: C.badgeAmberBg,
        buttons: [{ text: 'حسناً', variant: 'primary', onPress: closeDialog }],
      });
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
      openDialog({
        title: 'ملف PDF',
        subtitle: 'تعذر فتح معاينة ملف PDF على هذا الجهاز.',
        icon: 'document-text-outline',
        iconColor: C.accentRose,
        iconBg: C.badgeRoseBg,
        buttons: [{ text: 'حسناً', variant: 'primary', onPress: closeDialog }],
      });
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
            fontWeight: '800',
            textAlign: 'center',
          }}
        >
          لم يتم العثور على حساب الطالب!
        </Text>
        <TouchableOpacity
          onPress={onLogout}
          style={[
            styles.primaryBtn,
            { backgroundColor: C.accentSky, marginTop: 14, width: '100%' },
          ]}
        >
          <Text
            style={{
              color: '#FFFFFF',
              fontWeight: '800',
              fontSize: sf(14, fontScale),
            }}
          >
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
              fontWeight: '800',
            }}
          >
            أهلاً بك يا {student.name}
          </Text>
          <TouchableOpacity
            onPress={onLogout}
            style={[styles.iconCircleBtn, { backgroundColor: C.badgeRoseBg }]}
          >
            <Ionicons name="log-out-outline" size={18} color={C.accentRose} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
          <View
            style={[
              styles.card,
              { backgroundColor: C.bgCard, borderColor: C.border },
              APPLE_CARD_SHADOW,
            ]}
          >
            <Text
              style={{
                color: C.text,
                fontSize: sf(17, fontScale),
                fontWeight: '900',
                textAlign: 'right',
              }}
            >
              اختر مدرستك وصفّك الدراسي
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
                marginTop: 6,
              }}
            >
              1. المدرسة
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
                        backgroundColor: selected ? C.badgeSkyBg : C.bgCardAlt,
                        borderColor: selected ? C.accentSky : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? C.badgeSkyText : C.text,
                        fontSize: sf(13.5, fontScale),
                        fontWeight: '800',
                        textAlign: 'right',
                      }}
                    >
                      {sch.name} ({sch.city})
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
              2. المرحلة / الصف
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
                        borderColor: selected ? C.accentEmerald : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? C.badgeEmeraldText : C.text,
                        fontSize: sf(13.5, fontScale),
                        fontWeight: '800',
                        textAlign: 'right',
                      }}
                    >
                      {st.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={() => {
                if (!activeSchId || !activeStgId) {
                  openDialog({
                    title: 'اختر المدرسة والصف',
                    subtitle: 'يرجى اختيار المدرسة والصف قبل إرسال طلب الانضمام.',
                    icon: 'school-outline',
                    iconColor: C.accentAmber,
                    iconBg: C.badgeAmberBg,
                    buttons: [
                      { text: 'حسناً', variant: 'primary', onPress: closeDialog },
                    ],
                  });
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
                { backgroundColor: C.accentSky, marginTop: 8 },
              ]}
            >
              <Ionicons name="paper-plane" size={17} color="#FFFFFF" />
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: sf(14, fontScale),
                  fontWeight: '800',
                }}
              >
                إرسال طلب الانضمام
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        <AppDialogModal
          visible={!!dialog?.visible}
          onClose={closeDialog}
          title={dialog?.title}
          subtitle={dialog?.subtitle}
          subtitleThin={dialog?.subtitleThin}
          icon={dialog?.icon}
          iconColor={dialog?.iconColor}
          iconBg={dialog?.iconBg}
          buttons={dialog?.buttons}
          theme={theme}
          fontScale={fontScale}
        />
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
              borderColor: C.border,
              width: '100%',
              maxWidth: 360,
              alignItems: 'center',
              paddingVertical: 28,
            },
            APPLE_CARD_SHADOW,
          ]}
        >
          <View
            style={[
              styles.statusHeroBadge,
              { backgroundColor: isRejected ? C.badgeRoseBg : C.badgeAmberBg },
            ]}
          >
            <Ionicons
              name={isRejected ? 'close-circle' : 'time'}
              size={34}
              color={isRejected ? C.accentRose : C.accentAmber}
            />
          </View>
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
            {studentSchool?.name || 'المدرسة'} •{' '}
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
              { backgroundColor: C.bgCardAlt, width: '100%' },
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

          <TouchableOpacity onPress={onLogout} style={{ marginTop: 6 }}>
            <Text
              style={{
                color: C.accentRose,
                fontSize: sf(13, fontScale),
                fontWeight: '700',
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
  // 3. الشاشة الرئيسية للطالب المقبول (Apple Minimalism + ألوان الأطفال)
  // ========================================================
  const activeLessonImages = getLessonImagesList(activeLesson);
  const hasAnyKeyPoints =
    Array.isArray(activeLesson?.aiKeyPoints) &&
    activeLesson.aiKeyPoints.length > 0;

  return (
    <View style={[styles.container, { backgroundColor: C.bg }]}>
      {/* الهيدر العلوي الهادئ بتصميم Apple Minimalism */}
      <View
        style={[
          styles.header,
          isTablet && styles.headerTablet,
          { backgroundColor: C.headerBg, borderBottomColor: C.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => setShowSettingsModal(true)}
          style={[styles.studentHeaderRight, isTablet && { gap: 13 }]}
          activeOpacity={0.8}
        >
          <AvatarBadge
            avatar={student.avatar}
            size={isTablet ? 50 : 42}
            bgColor={accentColor}
            borderRadius={isTablet ? 17 : 15}
          />
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text
              style={{
                color: C.text,
                fontSize: sf(isTablet ? 17 : 14.5, fontScale),
                fontWeight: '800',
              }}
              numberOfLines={1}
            >
              {student.name}
            </Text>
            <Text
              style={{
                color: C.textMuted,
                fontSize: sf(isTablet ? 13 : 11, fontScale),
                fontWeight: '600',
              }}
              numberOfLines={1}
            >
              {studentSchool?.name || ''} • {studentStage?.name || ''}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={[styles.headerActions, isTablet && { gap: 10 }]}>
          <View
            style={[
              styles.pointsPill,
              isTablet && styles.pointsPillTablet,
              { backgroundColor: C.badgeAmberBg },
            ]}
          >
            <Text
              style={{
                color: C.badgeAmberText,
                fontSize: sf(isTablet ? 14 : 12, fontScale),
                fontWeight: '800',
              }}
            >
              💎 {student.points || 0}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => setShowInvitesModal(true)}
            style={[
              styles.iconCircleBtn,
              isTablet && styles.iconCircleBtnTablet,
              { backgroundColor: C.bgCardAlt },
            ]}
          >
            <Ionicons
              name="notifications-outline"
              size={isTablet ? 21 : 18}
              color={pendingInvitations.length > 0 ? C.accentAmber : C.text}
            />
            {pendingInvitations.length > 0 && (
              <View
                style={[styles.bellBadge, { backgroundColor: C.accentRose }]}
              >
                <Text style={styles.bellBadgeText}>
                  {pendingInvitations.length}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onToggleTheme}
            style={[
              styles.iconCircleBtn,
              isTablet && styles.iconCircleBtnTablet,
              { backgroundColor: C.bgCardAlt },
            ]}
          >
            <Ionicons
              name={C.isLight ? 'moon-outline' : 'sunny-outline'}
              size={isTablet ? 20 : 17}
              color={C.isLight ? C.accentIndigo : C.accentAmber}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onLogout}
            style={[
              styles.iconCircleBtn,
              isTablet && styles.iconCircleBtnTablet,
              { backgroundColor: C.badgeRoseBg },
            ]}
          >
            <Ionicons
              name="log-out-outline"
              size={isTablet ? 20 : 17}
              color={C.accentRose}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* محتوى التبويب النشط */}
      <View style={{ flex: 1 }}>
        {/* إشعار فوري يظهر أمام الطالب فور وصول دعوة مسابقة من زميله */}
        {liveInviteRoom && (
          <View
            style={[
              styles.liveInviteBanner,
              isTablet && {
                maxWidth: contentMaxWidth,
                width: '92%',
                alignSelf: 'center',
              },
              {
                backgroundColor: C.bgCard,
                borderColor: C.accentIndigo,
              },
              APPLE_CARD_SHADOW,
            ]}
          >
            <View style={styles.liveInviteActions}>
              <TouchableOpacity
                onPress={() => {
                  declineChallengeInvitation(liveInviteRoom.id, student.id);
                  setDismissedInviteIds((prev) => [...prev, liveInviteRoom.id]);
                }}
                style={[
                  styles.liveInviteBtn,
                  { backgroundColor: C.badgeRoseBg },
                ]}
              >
                <Text
                  style={{
                    color: C.badgeRoseText,
                    fontSize: sf(12, fontScale),
                    fontWeight: '800',
                  }}
                >
                  رفض
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  acceptChallengeInvitation(liveInviteRoom.id, student.id);
                  setDismissedInviteIds((prev) => [...prev, liveInviteRoom.id]);
                  setActiveRoomId(liveInviteRoom.id);
                  setChallengesSubTab('friends');
                  setActiveTab('challenges');
                }}
                style={[
                  styles.liveInviteBtn,
                  { backgroundColor: C.accentEmerald },
                ]}
              >
                <Text
                  style={{
                    color: '#FFFFFF',
                    fontSize: sf(12, fontScale),
                    fontWeight: '900',
                  }}
                >
                  قبول الدعوة
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.liveInviteInfo}>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(13, fontScale),
                    fontWeight: '900',
                  }}
                  numberOfLines={1}
                >
                  ⚔️ دعوة مسابقة من {liveInviteRoom.hostName}
                </Text>
                <Text
                  style={{
                    color: C.textMuted,
                    fontSize: sf(11.5, fontScale),
                    fontWeight: '600',
                  }}
                  numberOfLines={1}
                >
                  {liveInviteRoom.lessonTitle}
                </Text>
              </View>
              <View
                style={[
                  styles.liveInviteIconBox,
                  { backgroundColor: C.badgeIndigoBg },
                ]}
              >
                <Ionicons
                  name="notifications"
                  size={18}
                  color={C.accentIndigo}
                />
              </View>
            </View>
          </View>
        )}

        {activeTab === 'review' && (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
          >
            {/* شريط المواد الملون الهادئ + شريط الدرس */}
            <View
              style={[
                styles.controlsArea,
                isTablet && {
                  paddingTop: 14,
                  paddingHorizontal: 24,
                  maxWidth: contentMaxWidth,
                  width: '100%',
                  alignSelf: 'center',
                },
              ]}
            >
              <ScrollView
                ref={subjectsScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                onLayout={() => {
                  subjectsScrollRef.current?.scrollToEnd({ animated: false });
                }}
                onContentSizeChange={() => {
                  if (subjectsScrolledCountRef.current !== stageSubjects.length) {
                    subjectsScrolledCountRef.current = stageSubjects.length;
                    subjectsScrollRef.current?.scrollToEnd({ animated: false });
                  }
                }}
                contentContainerStyle={{
                  minWidth: '100%',
                  flexGrow: 1,
                  flexDirection: 'row-reverse',
                  justifyContent: 'flex-start',
                  alignItems: 'center',
                  gap: isTablet ? 10 : 7,
                  paddingBottom: isTablet ? 8 : 6,
                }}
              >
                <TouchableOpacity
                  onPress={() => {
                    setSelectedSubjectFilter('all');
                    setSelectedLessonId('');
                  }}
                  style={[
                    styles.subjectPill,
                    isTablet && styles.subjectPillTablet,
                    {
                      backgroundColor:
                        selectedSubjectFilter === 'all'
                          ? C.accentIndigo
                          : C.bgCard,
                      borderColor:
                        selectedSubjectFilter === 'all'
                          ? C.accentIndigo
                          : C.border,
                    },
                    selectedSubjectFilter !== 'all' && APPLE_SOFT_SHADOW,
                  ]}
                >
                  <Text
                    style={{
                      color:
                        selectedSubjectFilter === 'all' ? '#FFFFFF' : C.text,
                      fontSize: sf(isTablet ? 14 : 12, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    الكل ({stageLessons.length})
                  </Text>
                </TouchableOpacity>

                {stageSubjects.map((sub, idx) => {
                  const count = stageLessons.filter(
                    (l) => l.subjectId === sub.id
                  ).length;
                  const active = selectedSubjectFilter === sub.id;
                  const pillColor =
                    SUBJECT_PILL_ACCENTS[idx % SUBJECT_PILL_ACCENTS.length];
                  return (
                    <TouchableOpacity
                      key={sub.id}
                      onPress={() => {
                        setSelectedSubjectFilter(sub.id);
                        setSelectedLessonId('');
                      }}
                      style={[
                        styles.subjectPill,
                        isTablet && styles.subjectPillTablet,
                        {
                          backgroundColor: active ? pillColor : C.bgCard,
                          borderColor: active ? pillColor : C.border,
                        },
                        !active && APPLE_SOFT_SHADOW,
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? '#FFFFFF' : C.text,
                          fontSize: sf(isTablet ? 14 : 12, fontScale),
                          fontWeight: '700',
                        }}
                      >
                        {sub.name} ({count})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* شريط اختيار الدرس + إعادة المحادثة */}
              <View style={[styles.lessonBarRow, isTablet && { gap: 10, marginTop: 8, marginBottom: 10 }]}>
                <TouchableOpacity
                  onPress={handleResetChat}
                  style={[
                    styles.lessonUtilBtn,
                    isTablet && styles.lessonUtilBtnTablet,
                    { backgroundColor: C.bgCard, borderColor: C.border },
                    APPLE_SOFT_SHADOW,
                  ]}
                >
                  <Ionicons
                    name="refresh"
                    size={isTablet ? 20 : 17}
                    color={C.textSecondary}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setShowLessonPickerModal(true)}
                  style={[
                    styles.lessonSelectBtn,
                    isTablet && styles.lessonSelectBtnTablet,
                    { backgroundColor: C.bgCard, borderColor: C.border },
                    APPLE_SOFT_SHADOW,
                  ]}
                >
                  <Ionicons
                    name="chevron-down"
                    size={isTablet ? 19 : 16}
                    color={C.textMuted}
                  />
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(isTablet ? 15 : 13, fontScale),
                      fontWeight: '700',
                      flex: 1,
                      textAlign: 'right',
                    }}
                    numberOfLines={1}
                  >
                    {activeLesson ? activeLesson.title : 'لا توجد دروس متوفرة'}
                  </Text>
                  <Ionicons
                    name="book-outline"
                    size={isTablet ? 19 : 15}
                    color={C.accentIndigo}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* منطقة المحادثة مع المساعد الذكي */}
            <ScrollView
              ref={chatScrollRef}
              style={{ flex: 1 }}
              contentContainerStyle={[
                styles.chatScrollContent,
                isTablet && {
                  paddingHorizontal: 24,
                  maxWidth: contentMaxWidth,
                  width: '100%',
                  alignSelf: 'center',
                },
              ]}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {!activeLesson ? (
                <View style={styles.welcomeWrap}>
                  <View
                    style={[
                      styles.welcomeIconBox,
                      isTablet && styles.welcomeIconBoxTablet,
                      { backgroundColor: C.bgCard, borderColor: C.border },
                      APPLE_CARD_SHADOW,
                    ]}
                  >
                    <SmartBookIcon size={isTablet ? 56 : 46} />
                  </View>
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(isTablet ? 18 : 15.5, fontScale),
                      fontWeight: '800',
                      textAlign: 'center',
                    }}
                  >
                    لا توجد دروس مرفوعة لهذه المادة حالياً
                  </Text>
                </View>
              ) : currentMessages.length === 0 ? (
                /* شاشة الترحيب النظيفة بتصميم Apple Minimalism + توازن مريح للآيباد */
                <View
                  style={[
                    styles.welcomeWrap,
                    isTablet && { gap: 14, paddingVertical: 12 },
                  ]}
                >
                  <View
                    style={[
                      styles.welcomeIconBox,
                      isTablet && styles.welcomeIconBoxTablet,
                      { backgroundColor: C.bgCard, borderColor: C.border },
                      APPLE_CARD_SHADOW,
                    ]}
                  >
                    <SmartBookIcon size={isTablet ? 54 : 44} />
                  </View>
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(isTablet ? 24 : 18, fontScale),
                      fontWeight: '900',
                      textAlign: 'center',
                    }}
                  >
                    أهلاً يا {student.name.split(' ')[0]}!
                  </Text>

                  <View
                    style={[
                      styles.startersWrap,
                      isTablet && styles.startersWrapTablet,
                    ]}
                  >
                    {[
                      [
                        {
                          emoji: '✨',
                          label: 'لخّص الدرس',
                          prompt: '✨ لخص الدرس',
                        },
                        {
                          emoji: '💡',
                          label: 'مثال مبسط',
                          prompt: '💡 مثال مبسط',
                        },
                      ],
                      [
                        {
                          emoji: '📌',
                          label: 'أهم النقاط',
                          prompt: '📌 أهم النقاط',
                        },
                        {
                          emoji: '❓',
                          label: 'اختبرني بسؤال',
                          prompt: '❓ اختبرني بسؤال',
                        },
                      ],
                    ].map((row, rowIdx) => (
                      <View
                        key={rowIdx}
                        style={[
                          styles.startersRow,
                          isTablet && { gap: 13 },
                        ]}
                      >
                        {row.map((btn, colIdx) => (
                          <TouchableOpacity
                            key={colIdx}
                            onPress={() => handleSendChat(btn.prompt)}
                            activeOpacity={0.82}
                            style={[
                              styles.starterGridCard,
                              isTablet && styles.starterGridCardTablet,
                              {
                                backgroundColor: C.bgCard,
                                borderColor: C.border,
                              },
                              APPLE_SOFT_SHADOW,
                            ]}
                          >
                            <Text
                              style={{
                                fontSize: sf(isTablet ? 22 : 16, fontScale),
                              }}
                            >
                              {btn.emoji}
                            </Text>
                            <Text
                              style={{
                                color: C.text,
                                fontSize: sf(isTablet ? 16.5 : 13, fontScale),
                                fontWeight: '700',
                                textAlign: 'right',
                                flexShrink: 1,
                              }}
                              numberOfLines={1}
                            >
                              {btn.label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    ))}

                    <TouchableOpacity
                      onPress={() => setShowMaterialModal(true)}
                      activeOpacity={0.82}
                      style={[
                        styles.starterFullCard,
                        isTablet && styles.starterFullCardTablet,
                        { backgroundColor: C.bgCard, borderColor: C.border },
                        APPLE_SOFT_SHADOW,
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: sf(isTablet ? 21 : 16, fontScale),
                        }}
                      >
                        📄
                      </Text>
                      <Text
                        style={{
                          color: C.text,
                          fontSize: sf(isTablet ? 16.5 : 13, fontScale),
                          fontWeight: '700',
                          textAlign: 'center',
                        }}
                      >
                        اعرض المادة
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={{ gap: 14 }}>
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
                                color: '#FFFFFF',
                                fontSize: sf(14, fontScale),
                                fontWeight: '600',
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
                          APPLE_SOFT_SHADOW,
                        ]}
                      >
                        <View style={styles.aiBubbleHeader}>
                          <TouchableOpacity
                            onPress={() => handleToggleSpeakMsg(msg)}
                            style={[
                              styles.listenCapsule,
                              {
                                backgroundColor:
                                  isSpeaking || isLoadingAudio
                                    ? C.accentRose
                                    : voiceGender === 'female'
                                    ? C.badgePinkBg
                                    : C.badgeSkyBg,
                              },
                            ]}
                          >
                            {isLoadingAudio ? (
                              <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                              <Ionicons
                                name={isSpeaking ? 'stop-circle' : 'volume-high'}
                                size={15}
                                color={
                                  isSpeaking
                                    ? '#FFFFFF'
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
                                    ? '#FFFFFF'
                                    : voiceGender === 'female'
                                    ? C.badgePinkText
                                    : C.badgeSkyText,
                                fontSize: sf(11.5, fontScale),
                                fontWeight: '800',
                              }}
                            >
                              {isLoadingAudio
                                ? 'جاري التجهيز...'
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
                                fontWeight: '800',
                              }}
                            >
                              مساعد الطالب الذكي
                            </Text>
                          </View>
                        </View>

                        <Text
                          style={{
                            color: C.text,
                            fontSize: sf(14, fontScale),
                            fontWeight: '500',
                            textAlign: 'right',
                            lineHeight: sf(25, fontScale),
                          }}
                        >
                          {msg.text}
                        </Text>

                        <View style={styles.aiActionsRow}>
                          <TouchableOpacity
                            onPress={handleStartChallengeFromChat}
                            style={[
                              styles.aiQuickBtn,
                              { backgroundColor: C.badgeRoseBg },
                            ]}
                          >
                            <Ionicons
                              name="flash"
                              size={14}
                              color={C.badgeRoseText}
                            />
                            <Text
                              style={{
                                color: C.badgeRoseText,
                                fontSize: sf(11.5, fontScale),
                                fontWeight: '800',
                              }}
                            >
                              تحدي الأصدقاء
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={handleOpenQuizFromChat}
                            style={[
                              styles.aiQuickBtn,
                              { backgroundColor: C.badgeIndigoBg },
                            ]}
                          >
                            <Ionicons
                              name="ribbon"
                              size={14}
                              color={C.badgeIndigoText}
                            />
                            <Text
                              style={{
                                color: C.badgeIndigoText,
                                fontSize: sf(11.5, fontScale),
                                fontWeight: '800',
                              }}
                            >
                              كويز الدرس (+20 💎)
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
                        APPLE_SOFT_SHADOW,
                      ]}
                    >
                      <ActivityIndicator size="small" color={C.accentSky} />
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

            {/* خانة الإدخال النظيفة بتصميم Apple Pill */}
            <View
              style={[
                styles.chatInputOuter,
                isTablet && { paddingHorizontal: 24, paddingVertical: 13 },
                { backgroundColor: C.headerBg, borderTopColor: C.border },
              ]}
            >
              <View
                style={[
                  styles.chatInputBarInner,
                  isTablet && {
                    maxWidth: contentMaxWidth,
                    width: '100%',
                    alignSelf: 'center',
                    gap: 12,
                  },
                ]}
              >
                <TouchableOpacity
                  onPress={() => handleSendChat()}
                  disabled={!chatInput.trim() || isAiTyping || !activeLesson}
                  style={[
                    styles.sendCircleBtn,
                    isTablet && styles.sendCircleBtnTablet,
                    {
                      backgroundColor:
                        !chatInput.trim() || isAiTyping || !activeLesson
                          ? C.bgMuted
                          : C.accentSky,
                    },
                  ]}
                >
                  <Ionicons
                    name="arrow-up"
                    size={isTablet ? 23 : 20}
                    color={
                      !chatInput.trim() || isAiTyping || !activeLesson
                        ? C.textMuted
                        : '#FFFFFF'
                    }
                  />
                </TouchableOpacity>

                <View
                  style={[
                    styles.chatInputPill,
                    isTablet && styles.chatInputPillTablet,
                    {
                      backgroundColor: C.bgInput,
                      borderColor: C.border,
                    },
                  ]}
                >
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
                        color: C.text,
                        fontSize: sf(isTablet ? 16 : 14, fontScale),
                      },
                    ]}
                  />
                  <View style={styles.chatInputLogoWrap}>
                    <SmartBookIcon size={isTablet ? 26 : 22} />
                  </View>
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        )}

        {activeTab === 'challenges' && (
          <StudentChallengesTab
            student={student}
            dbState={dbState}
            lessons={stageLessons}
            classmates={classmates}
            pendingInvitations={pendingInvitations}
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

      {/* شريط التنقل السفلي الرشيق بتصميم Apple Tab Bar */}
      <View
        style={[
          styles.bottomBarOuter,
          isTablet && { paddingHorizontal: 24, paddingVertical: 10 },
          { backgroundColor: C.tabBarBg, borderTopColor: C.border },
        ]}
      >
        <View
          style={[
            styles.bottomBarInner,
            isTablet && {
              maxWidth: contentMaxWidth,
              width: '100%',
              alignSelf: 'center',
              gap: 12,
            },
          ]}
        >
          {[
            {
              id: 'leaderboard',
              label: 'المتصدرون',
              icon: 'trophy-outline',
              activeIcon: 'trophy',
              color: C.accentAmber,
              softBg: C.badgeAmberBg,
            },
            {
              id: 'challenges',
              label: 'تحديات',
              icon: 'flash-outline',
              activeIcon: 'flash',
              color: C.accentRose,
              softBg: C.badgeRoseBg,
            },
            {
              id: 'review',
              label: 'المراجعة',
              icon: 'book-outline',
              activeIcon: 'book',
              color: C.accentSky,
              softBg: C.badgeSkyBg,
            },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                activeOpacity={0.82}
                style={[
                  styles.bottomTab,
                  isTablet && styles.bottomTabTablet,
                  active && { backgroundColor: tab.softBg },
                ]}
              >
                <Ionicons
                  name={active ? tab.activeIcon : tab.icon}
                  size={isTablet ? 24 : 21}
                  color={active ? tab.color : C.textMuted}
                />
                <Text
                  style={{
                    color: active ? tab.color : C.textMuted,
                    fontSize: sf(isTablet ? 13.5 : 11.5, fontScale),
                    fontWeight: active ? '800' : '600',
                  }}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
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
              { backgroundColor: C.bgCard, borderColor: C.border },
              APPLE_CARD_SHADOW,
            ]}
          >
            <Text
              style={{
                color: C.text,
                fontSize: sf(15.5, fontScale),
                fontWeight: '800',
                textAlign: 'right',
              }}
            >
              اختر الدرس للمراجعة
            </Text>
            <ScrollView
              style={{ maxHeight: 340 }}
              contentContainerStyle={{ gap: 8 }}
            >
              {combinedSubjectLesson && (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedLessonId(combinedSubjectLesson.id);
                    setShowLessonPickerModal(false);
                  }}
                  style={[
                    styles.selectOption,
                    {
                      backgroundColor: C.badgeAmberBg,
                      borderColor:
                        activeLesson?.id === combinedSubjectLesson.id
                          ? C.accentAmber
                          : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: C.badgeAmberText,
                      fontSize: sf(13.5, fontScale),
                      fontWeight: '800',
                      textAlign: 'right',
                    }}
                  >
                    {combinedSubjectLesson.title} (مراجعة شاملة)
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
                        backgroundColor: selected ? C.badgeSkyBg : C.bgCardAlt,
                        borderColor: selected ? C.accentSky : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? C.badgeSkyText : C.text,
                        fontSize: sf(13.5, fontScale),
                        fontWeight: '800',
                        textAlign: 'right',
                      }}
                    >
                      {les.title}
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

      {/* ================================================================
          نافذة "اعرض المادة" المطوّرة بالكامل (لا تظهر فارغة أو سوداء أبداً!)
         ================================================================ */}
      <Modal
        visible={showMaterialModal}
        animationType="slide"
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
        onRequestClose={() => {
          stopAllAudioAndSpeech();
          setIsPlayingTeacherAudio(false);
          setShowMaterialModal(false);
        }}
      >
        <SafeAreaView
          style={[styles.container, { backgroundColor: C.bg }]}
          edges={['top', 'bottom', 'left', 'right']}
        >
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
              style={[styles.iconCircleBtn, { backgroundColor: C.bgCardAlt }]}
            >
              <Ionicons name="close" size={20} color={C.text} />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: 'flex-end', marginRight: 10 }}>
              <Text
                style={{
                  color: C.text,
                  fontSize: sf(15, fontScale),
                  fontWeight: '900',
                }}
                numberOfLines={1}
              >
                مادة الدرس
              </Text>
              <Text
                style={{
                  color: C.textMuted,
                  fontSize: sf(11.5, fontScale),
                  fontWeight: '600',
                }}
                numberOfLines={1}
              >
                {activeLesson?.subjectName}
              </Text>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={styles.materialScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* بطاقة عنوان الدرس المبهجة */}
            <View
              style={[
                styles.materialHeroCard,
                { backgroundColor: C.bgCard, borderColor: C.border },
                APPLE_CARD_SHADOW,
              ]}
            >
              <View style={styles.materialHeroTop}>
                <View
                  style={[
                    styles.materialSubjectBadge,
                    { backgroundColor: C.badgeIndigoBg },
                  ]}
                >
                  <Text
                    style={{
                      color: C.badgeIndigoText,
                      fontSize: sf(11.5, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    {activeLesson?.subjectName || 'الدرس'}
                  </Text>
                </View>
                <SmartBookIcon size={26} />
              </View>

              <Text
                style={{
                  color: C.text,
                  fontSize: sf(18, fontScale),
                  fontWeight: '900',
                  textAlign: 'right',
                  lineHeight: sf(26, fontScale),
                }}
              >
                {activeLesson?.title}
              </Text>

              <View style={styles.materialStatsRow}>
                {activeLessonImages.length > 0 && (
                  <View
                    style={[
                      styles.materialMiniPill,
                      { backgroundColor: C.badgeSkyBg },
                    ]}
                  >
                    <Ionicons
                      name="images-outline"
                      size={13}
                      color={C.badgeSkyText}
                    />
                    <Text
                      style={{
                        color: C.badgeSkyText,
                        fontSize: sf(11, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      {activeLessonImages.length} صور
                    </Text>
                  </View>
                )}
                {!!activeLesson?.pdfPreview && (
                  <View
                    style={[
                      styles.materialMiniPill,
                      { backgroundColor: C.badgeAmberBg },
                    ]}
                  >
                    <Ionicons
                      name="document-attach-outline"
                      size={13}
                      color={C.badgeAmberText}
                    />
                    <Text
                      style={{
                        color: C.badgeAmberText,
                        fontSize: sf(11, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      ملف PDF
                    </Text>
                  </View>
                )}
                {!!activeLesson?.audioPreview && (
                  <View
                    style={[
                      styles.materialMiniPill,
                      { backgroundColor: C.badgePurpleBg },
                    ]}
                  >
                    <Ionicons
                      name="mic-outline"
                      size={13}
                      color={C.badgePurpleText}
                    />
                    <Text
                      style={{
                        color: C.badgePurpleText,
                        fontSize: sf(11, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      توجيه صوتي
                    </Text>
                  </View>
                )}
                <View
                  style={[
                    styles.materialMiniPill,
                    { backgroundColor: C.badgeEmeraldBg },
                  ]}
                >
                  <Ionicons
                    name="help-circle-outline"
                    size={13}
                    color={C.badgeEmeraldText}
                  />
                  <Text
                    style={{
                      color: C.badgeEmeraldText,
                      fontSize: sf(11, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    {(activeLesson?.aiQuestions || []).length} سؤال
                  </Text>
                </View>
              </View>
            </View>

            {/* 1. التوجيه الصوتي للأستاذ إن وُجد */}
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
                activeOpacity={0.85}
                style={[
                  styles.teacherAudioCard,
                  {
                    backgroundColor: isPlayingTeacherAudio
                      ? C.accentRose
                      : C.accentPurple,
                  },
                  APPLE_SOFT_SHADOW,
                ]}
              >
                <Ionicons
                  name={isPlayingTeacherAudio ? 'stop-circle' : 'play-circle'}
                  size={26}
                  color="#FFFFFF"
                />
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: sf(14, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    {isPlayingTeacherAudio
                      ? 'إيقاف التوجيه الصوتي'
                      : 'الاستماع إلى شرح الأستاذ الصوتي'}
                  </Text>
                  <Text
                    style={{
                      color: 'rgba(255,255,255,0.85)',
                      fontSize: sf(11.5, fontScale),
                    }}
                  >
                    {activeLesson.audioName || 'تسجيل صوتي مرفق مع الدرس'}
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            {/* 2. معرض صور الدرس المتعددة بتصميم نظيف وواضح */}
            {activeLessonImages.length > 0 && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                  APPLE_CARD_SHADOW,
                ]}
              >
                <View style={styles.sectionHeaderRow}>
                  <Text
                    style={{
                      color: C.textMuted,
                      fontSize: sf(11, fontScale),
                      fontWeight: '700',
                    }}
                  >
                    اضغط على أي صورة للتكبير
                  </Text>
                  <View style={styles.sectionTitleWithIcon}>
                    <Text
                      style={{
                        color: C.text,
                        fontSize: sf(14, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      صور المادة ({activeLessonImages.length})
                    </Text>
                    <View
                      style={[
                        styles.sectionIconDot,
                        { backgroundColor: C.badgeSkyBg },
                      ]}
                    >
                      <Ionicons
                        name="images"
                        size={15}
                        color={C.badgeSkyText}
                      />
                    </View>
                  </View>
                </View>

                {activeLessonImages.map((imgUri, idx) => (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => setZoomImageUri(imgUri)}
                    activeOpacity={0.9}
                    style={[
                      styles.materialImgFrame,
                      {
                        backgroundColor: C.bgCardAlt,
                        borderColor: C.border,
                      },
                    ]}
                  >
                    <Image
                      source={{ uri: imgUri }}
                      style={styles.materialImage}
                      resizeMode="contain"
                    />
                    <View style={styles.imgCountTag}>
                      <Text style={styles.imgCountTagText}>
                        صفحة {idx + 1} من {activeLessonImages.length}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* 3. ملف PDF المرفق */}
            {!!activeLesson?.pdfPreview && (
              <TouchableOpacity
                onPress={() => handleOpenPdfNative(activeLesson.pdfPreview)}
                activeOpacity={0.85}
                style={[
                  styles.pdfCard,
                  { backgroundColor: C.badgeAmberBg },
                ]}
              >
                <Ionicons
                  name="open-outline"
                  size={19}
                  color={C.badgeAmberText}
                />
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text
                    style={{
                      color: C.badgeAmberText,
                      fontSize: sf(13.5, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    فتح ملف الدرس (PDF)
                  </Text>
                  <Text
                    style={{
                      color: C.badgeAmberText,
                      opacity: 0.8,
                      fontSize: sf(11.5, fontScale),
                    }}
                    numberOfLines={1}
                  >
                    {activeLesson.fileName || 'الدرس.pdf'}
                  </Text>
                </View>
                <Ionicons
                  name="document-text"
                  size={24}
                  color={C.badgeAmberText}
                />
              </TouchableOpacity>
            )}

            {/* 4. النص الأصلي الذي رفعه الأستاذ */}
            {!!activeLesson?.rawText?.trim() && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                  APPLE_CARD_SHADOW,
                ]}
              >
                <View style={styles.sectionTitleWithIcon}>
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(14, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    النص الأصلي للدرس
                  </Text>
                  <View
                    style={[
                      styles.sectionIconDot,
                      { backgroundColor: C.badgeSkyBg },
                    ]}
                  >
                    <Ionicons
                      name="reader"
                      size={15}
                      color={C.badgeSkyText}
                    />
                  </View>
                </View>
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(14, fontScale),
                    textAlign: 'right',
                    lineHeight: sf(25, fontScale),
                  }}
                >
                  {activeLesson.rawText}
                </Text>
              </View>
            )}

            {/* 5. الملخص الذكي (يظهر دائماً لكي لا تكون الصفحة فارغة أبداً!) */}
            {!!activeLesson?.aiSummary && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                  APPLE_CARD_SHADOW,
                ]}
              >
                <View style={styles.sectionTitleWithIcon}>
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(14, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    الملخص الذكي للدرس
                  </Text>
                  <View
                    style={[
                      styles.sectionIconDot,
                      { backgroundColor: C.badgeIndigoBg },
                    ]}
                  >
                    <Ionicons
                      name="sparkles"
                      size={15}
                      color={C.badgeIndigoText}
                    />
                  </View>
                </View>
                <Text
                  style={{
                    color: C.textSecondary,
                    fontSize: sf(14, fontScale),
                    textAlign: 'right',
                    lineHeight: sf(25, fontScale),
                  }}
                >
                  {stripMarkdownBold(activeLesson.aiSummary)}
                </Text>
              </View>
            )}

            {/* 6. النقاط الذهبية للامتحان */}
            {hasAnyKeyPoints && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                  APPLE_CARD_SHADOW,
                ]}
              >
                <View style={styles.sectionTitleWithIcon}>
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(14, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    أهم النقاط الذهبية
                  </Text>
                  <View
                    style={[
                      styles.sectionIconDot,
                      { backgroundColor: C.badgeEmeraldBg },
                    ]}
                  >
                    <Ionicons
                      name="checkmark-done"
                      size={15}
                      color={C.badgeEmeraldText}
                    />
                  </View>
                </View>
                <View style={{ gap: 8 }}>
                  {activeLesson.aiKeyPoints.map((pt, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.keyPointPill,
                        { backgroundColor: C.bgCardAlt },
                      ]}
                    >
                      <Text
                        style={{
                          color: C.text,
                          fontSize: sf(13.5, fontScale),
                          textAlign: 'right',
                          lineHeight: sf(22, fontScale),
                        }}
                      >
                        {stripMarkdownBold(pt)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* 7. النصيحة الذهبية */}
            {!!activeLesson?.aiGoldenTip && (
              <View
                style={[
                  styles.goldenTipCard,
                  { backgroundColor: C.badgeAmberBg },
                ]}
              >
                <View style={styles.sectionTitleWithIcon}>
                  <Text
                    style={{
                      color: C.badgeAmberText,
                      fontSize: sf(13.5, fontScale),
                      fontWeight: '900',
                    }}
                  >
                    نصيحة ذهبية للامتحان
                  </Text>
                  <Ionicons name="bulb" size={18} color={C.badgeAmberText} />
                </View>
                <Text
                  style={{
                    color: C.badgeAmberText,
                    fontSize: sf(13.5, fontScale),
                    fontWeight: '700',
                    textAlign: 'right',
                    lineHeight: sf(23, fontScale),
                  }}
                >
                  {stripMarkdownBold(activeLesson.aiGoldenTip)}
                </Text>
              </View>
            )}

            {/* أزرار سريعة للانتقال المباشر من عرض المادة إلى الكويز أو التحدي */}
            <View style={styles.aiActionsRow}>
              <TouchableOpacity
                onPress={() => {
                  setShowMaterialModal(false);
                  handleStartChallengeFromChat();
                }}
                style={[
                  styles.primaryBtn,
                  { flex: 1, backgroundColor: C.accentRose },
                ]}
              >
                <Ionicons name="flash" size={16} color="#FFFFFF" />
                <Text
                  style={{
                    color: '#FFFFFF',
                    fontSize: sf(13, fontScale),
                    fontWeight: '800',
                  }}
                >
                  تحدي الأصدقاء
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setShowMaterialModal(false);
                  handleOpenQuizFromChat();
                }}
                style={[
                  styles.primaryBtn,
                  { flex: 1, backgroundColor: C.accentEmerald },
                ]}
              >
                <Ionicons name="ribbon" size={16} color="#FFFFFF" />
                <Text
                  style={{
                    color: '#FFFFFF',
                    fontSize: sf(13, fontScale),
                    fontWeight: '800',
                  }}
                >
                  ابدأ كويز الدرس
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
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
              { backgroundColor: C.bgCard, borderColor: C.border },
              APPLE_CARD_SHADOW,
            ]}
          >
            <Text
              style={{
                color: C.text,
                fontSize: sf(15.5, fontScale),
                fontWeight: '800',
                textAlign: 'right',
              }}
            >
              دعوات التحدي المباشرة ({pendingInvitations.length})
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
                      fontWeight: '800',
                      textAlign: 'right',
                    }}
                  >
                    يدعوك {room.hostName} لتحدي في «{room.lessonTitle}»
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() =>
                        declineChallengeInvitation(room.id, student.id)
                      }
                      style={[
                        styles.aiQuickBtn,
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
                      onPress={() => {
                        acceptChallengeInvitation(room.id, student.id);
                        setShowInvitesModal(false);
                        setActiveRoomId(room.id);
                        setChallengesSubTab('friends');
                        setActiveTab('challenges');
                      }}
                      style={[
                        styles.aiQuickBtn,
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
                        قبول التحدي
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
        onDeleteAccount={() => {
          if (student?.id) deleteStudent(student.id);
          onLogout?.();
        }}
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
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <AppDialogModal
        visible={!!dialog?.visible}
        onClose={closeDialog}
        title={dialog?.title}
        subtitle={dialog?.subtitle}
        subtitleThin={dialog?.subtitleThin}
        icon={dialog?.icon}
        iconColor={dialog?.iconColor}
        iconBg={dialog?.iconBg}
        buttons={dialog?.buttons}
        theme={theme}
        fontScale={fontScale}
      />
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
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    gap: 8,
  },
  headerTablet: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    gap: 12,
  },
  studentHeaderRight: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 7,
  },
  pointsPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pointsPillTablet: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  iconCircleBtn: {
    width: 35,
    height: 35,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconCircleBtnTablet: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  controlsArea: {
    paddingTop: 10,
    paddingHorizontal: 14,
  },
  subjectPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  subjectPillTablet: {
    paddingHorizontal: 20,
    paddingVertical: 11,
  },
  lessonBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    marginBottom: 8,
  },
  lessonUtilBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonUtilBtnTablet: {
    width: 50,
    height: 50,
    borderRadius: 16,
  },
  lessonSelectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  lessonSelectBtnTablet: {
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 16,
    gap: 10,
  },
  chatScrollContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 18,
  },
  welcomeWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 10,
  },
  welcomeIconBox: {
    width: 78,
    height: 78,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeIconBoxTablet: {
    width: 96,
    height: 96,
    borderRadius: 28,
  },
  startersWrap: {
    width: '100%',
    gap: 8,
    marginTop: 8,
  },
  startersWrapTablet: {
    maxWidth: 740,
    alignSelf: 'center',
    gap: 13,
    marginTop: 14,
  },
  startersRow: {
    width: '100%',
    flexDirection: 'row-reverse',
    gap: 8,
  },
  starterGridCard: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  starterGridCardTablet: {
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingVertical: 22,
    gap: 12,
  },
  starterFullCard: {
    width: '100%',
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  starterFullCardTablet: {
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingVertical: 20,
    gap: 12,
  },
  userBubbleWrap: {
    alignItems: 'flex-start',
  },
  userBubble: {
    maxWidth: '86%',
    borderRadius: 20,
    borderTopLeftRadius: 6,
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
  aiBubble: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 15,
    gap: 11,
  },
  aiBubbleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listenCapsule: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  aiActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  aiQuickBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    gap: 5,
    borderRadius: 13,
    paddingVertical: 10,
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
    borderRadius: 16,
    borderWidth: 1,
  },
  chatInputOuter: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  chatInputBarInner: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 9,
  },
  chatInputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 22,
    paddingLeft: 14,
    paddingRight: 11,
    paddingVertical: 3,
    minHeight: 44,
  },
  chatInputPillTablet: {
    borderRadius: 27,
    paddingLeft: 18,
    paddingRight: 15,
    paddingVertical: 5,
    minHeight: 54,
    gap: 10,
  },
  chatInputLogoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatInput: {
    flex: 1,
    paddingVertical: 7,
    maxHeight: 104,
    fontWeight: '600',
  },
  sendCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendCircleBtnTablet: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  bottomBarOuter: {
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bottomBarInner: {
    flexDirection: 'row',
    gap: 8,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 16,
    gap: 3,
  },
  bottomTabTablet: {
    paddingVertical: 11,
    borderRadius: 18,
    gap: 4,
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  statusHeroBadge: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectOption: {
    borderWidth: 1.5,
    borderRadius: 15,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  primaryBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    borderRadius: 15,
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
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  materialScrollContent: {
    padding: 16,
    paddingBottom: 34,
    gap: 14,
  },
  materialHeroCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  materialHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  materialSubjectBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  materialStatsRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 2,
  },
  materialMiniPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  teacherAudioCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
    borderRadius: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  sectionIconDot: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  materialImgFrame: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  materialImage: {
    width: '100%',
    height: 280,
    backgroundColor: '#FFFFFF',
  },
  imgCountTag: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  imgCountTagText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  pdfCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
    borderRadius: 20,
  },
  keyPointPill: {
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  goldenTipCard: {
    borderRadius: 22,
    padding: 16,
    gap: 8,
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
  liveInviteBanner: {
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  liveInviteActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveInviteBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveInviteInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 9,
  },
  liveInviteIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
