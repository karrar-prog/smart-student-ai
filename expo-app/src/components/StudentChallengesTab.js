import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AvatarBadge } from './RareAvatars';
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
  addPointsToStudent,
  createChallengeRoom,
  inviteStudentToChallengeRoom,
  acceptChallengeInvitation,
  declineChallengeInvitation,
  addBotToChallengeRoom,
  startChallengeGame,
  cancelChallengeRoom,
  submitPlayerRoomAnswer,
  advanceOrFinishChallengeRoom,
  normalizeStudentName,
} from '../services/dbService';

function normalizeArabicSearch(str = '') {
  return normalizeStudentName(str)
    .replace(/انكليز/g, 'انجليز')
    .replace(/انقليز/g, 'انجليز')
    .replace(/ك/g, 'ق');
}

function shuffleArray(arr = []) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function StudentChallengesTab({
  student,
  dbState,
  lessons = [],
  classmates = [],
  pendingInvitations = [],
  activeRoomId,
  setActiveRoomId,
  initialSubTab = 'friends',
  initialQuizLesson = null,
  onClearInitialQuiz,
  theme = 'dark',
  fontScale = DEFAULT_FONT_SCALE,
}) {
  const C = getThemePalette(theme);
  const { isTablet, contentMaxWidth } = useTabletLayout();
  const [subTab, setSubTab] = useState(initialSubTab); // 'friends' | 'quiz'
  const [searchQuery, setSearchQuery] = useState('');
  const [challengeTier, setChallengeTier] = useState('standard'); // 'standard' | 'champions'
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showInlineInvite, setShowInlineInvite] = useState(true);
  const [inviteSearch, setInviteSearch] = useState('');
  const [dialog, setDialog] = useState(null);

  const closeDialog = () => setDialog(null);
  const openDialog = (config) => setDialog({ visible: true, ...config });

  // حالة الامتحان السريع
  const [quizLesson, setQuizLesson] = useState(null);
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizSelected, setQuizSelected] = useState(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  // عداد 3-2-1 قبل بدء المسابقة + مؤقت السؤال 15 ثانية
  const [countdownNum, setCountdownNum] = useState(null);
  const lastStartedRoomRef = useRef(null);
  const [questionTimer, setQuestionTimer] = useState(15);
  const [roomSelectedOption, setRoomSelectedOption] = useState(null);
  const [lobbyCountdown, setLobbyCountdown] = useState(null);

  const activeRoom = (dbState?.rooms || []).find((r) => r.id === activeRoomId);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (initialQuizLesson) {
      startQuickQuizForLesson(initialQuizLesson);
      onClearInitialQuiz?.();
    }
  }, [initialQuizLesson]);

  // إغلاق غرفة الانتظار بعد 30 ثانية إذا لم يقبل أحد الدعوة
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'waiting' || !activeRoom.inviteStartedAt) {
      setLobbyCountdown(null);
      return;
    }
    const tick = () => {
      const elapsed = Math.floor((Date.now() - activeRoom.inviteStartedAt) / 1000);
      const rem = Math.max(0, 30 - elapsed);
      setLobbyCountdown(rem);
      if (rem === 0 && activeRoom.hostId === student?.id) {
        cancelChallengeRoom(activeRoom.id);
        setActiveRoomId(null);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [activeRoom?.id, activeRoom?.status, activeRoom?.inviteStartedAt]);

  // عد تنازلي 3-2-1 غير قابل للإلغاء عند بدء اللعب
  useEffect(() => {
    if (
      activeRoom &&
      activeRoom.status === 'playing' &&
      lastStartedRoomRef.current !== activeRoom.id
    ) {
      lastStartedRoomRef.current = activeRoom.id;
      setCountdownNum(3);
      const t1 = setTimeout(() => setCountdownNum(2), 900);
      const t2 = setTimeout(() => setCountdownNum(1), 1800);
      const t3 = setTimeout(() => setCountdownNum(null), 2600);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }
  }, [activeRoom?.id, activeRoom?.status]);

  // مؤقت السؤال الحي (15 ثانية) والتقدم التلقائي للسؤال التالي
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'playing' || countdownNum !== null) {
      return;
    }
    setRoomSelectedOption(null);
    const qIdx = activeRoom.currentQuestionIndex || 0;
    const startedAt = activeRoom.questionStartedAt || Date.now();

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      const rem = Math.max(0, 15 - elapsed);
      setQuestionTimer(rem);
      if (rem === 0 && activeRoom.hostId === student?.id) {
        advanceOrFinishChallengeRoom(activeRoom.id, qIdx);
      }
    }, 500);

    return () => clearInterval(interval);
  }, [
    activeRoom?.id,
    activeRoom?.status,
    activeRoom?.currentQuestionIndex,
    activeRoom?.questionStartedAt,
    countdownNum,
  ]);

  // الانتقال التلقائي إذا أجاب جميع اللاعبين في الغرفة
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'playing' || countdownNum !== null) {
      return;
    }
    const qIdx = activeRoom.currentQuestionIndex || 0;
    const allAnswered =
      (activeRoom.players || []).length > 0 &&
      activeRoom.players.every((p) => (p.lastAnsweredQuestion ?? -1) >= qIdx);
    if (allAnswered && activeRoom.hostId === student?.id) {
      const t = setTimeout(() => {
        advanceOrFinishChallengeRoom(activeRoom.id, qIdx);
      }, 950);
      return () => clearTimeout(t);
    }
  }, [activeRoom?.players, activeRoom?.currentQuestionIndex, activeRoom?.status, countdownNum]);

  const filteredLessons = useMemo(() => {
    const q = normalizeArabicSearch(searchQuery);
    if (!q) return lessons;
    return lessons.filter((les) => {
      const hay = normalizeArabicSearch(`${les.title} ${les.subjectName}`);
      return hay.includes(q);
    });
  }, [lessons, searchQuery]);

  const startQuickQuizForLesson = (les) => {
    const qs = shuffleArray(les?.aiQuestions || []).slice(0, 5);
    if (qs.length === 0) {
      openDialog({
        title: 'لا توجد أسئلة متوفرة',
        subtitle: 'هذا الدرس لا يحتوي على أسئلة اختبار حالياً.',
        icon: 'help-circle-outline',
        iconColor: C.accentAmber,
        iconBg: C.badgeAmberBg,
        buttons: [{ text: 'حسناً', variant: 'primary', onPress: closeDialog }],
      });
      return;
    }
    setSubTab('quiz');
    setQuizLesson(les);
    setQuizQuestions(qs);
    setQuizIdx(0);
    setQuizSelected(null);
    setQuizCorrectCount(0);
    setQuizFinished(false);
  };

  const handleAnswerQuickQuiz = (optIdx) => {
    if (quizSelected !== null) return;
    setQuizSelected(optIdx);
    const currentQ = quizQuestions[quizIdx];
    const isRight = optIdx === currentQ.correctIndex;
    const nextCorrect = isRight ? quizCorrectCount + 1 : quizCorrectCount;
    if (isRight) setQuizCorrectCount(nextCorrect);

    setTimeout(() => {
      if (quizIdx + 1 < quizQuestions.length) {
        setQuizIdx(quizIdx + 1);
        setQuizSelected(null);
      } else {
        setQuizFinished(true);
        const earnedPts = nextCorrect * 4;
        if (student?.id) {
          addPointsToStudent(student.id, earnedPts, false, true);
        }
      }
    }, 1050);
  };

  const handleCreateRoom = (les) => {
    if (challengeTier === 'champions' && (student?.points || 0) < 100) {
      openDialog({
        title: 'بطولة النخبة مقفولة',
        subtitle: 'تحتاج إلى 100 نقطة على الأقل لفتح بطولة النخبة (+100 نقطة).',
        icon: 'lock-closed-outline',
        iconColor: C.accentAmber,
        iconBg: C.badgeAmberBg,
        buttons: [{ text: 'حسناً', variant: 'primary', onPress: closeDialog }],
      });
      return;
    }
    if (!les?.aiQuestions?.length) {
      openDialog({
        title: 'لا توجد أسئلة',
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
      lesson: les,
      challengeTier,
    });
    setShowInlineInvite(true);
    setInviteSearch('');
    setActiveRoomId(created.id);
  };

  const handleStartRoom = () => {
    if (!activeRoom) return;
    const players = activeRoom.players || [];
    if (players.length < 2) {
      openDialog({
        title: 'لا يمكنك البدء بعد',
        subtitle:
          'لم تدعُ أي شخص للمسابقة بعد. يمكنك دعوة أصدقائك أو اللعب مع الذكاء الاصطناعي.',
        icon: 'people-outline',
        iconColor: C.accentAmber,
        iconBg: C.badgeAmberBg,
        buttons: [
          {
            text: 'دعوة أصدقاء',
            variant: 'primary',
            onPress: () => {
              closeDialog();
              setShowInlineInvite(true);
              setShowInviteModal(true);
            },
          },
          {
            text: 'حسناً',
            variant: 'secondary',
            onPress: closeDialog,
          },
        ],
      });
      return;
    }
    const readyCount = players.filter((p) => p.hasAccepted !== false).length;
    if (readyCount < 2) {
      openDialog({
        title: 'بانتظار قبول الدعوة',
        subtitle:
          'لم يقبل أي صديق الدعوة بعد. انتظر قليلاً أو اختر اللعب مع الذكاء الاصطناعي للبدء فوراً.',
        icon: 'time-outline',
        iconColor: C.accentAmber,
        iconBg: C.badgeAmberBg,
        buttons: [
          {
            text: 'العب مع الذكاء الاصطناعي',
            variant: 'emerald',
            onPress: () => {
              closeDialog();
              addBotToChallengeRoom(activeRoom.id);
            },
          },
          {
            text: 'انتظار',
            variant: 'secondary',
            onPress: closeDialog,
          },
        ],
      });
      return;
    }
    startChallengeGame(activeRoom.id);
  };

  const handleRoomAnswer = (optIdx) => {
    if (!activeRoom || roomSelectedOption !== null || countdownNum !== null) return;
    const qIdx = activeRoom.currentQuestionIndex || 0;
    const currentQ = activeRoom.questions?.[qIdx];
    if (!currentQ) return;
    setRoomSelectedOption(optIdx);
    submitPlayerRoomAnswer({
      roomId: activeRoom.id,
      playerId: student.id,
      questionIndex: qIdx,
      isCorrect: optIdx === currentQ.correctIndex,
      timeRemainingSec: questionTimer,
    });
  };

  // ========================
  // شاشة غرفة التحدي النشطة
  // ========================
  if (activeRoom) {
    const isHost = activeRoom.hostId === student?.id;
    const currentQ = activeRoom.questions?.[activeRoom.currentQuestionIndex || 0];
    // إظهار زملاء نفس المرحلة الدراسية والمدرسة فقط
    const allStagePeers = classmates.filter(
      (c) =>
        c.id !== student?.id &&
        c.stageId === student?.stageId &&
        c.schoolId === student?.schoolId
    );
    const normInviteQ = normalizeArabicSearch(inviteSearch);
    const filteredStagePeers = normInviteQ
      ? allStagePeers.filter((c) =>
          normalizeArabicSearch(c.name).includes(normInviteQ)
        )
      : allStagePeers;
    const totalInvitePeers = allStagePeers.length;

    return (
      <View style={[styles.container, { backgroundColor: C.bg }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isTablet && {
              padding: 24,
              gap: 16,
              maxWidth: contentMaxWidth,
              width: '100%',
              alignSelf: 'center',
            },
          ]}
        >
          {/* حالة الانتظار (Lobby) */}
          {activeRoom.status === 'waiting' && (
            <View
              style={[
                styles.card,
                { backgroundColor: C.bgCard, borderColor: C.border },
              ]}
            >
              <View style={styles.lobbyHeader}>
                <TouchableOpacity
                  onPress={() => {
                    if (isHost) cancelChallengeRoom(activeRoom.id);
                    setActiveRoomId(null);
                  }}
                  style={[styles.smallBtn, { backgroundColor: C.badgeRoseBg }]}
                >
                  <Text
                    style={{
                      color: C.badgeRoseText,
                      fontSize: sf(12, fontScale),
                      fontWeight: '900',
                    }}
                  >
                    إلغاء الغرفة
                  </Text>
                </TouchableOpacity>
                <View style={[styles.codeBadge, { backgroundColor: C.badgeIndigoBg }]}>
                  <Text
                    style={{
                      color: C.badgeIndigoText,
                      fontSize: sf(13, fontScale),
                      fontWeight: '900',
                    }}
                  >
                    ⚔️ غرفة التحدي
                  </Text>
                </View>
              </View>

              <Text
                style={{
                  color: C.text,
                  fontSize: sf(16, fontScale),
                  fontWeight: '900',
                  textAlign: 'center',
                }}
              >
                ⚔️ {activeRoom.lessonTitle}
              </Text>
              <Text
                style={{
                  color: C.accentAmber,
                  fontSize: sf(12.5, fontScale),
                  fontWeight: '800',
                  textAlign: 'center',
                }}
              >
                {activeRoom.challengeTier === 'champions'
                  ? '🏆 بطولة النخبة (+100 نقطة للفائز)'
                  : '⚡ التحدي القياسي (+50 نقطة للفائز)'}
              </Text>

              {lobbyCountdown !== null && (
                <Text
                  style={{
                    color: C.accentRose,
                    fontSize: sf(12.5, fontScale),
                    fontWeight: '900',
                    textAlign: 'center',
                  }}
                >
                  ⏳ بانتظار قبول الأصدقاء: {lobbyCountdown} ثانية
                </Text>
              )}

              {/* قائمة اللاعبين في الغرفة */}
              <View style={{ gap: 8, marginVertical: 4 }}>
                <Text
                  style={{
                    color: C.textSecondary,
                    fontSize: sf(12.5, fontScale),
                    fontWeight: '800',
                    textAlign: 'right',
                  }}
                >
                  اللاعبون المنضمون ({activeRoom.players.length}):
                </Text>
                {activeRoom.players.map((p) => (
                  <View
                    key={p.id}
                    style={[
                      styles.playerRow,
                      { backgroundColor: C.bgCardAlt, borderColor: C.border },
                    ]}
                  >
                    <Text
                      style={{
                        color:
                          p.hasAccepted === false
                            ? C.accentAmber
                            : C.accentEmerald,
                        fontSize: sf(11.5, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      {p.hasAccepted === false ? '⏳ بانتظار القبول' : '✅ جاهز'}
                    </Text>
                    <Text
                      style={{
                        color: C.text,
                        fontSize: sf(13.5, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      {p.name} {p.id === activeRoom.hostId ? '👑' : ''}
                    </Text>
                  </View>
                ))}
              </View>

              {isHost && (
                <View style={{ gap: 10 }}>
                  <View style={styles.rowBtns}>
                    <TouchableOpacity
                      onPress={() => addBotToChallengeRoom(activeRoom.id)}
                      style={[
                        styles.actionBtn,
                        {
                          backgroundColor: C.bgCardAlt,
                          borderWidth: 1,
                          borderColor: C.borderStrong,
                        },
                      ]}
                      activeOpacity={0.82}
                    >
                      <Text
                        style={{
                          color: C.text,
                          fontSize: sf(11.5, fontScale),
                          fontWeight: '800',
                          textAlign: 'center',
                        }}
                      >
                        🤖 العب مع الذكاء الاصطناعي
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setShowInlineInvite((prev) => !prev)}
                      style={[
                        styles.actionBtn,
                        { backgroundColor: C.accentIndigo },
                      ]}
                      activeOpacity={0.82}
                    >
                      <Text
                        style={{
                          color: '#ffffff',
                          fontSize: sf(12, fontScale),
                          fontWeight: '900',
                          textAlign: 'center',
                        }}
                      >
                        + دعوة أصدقاء ({totalInvitePeers})
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* قائمة دعوة الأصدقاء المباشرة فور إنشاء المسابقة */}
                  {showInlineInvite && (
                    <View
                      style={[
                        styles.inlineInviteBox,
                        {
                          backgroundColor: C.bgCardAlt,
                          borderColor: C.border,
                        },
                      ]}
                    >
                      <View style={styles.lobbyHeader}>
                        <TouchableOpacity
                          onPress={() => setShowInviteModal(true)}
                          style={[
                            styles.miniExpandBtn,
                            { backgroundColor: C.badgeIndigoBg },
                          ]}
                        >
                          <Text
                            style={{
                              color: C.badgeIndigoText,
                              fontSize: sf(10.5, fontScale),
                              fontWeight: '800',
                            }}
                          >
                            عرض الكل
                          </Text>
                        </TouchableOpacity>
                        <Text
                          style={{
                            color: C.text,
                            fontSize: sf(12.5, fontScale),
                            fontWeight: '800',
                          }}
                        >
                          👥 ادعُ أصدقاءك للمسابقة
                        </Text>
                      </View>

                      {totalInvitePeers > 3 && (
                        <View
                          style={[
                            styles.inviteSearchRow,
                            {
                              backgroundColor: C.bgCard,
                              borderColor: C.border,
                            },
                          ]}
                        >
                          {!!inviteSearch && (
                            <TouchableOpacity
                              onPress={() => setInviteSearch('')}
                            >
                              <Ionicons
                                name="close-circle"
                                size={16}
                                color={C.textMuted}
                              />
                            </TouchableOpacity>
                          )}
                          <TextInput
                            value={inviteSearch}
                            onChangeText={setInviteSearch}
                            placeholder="ابحث عن اسم صديق..."
                            placeholderTextColor={C.textMuted}
                            textAlign="right"
                            style={{
                              flex: 1,
                              color: C.text,
                              fontSize: sf(12.5, fontScale),
                              fontWeight: '600',
                              paddingVertical: 6,
                            }}
                          />
                          <Ionicons
                            name="search"
                            size={15}
                            color={C.textMuted}
                          />
                        </View>
                      )}

                      {filteredStagePeers.length === 0 ? (
                        <Text
                          style={{
                            color: C.textMuted,
                            fontSize: sf(12, fontScale),
                            textAlign: 'center',
                            paddingVertical: 10,
                          }}
                        >
                          لا يوجد زملاء آخرون في مرحلتك الدراسية حالياً. يمكنك الضغط على
                          العب مع الذكاء الاصطناعي للبدء فوراً!
                        </Text>
                      ) : (
                        <View style={{ gap: 7 }}>
                          {filteredStagePeers.slice(0, 6).map((friend) => {
                            const invited = activeRoom.players.some(
                              (p) => p.id === friend.id
                            );
                            return (
                              <View
                                key={friend.id}
                                style={[
                                  styles.playerRow,
                                  {
                                    backgroundColor: C.bgCard,
                                    borderColor: C.border,
                                  },
                                ]}
                              >
                                <TouchableOpacity
                                  disabled={invited}
                                  onPress={() =>
                                    inviteStudentToChallengeRoom(
                                      activeRoom.id,
                                      friend
                                    )
                                  }
                                  style={[
                                    styles.smallBtn,
                                    {
                                      backgroundColor: invited
                                        ? C.badgeEmeraldBg
                                        : C.accentIndigo,
                                      paddingVertical: 7,
                                      paddingHorizontal: 12,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={{
                                      color: invited
                                        ? C.badgeEmeraldText
                                        : '#ffffff',
                                      fontSize: sf(11.5, fontScale),
                                      fontWeight: '800',
                                    }}
                                  >
                                    {invited ? 'تمت الدعوة ✓' : 'دعوة +'}
                                  </Text>
                                </TouchableOpacity>

                                <View
                                  style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 8,
                                    flex: 1,
                                    justifyContent: 'flex-end',
                                  }}
                                >
                                  <Text
                                    style={{
                                      color: C.text,
                                      fontSize: sf(12.5, fontScale),
                                      fontWeight: '800',
                                    }}
                                    numberOfLines={1}
                                  >
                                    {friend.name}
                                  </Text>
                                  <AvatarBadge
                                    avatar={friend.avatar}
                                    size={30}
                                    bgColor={
                                      COLOR_THEMES[friend.profileColor]
                                        ?.primary || C.accentIndigo
                                    }
                                    borderRadius={10}
                                  />
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  )}

                  <TouchableOpacity
                    onPress={handleStartRoom}
                    style={[
                      styles.startChallengeBtn,
                      isTablet && styles.startChallengeBtnTablet,
                      { backgroundColor: C.accentEmerald },
                    ]}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="play"
                      size={isTablet ? 24 : 21}
                      color="#ffffff"
                    />
                    <Text
                      style={{
                        color: '#ffffff',
                        fontSize: sf(isTablet ? 19 : 16.5, fontScale),
                        fontWeight: '900',
                      }}
                    >
                      ابدأ التحدي الآن!
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* حالة اللعب الحي */}
          {activeRoom.status === 'playing' && currentQ && (
            <View style={{ gap: 12 }}>
              <View style={styles.liveTopBar}>
                <View
                  style={[
                    styles.timerBadge,
                    {
                      backgroundColor:
                        questionTimer <= 5 ? C.badgeRoseBg : C.badgeAmberBg,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color:
                        questionTimer <= 5
                          ? C.badgeRoseText
                          : C.badgeAmberText,
                      fontSize: sf(14, fontScale),
                      fontWeight: '900',
                    }}
                  >
                    ⏱ {questionTimer} ث
                  </Text>
                </View>
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(13.5, fontScale),
                    fontWeight: '900',
                  }}
                >
                  السؤال {(activeRoom.currentQuestionIndex || 0) + 1} من{' '}
                  {(activeRoom.questions || []).length}
                </Text>
              </View>

              {/* نقاط المنافسين المباشرة */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  minWidth: '100%',
                  flexGrow: 1,
                  flexDirection: 'row-reverse',
                  justifyContent: 'flex-start',
                  gap: 8,
                }}
              >
                {[...activeRoom.players]
                  .sort((a, b) => b.score - a.score)
                  .map((p) => (
                    <View
                      key={p.id}
                      style={[
                        styles.scorePill,
                        {
                          backgroundColor:
                            p.id === student?.id
                              ? C.badgeIndigoBg
                              : C.bgCard,
                          borderColor:
                            p.id === student?.id ? C.accentIndigo : C.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: C.text,
                          fontSize: sf(11.5, fontScale),
                          fontWeight: '800',
                        }}
                      >
                        {p.name}: {p.score}
                      </Text>
                    </View>
                  ))}
              </ScrollView>

              <View
                style={[
                  styles.card,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                ]}
              >
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(15.5, fontScale),
                    fontWeight: '900',
                    textAlign: 'right',
                    lineHeight: sf(24, fontScale),
                  }}
                >
                  {currentQ.question}
                </Text>

                <View style={{ gap: 8, marginTop: 6 }}>
                  {(currentQ.options || []).map((opt, oi) => {
                    const picked = roomSelectedOption === oi;
                    const answered = roomSelectedOption !== null;
                    const isRight = oi === currentQ.correctIndex;
                    let bg = C.bgCardAlt;
                    let border = C.border;
                    if (answered) {
                      if (isRight) {
                        bg = C.badgeEmeraldBg;
                        border = C.accentEmerald;
                      } else if (picked) {
                        bg = C.badgeRoseBg;
                        border = C.accentRose;
                      }
                    }
                    return (
                      <TouchableOpacity
                        key={oi}
                        disabled={answered}
                        onPress={() => handleRoomAnswer(oi)}
                        style={[
                          styles.optBtn,
                          { backgroundColor: bg, borderColor: border },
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
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {roomSelectedOption !== null && !!currentQ.explanation && (
                  <View
                    style={[
                      styles.explainBox,
                      { backgroundColor: C.badgeSkyBg },
                    ]}
                  >
                    <Text
                      style={{
                        color: C.badgeSkyText,
                        fontSize: sf(12, fontScale),
                        fontWeight: '700',
                        textAlign: 'right',
                      }}
                    >
                      💡 {currentQ.explanation}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* شاشة منصة التتويج بعد الانتهاء */}
          {activeRoom.status === 'finished' && (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: C.bgCard,
                  borderColor: C.accentAmber,
                  alignItems: 'center',
                },
              ]}
            >
              <Text style={{ fontSize: 44 }}>🏆</Text>
              <Text
                style={{
                  color: C.text,
                  fontSize: sf(18, fontScale),
                  fontWeight: '900',
                }}
              >
                انتهى التحدي!
              </Text>
              <Text
                style={{
                  color: C.accentAmber,
                  fontSize: sf(14, fontScale),
                  fontWeight: '800',
                }}
              >
                الفائز بالمركز الأول: {activeRoom.winnerName}
              </Text>

              <View style={{ width: '100%', gap: 8, marginTop: 8 }}>
                {[...activeRoom.players]
                  .sort((a, b) => b.score - a.score)
                  .map((p, idx) => (
                    <View
                      key={p.id}
                      style={[
                        styles.playerRow,
                        { backgroundColor: C.bgCardAlt, borderColor: C.border },
                      ]}
                    >
                      <Text
                        style={{
                          color: C.accentEmerald,
                          fontSize: sf(12, fontScale),
                          fontWeight: '900',
                        }}
                      >
                        +{p.rewardPoints || 0} 💎 ({p.score} نقطة)
                      </Text>
                      <Text
                        style={{
                          color: C.text,
                          fontSize: sf(13.5, fontScale),
                          fontWeight: '900',
                        }}
                      >
                        {idx === 0 ? '🥇 ' : idx === 1 ? '🥈 ' : idx === 2 ? '🥉 ' : ''}
                        {p.name}
                      </Text>
                    </View>
                  ))}
              </View>

              <TouchableOpacity
                onPress={() => setActiveRoomId(null)}
                style={[
                  styles.startBtn,
                  { backgroundColor: C.accentIndigo, width: '100%', marginTop: 8 },
                ]}
              >
                <Text
                  style={{
                    color: '#ffffff',
                    fontSize: sf(14, fontScale),
                    fontWeight: '900',
                  }}
                >
                  العودة لقائمة التحديات
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>

        {/* نافذة دعوة الأصدقاء */}
        <Modal
          visible={showInviteModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowInviteModal(false)}
        >
          <View style={[styles.modalOverlay, { backgroundColor: C.bgOverlay }]}>
            <View
              style={[
                styles.inviteCard,
                { backgroundColor: C.bgCard, borderColor: C.borderStrong },
              ]}
            >
              <View style={styles.lobbyHeader}>
                <TouchableOpacity onPress={() => setShowInviteModal(false)}>
                  <Ionicons name="close" size={22} color={C.textMuted} />
                </TouchableOpacity>
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(15, fontScale),
                    fontWeight: '900',
                  }}
                >
                  👥 دعوة زملاء صفك للتحدي
                </Text>
              </View>
              <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 8 }}>
                {filteredStagePeers.length === 0 ? (
                  <Text
                    style={{
                      color: C.textMuted,
                      fontSize: sf(13, fontScale),
                      textAlign: 'center',
                      paddingVertical: 20,
                    }}
                  >
                    لا يوجد زملاء آخرون في مرحلتك الدراسية حالياً. يمكنك الضغط على العب مع الذكاء الاصطناعي 🤖!
                  </Text>
                ) : (
                  filteredStagePeers.map((friend) => {
                    const invited = activeRoom.players.some(
                      (p) => p.id === friend.id
                    );
                    return (
                      <View
                        key={friend.id}
                        style={[
                          styles.playerRow,
                          { backgroundColor: C.bgCardAlt, borderColor: C.border },
                        ]}
                      >
                        <TouchableOpacity
                          disabled={invited}
                          onPress={() => {
                            inviteStudentToChallengeRoom(activeRoom.id, friend);
                          }}
                          style={[
                            styles.smallBtn,
                            {
                              backgroundColor: invited
                                ? C.badgeEmeraldBg
                                : C.accentIndigo,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              color: invited ? C.badgeEmeraldText : '#ffffff',
                              fontSize: sf(12, fontScale),
                              fontWeight: '900',
                            }}
                          >
                            {invited ? 'تمت الدعوة ✓' : 'إرسال دعوة'}
                          </Text>
                        </TouchableOpacity>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text
                            style={{
                              color: C.text,
                              fontSize: sf(13, fontScale),
                              fontWeight: '800',
                            }}
                          >
                            {friend.name}
                          </Text>
                          <AvatarBadge
                            avatar={friend.avatar}
                            size={32}
                            bgColor={
                              COLOR_THEMES[friend.profileColor]?.primary ||
                              C.accentIndigo
                            }
                          />
                        </View>
                      </View>
                    );
                  })
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* عد تنازلي 3-2-1 قبل بدء المسابقة */}
        <Modal visible={countdownNum !== null} transparent animationType="fade">
          <View style={styles.countdownOverlay}>
            <Text style={styles.countdownTitle}>استعد للانطلاق! ⚔️</Text>
            <Text style={styles.countdownBig}>{countdownNum}</Text>
          </View>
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

  // ========================
  // شاشة الامتحان السريع النشط
  // ========================
  if (quizLesson) {
    const currentQ = quizQuestions[quizIdx];
    return (
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isTablet && {
            padding: 24,
            gap: 16,
            maxWidth: contentMaxWidth,
            width: '100%',
            alignSelf: 'center',
          },
        ]}
      >
        {quizFinished ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: C.bgCard,
                borderColor: C.accentEmerald,
                alignItems: 'center',
                paddingVertical: 26,
              },
            ]}
          >
            <Text style={{ fontSize: 48 }}>🎯</Text>
            <Text
              style={{
                color: C.text,
                fontSize: sf(18, fontScale),
                fontWeight: '900',
              }}
            >
              أحسنت يا بطل!
            </Text>
            <Text
              style={{
                color: C.accentEmerald,
                fontSize: sf(15, fontScale),
                fontWeight: '900',
              }}
            >
              أجبت على {quizCorrectCount} من {quizQuestions.length} بشكل صحيح (+
              {quizCorrectCount * 4} 💎)
            </Text>
            <TouchableOpacity
              onPress={() => setQuizLesson(null)}
              style={[
                styles.startBtn,
                { backgroundColor: C.accentIndigo, width: '100%', marginTop: 10 },
              ]}
            >
              <Text
                style={{
                  color: '#ffffff',
                  fontSize: sf(14, fontScale),
                  fontWeight: '900',
                }}
              >
                العودة للتحديات
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View
            style={[
              styles.card,
              { backgroundColor: C.bgCard, borderColor: C.border },
            ]}
          >
            <View style={styles.lobbyHeader}>
              <TouchableOpacity
                onPress={() => setQuizLesson(null)}
                style={[styles.smallBtn, { backgroundColor: C.badgeRoseBg }]}
              >
                <Text
                  style={{
                    color: C.badgeRoseText,
                    fontSize: sf(11.5, fontScale),
                    fontWeight: '800',
                  }}
                >
                  خروج
                </Text>
              </TouchableOpacity>
              <Text
                style={{
                  color: C.accentIndigo,
                  fontSize: sf(13, fontScale),
                  fontWeight: '900',
                }}
              >
                سؤال {quizIdx + 1} من {quizQuestions.length}
              </Text>
            </View>

            <Text
              style={{
                color: C.text,
                fontSize: sf(15.5, fontScale),
                fontWeight: '900',
                textAlign: 'right',
                lineHeight: sf(24, fontScale),
              }}
            >
              {currentQ?.question}
            </Text>

            <View style={{ gap: 8 }}>
              {(currentQ?.options || []).map((opt, oi) => {
                const answered = quizSelected !== null;
                const isRight = oi === currentQ.correctIndex;
                const isPicked = quizSelected === oi;
                let bg = C.bgCardAlt;
                let border = C.border;
                if (answered) {
                  if (isRight) {
                    bg = C.badgeEmeraldBg;
                    border = C.accentEmerald;
                  } else if (isPicked) {
                    bg = C.badgeRoseBg;
                    border = C.accentRose;
                  }
                }
                return (
                  <TouchableOpacity
                    key={oi}
                    disabled={answered}
                    onPress={() => handleAnswerQuickQuiz(oi)}
                    style={[
                      styles.optBtn,
                      { backgroundColor: bg, borderColor: border },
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
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {quizSelected !== null && !!currentQ?.explanation && (
              <View style={[styles.explainBox, { backgroundColor: C.badgeSkyBg }]}>
                <Text
                  style={{
                    color: C.badgeSkyText,
                    fontSize: sf(12, fontScale),
                    fontWeight: '700',
                    textAlign: 'right',
                  }}
                >
                  💡 {currentQ.explanation}
                </Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    );
  }

  // ========================
  // الشاشة الرئيسية للتحديات والاختبارات السريعة
  // ========================
  return (
    <ScrollView
      contentContainerStyle={[
        styles.scrollContent,
        isTablet && {
          padding: 24,
          gap: 16,
          maxWidth: contentMaxWidth,
          width: '100%',
          alignSelf: 'center',
        },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* التبويبات الفرعية */}
      <View
        style={[
          styles.subTabsBar,
          isTablet && { padding: 6, borderRadius: 18 },
          { backgroundColor: C.bgCard, borderColor: C.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => setSubTab('quiz')}
          style={[
            styles.subTabBtn,
            isTablet && { paddingVertical: 14, borderRadius: 14 },
            subTab === 'quiz' && { backgroundColor: C.accentEmerald },
          ]}
        >
          <Text
            style={{
              color: subTab === 'quiz' ? '#ffffff' : C.textSecondary,
              fontSize: sf(isTablet ? 15 : 13, fontScale),
              fontWeight: '900',
            }}
          >
            🎯 امتحان سريع
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setSubTab('friends')}
          style={[
            styles.subTabBtn,
            isTablet && { paddingVertical: 14, borderRadius: 14 },
            subTab === 'friends' && { backgroundColor: C.accentIndigo },
          ]}
        >
          <Text
            style={{
              color: subTab === 'friends' ? '#ffffff' : C.textSecondary,
              fontSize: sf(isTablet ? 15 : 13, fontScale),
              fontWeight: '900',
            }}
          >
            ⚔️ تحدي الأصدقاء
          </Text>
        </TouchableOpacity>
      </View>

      {subTab === 'friends' && (
        <>
          {/* دعوات التحدي الواردة من الزملاء (الانضمام عبر الدعوة فقط) */}
          {pendingInvitations.length > 0 && (
            <View
              style={[
                styles.card,
                { backgroundColor: C.bgCard, borderColor: C.accentIndigo },
              ]}
            >
              <Text
                style={{
                  color: C.accentIndigo,
                  fontSize: sf(13.5, fontScale),
                  fontWeight: '900',
                  textAlign: 'right',
                }}
              >
                📩 دعوات التحدي الواردة ({pendingInvitations.length})
              </Text>
              {pendingInvitations.map((invRoom) => (
                <View
                  key={invRoom.id}
                  style={[
                    styles.playerRow,
                    { backgroundColor: C.bgCardAlt, borderColor: C.border },
                  ]}
                >
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      onPress={() =>
                        declineChallengeInvitation(invRoom.id, student.id)
                      }
                      style={[
                        styles.smallBtn,
                        { backgroundColor: C.badgeRoseBg },
                      ]}
                    >
                      <Text
                        style={{
                          color: C.badgeRoseText,
                          fontSize: sf(11.5, fontScale),
                          fontWeight: '800',
                        }}
                      >
                        رفض
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        acceptChallengeInvitation(invRoom.id, student.id);
                        setActiveRoomId(invRoom.id);
                      }}
                      style={[
                        styles.smallBtn,
                        { backgroundColor: C.accentIndigo },
                      ]}
                    >
                      <Text
                        style={{
                          color: '#ffffff',
                          fontSize: sf(11.5, fontScale),
                          fontWeight: '900',
                        }}
                      >
                        قبول الدعوة
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text
                      style={{
                        color: C.text,
                        fontSize: sf(13, fontScale),
                        fontWeight: '800',
                      }}
                      numberOfLines={1}
                    >
                      ⚔️ {invRoom.hostName}
                    </Text>
                    <Text
                      style={{
                        color: C.textMuted,
                        fontSize: sf(11, fontScale),
                      }}
                      numberOfLines={1}
                    >
                      {invRoom.lessonTitle}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* اختيار مستوى التحدي */}
          <View style={styles.rowBtns}>
            <TouchableOpacity
              onPress={() => setChallengeTier('champions')}
              style={[
                styles.tierBtn,
                {
                  backgroundColor:
                    challengeTier === 'champions' ? C.badgeAmberBg : C.bgCard,
                  borderColor:
                    challengeTier === 'champions' ? C.accentAmber : C.border,
                },
              ]}
            >
              <Text
                style={{
                  color:
                    challengeTier === 'champions' ? C.badgeAmberText : C.text,
                  fontSize: sf(12.5, fontScale),
                  fontWeight: '900',
                }}
              >
                👑 بطولة النخبة (+100 💎)
              </Text>
              <Text
                style={{
                  color: C.textMuted,
                  fontSize: sf(10.5, fontScale),
                }}
              >
                {(student?.points || 0) >= 100 ? 'مفتوحة ✓' : '🔒 تتطلب 100 نقطة'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setChallengeTier('standard')}
              style={[
                styles.tierBtn,
                {
                  backgroundColor:
                    challengeTier === 'standard' ? C.badgeIndigoBg : C.bgCard,
                  borderColor:
                    challengeTier === 'standard' ? C.accentIndigo : C.border,
                },
              ]}
            >
              <Text
                style={{
                  color:
                    challengeTier === 'standard' ? C.badgeIndigoText : C.text,
                  fontSize: sf(12.5, fontScale),
                  fontWeight: '900',
                }}
              >
                ⚔️ التحدي القياسي (+50 💎)
              </Text>
              <Text
                style={{
                  color: C.textMuted,
                  fontSize: sf(10.5, fontScale),
                }}
              >
                مفتوح للجميع
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* خانة البحث الذكي عن المادة أو الدرس */}
      <View
        style={[
          styles.searchRow,
          { backgroundColor: C.bgCard, borderColor: C.borderStrong },
        ]}
      >
        {!!searchQuery && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={C.textMuted} />
          </TouchableOpacity>
        )}
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="ابحث عن المادة أو الدرس..."
          placeholderTextColor={C.textMuted}
          textAlign="right"
          style={[
            styles.searchInput,
            { color: C.text, fontSize: sf(13.5, fontScale) },
          ]}
        />
        <Ionicons name="search" size={18} color={C.accentIndigo} />
      </View>

      {/* قائمة الدروس لبدء التحدي أو الامتحان */}
      <View style={{ gap: 10 }}>
        {filteredLessons.length === 0 ? (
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
              لا توجد دروس متوفرة للبحث الحالي.
            </Text>
          </View>
        ) : (
          filteredLessons.map((les) => (
            <View
              key={les.id}
              style={[
                styles.lessonItem,
                isTablet && { padding: 18, borderRadius: 20 },
                { backgroundColor: C.bgCard, borderColor: C.border },
              ]}
            >
              <TouchableOpacity
                onPress={() =>
                  subTab === 'friends'
                    ? handleCreateRoom(les)
                    : startQuickQuizForLesson(les)
                }
                style={[
                  styles.smallBtn,
                  isTablet && {
                    paddingHorizontal: 20,
                    paddingVertical: 13,
                    borderRadius: 15,
                  },
                  {
                    backgroundColor:
                      subTab === 'friends' ? C.accentIndigo : C.accentEmerald,
                  },
                ]}
              >
                <Text
                  style={{
                    color: '#ffffff',
                    fontSize: sf(isTablet ? 14 : 12, fontScale),
                    fontWeight: '900',
                  }}
                >
                  {subTab === 'friends' ? 'إنشاء غرفة ⚔️' : 'ابدأ +20 💎'}
                </Text>
              </TouchableOpacity>

              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(isTablet ? 15.5 : 13.5, fontScale),
                    fontWeight: '900',
                  }}
                  numberOfLines={1}
                >
                  {les.title}
                </Text>
                <Text
                  style={{
                    color: C.textMuted,
                    fontSize: sf(isTablet ? 13 : 11.5, fontScale),
                    fontWeight: '700',
                  }}
                >
                  {les.subjectName} • {(les.aiQuestions || []).length} سؤال
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    padding: 16,
    paddingBottom: 30,
    gap: 13,
  },
  subTabsBar: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    gap: 4,
    ...APPLE_SOFT_SHADOW,
  },
  subTabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 11,
    ...APPLE_CARD_SHADOW,
  },
  rowBtns: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  inputBox: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontWeight: '700',
  },
  smallBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierBtn: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 13,
    alignItems: 'center',
    gap: 4,
    ...APPLE_SOFT_SHADOW,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 13,
    minHeight: 48,
    ...APPLE_SOFT_SHADOW,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 8,
    fontWeight: '700',
  },
  lessonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    borderRadius: 18,
    padding: 13,
    ...APPLE_SOFT_SHADOW,
  },
  lobbyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  codeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineInviteBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    gap: 9,
  },
  miniExpandBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  inviteSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  startBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 15,
  },
  startChallengeBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 72,
    paddingVertical: 22,
    borderRadius: 6,
    width: '100%',
  },
  startChallengeBtnTablet: {
    minHeight: 86,
    paddingVertical: 26,
    borderRadius: 6,
  },
  liveTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timerBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  scorePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  optBtn: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 13,
  },
  explainBox: {
    borderRadius: 12,
    padding: 10,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  inviteCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  countdownOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  countdownTitle: {
    color: '#fbbf24',
    fontSize: 22,
    fontWeight: '900',
  },
  countdownBig: {
    color: '#ffffff',
    fontSize: 96,
    fontWeight: '900',
  },
});
