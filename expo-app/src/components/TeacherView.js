import React, { useState, useEffect, useMemo } from 'react';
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
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import {
  COLOR_THEMES,
  getThemePalette,
  sf,
  DEFAULT_FONT_SCALE,
  APPLE_CARD_SHADOW,
  APPLE_SOFT_SHADOW,
} from '../theme';
import {
  addSmartLesson,
  deleteLesson,
  updateLessonDetails,
  updateLessonQuestions,
  updateTeacherProfile,
} from '../services/dbService';
import {
  analyzeLessonWithAI,
  playRawAudioSource,
  stopAllAudioAndSpeech,
  writeDataUrlToCacheFile,
} from '../services/aiService';

const TEACHER_AVATARS = [
  '👨‍🏫',
  '👩‍🏫',
  '🔬',
  '📐',
  '🌍',
  '📖',
  '🕌',
  '⚡',
  '💻',
  '🎓',
];

function getLessonImagesList(lesson) {
  if (!lesson) return [];
  if (Array.isArray(lesson.imagePreviews) && lesson.imagePreviews.length > 0) {
    return lesson.imagePreviews.filter(Boolean);
  }
  return lesson.imagePreview ? [lesson.imagePreview] : [];
}

export default function TeacherView({
  teacherSession,
  dbState,
  onLogout,
  theme = 'light',
  onToggleTheme,
  fontScale = DEFAULT_FONT_SCALE,
}) {
  const C = getThemePalette(theme);

  const currentSubject = (dbState?.subjects || []).find(
    (s) => s.id === teacherSession.subjectId
  );
  const teacherNameLive =
    currentSubject?.teacherName || teacherSession.teacherName;
  const teacherIconLive =
    currentSubject?.icon || teacherSession.subjectIcon || '👨‍🏫';
  const teacherColorKey =
    currentSubject?.profileColor || currentSubject?.color || 'emerald';
  const teacherAccent =
    COLOR_THEMES[teacherColorKey]?.primary || C.accentEmerald;

  // واجهة واحدة طبيعية: نموذج النشر ظاهر مباشرة + قائمة الدروس أسفله + معاينة مدمجة في نفس الصفحة
  const [lessonSearch, setLessonSearch] = useState('');
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [imagePreviews, setImagePreviews] = useState([]);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [fileName, setFileName] = useState('');
  const [questionCount, setQuestionCount] = useState('5');

  const audioRecorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder);
  const [audioPreview, setAudioPreview] = useState(null);
  const [audioName, setAudioName] = useState('');
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // توسيع تفاصيل الدرس والأسئلة داخل نفس الصفحة (بدون فتح شاشة منفصلة)
  const [expandedLessonId, setExpandedLessonId] = useState(null);
  const [editingQKey, setEditingQKey] = useState(null); // `${lessonId}_${idx}` | `${lessonId}_new`
  const [qDraft, setQDraft] = useState(null);
  const [zoomImageUri, setZoomImageUri] = useState(null);

  // تعديل الدرس
  const [editLesson, setEditLesson] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editRawText, setEditRawText] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editImages, setEditImages] = useState([]);
  const [editPdf, setEditPdf] = useState(null);
  const [editFileName, setEditFileName] = useState('');

  // إعدادات الأستاذ
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profName, setProfName] = useState(teacherNameLive);
  const [profPass, setProfPass] = useState(
    currentSubject?.teacherPassword || '123'
  );
  const [profIcon, setProfIcon] = useState(teacherIconLive);
  const [profColor, setProfColor] = useState(teacherColorKey);

  useEffect(() => {
    return () => {
      stopAllAudioAndSpeech();
    };
  }, []);

  const myLessons = useMemo(
    () =>
      (dbState?.lessons || []).filter(
        (l) => l.subjectId === teacherSession.subjectId
      ),
    [dbState?.lessons, teacherSession.subjectId]
  );

  const visibleLessons = useMemo(() => {
    const q = lessonSearch.trim().toLowerCase();
    if (!q) return myLessons;
    return myLessons.filter((l) => (l.title || '').toLowerCase().includes(q));
  }, [myLessons, lessonSearch]);

  const pickMultipleImages = async (target = 'create') => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('تنبيه', 'يرجى السماح بالوصول إلى الصور.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.45,
        base64: true,
      });
      if (res.canceled || !res.assets?.length) return;

      const added = res.assets
        .map((a) => {
          if (a.base64) {
            const mime = a.mimeType || 'image/jpeg';
            return `data:${mime};base64,${a.base64}`;
          }
          return a.uri;
        })
        .filter(Boolean);

      if (target === 'create') {
        setImagePreviews((prev) => {
          const next = [...prev, ...added];
          if (!pdfPreview) setFileName(`${next.length} صور`);
          return next;
        });
      } else {
        setEditImages((prev) => [...prev, ...added]);
      }
    } catch {
      Alert.alert('خطأ', 'تعذر قراءة الصور.');
    }
  };

  const captureImageFromCamera = async (target = 'create') => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('تنبيه', 'يرجى السماح بالكاميرا.');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        quality: 0.45,
        base64: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const dataUrl = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;

      if (target === 'create') {
        setImagePreviews((prev) => {
          const next = [...prev, dataUrl];
          if (!pdfPreview) setFileName(`${next.length} صور`);
          return next;
        });
      } else {
        setEditImages((prev) => [...prev, dataUrl]);
      }
    } catch {
      Alert.alert('خطأ', 'تعذر فتح الكاميرا.');
    }
  };

  const pickPdfDocument = async (target = 'create') => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const f = new File(asset.uri);
      const b64 = await f.base64();
      const dataUrl = `data:application/pdf;base64,${b64}`;
      if (target === 'create') {
        setPdfPreview(dataUrl);
        setFileName(asset.name || 'ملف_الدرس.pdf');
      } else {
        setEditPdf(dataUrl);
        setEditFileName(asset.name || 'ملف_الدرس.pdf');
      }
    } catch {
      Alert.alert('خطأ', 'تعذر قراءة ملف PDF.');
    }
  };

  const pickAudioDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const f = new File(asset.uri);
      const b64 = await f.base64();
      const mime = asset.mimeType || 'audio/mp4';
      setAudioPreview(`data:${mime};base64,${b64}`);
      setAudioName(asset.name || 'تسجيل.m4a');
    } catch {
      Alert.alert('خطأ', 'تعذر قراءة الصوت.');
    }
  };

  const handleToggleRecording = async () => {
    try {
      if (recorderState.isRecording) {
        await audioRecorder.stop();
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
        const uri = audioRecorder.uri;
        if (uri) {
          const recFile = new File(uri);
          const b64 = await recFile.base64();
          setAudioPreview(`data:audio/mp4;base64,${b64}`);
          setAudioName('تسجيل صوتي');
        }
      } else {
        stopAllAudioAndSpeech();
        setIsPlayingAudio(false);
        const perm = await requestRecordingPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('تنبيه', 'يرجى السماح بالمايكروفون.');
          return;
        }
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        await audioRecorder.prepareToRecordAsync();
        audioRecorder.record();
      }
    } catch {
      Alert.alert('خطأ', 'تعذر تشغيل المايكروفون.');
    }
  };

  const handleTogglePlayAudio = async (src) => {
    if (!src) return;
    if (isPlayingAudio) {
      stopAllAudioAndSpeech();
      setIsPlayingAudio(false);
      return;
    }
    setIsPlayingAudio(true);
    await playRawAudioSource(src, {
      onFinish: () => setIsPlayingAudio(false),
    });
  };

  const handleOpenPdfNative = async (pdfDataUrl) => {
    try {
      const uri = await writeDataUrlToCacheFile(pdfDataUrl, 'lesson_pdf');
      if (!uri) return;
      const f = new File(uri);
      await f.preview();
    } catch {
      Alert.alert('ملف PDF', 'تعذر فتح الملف.');
    }
  };

  const handlePublishLesson = async () => {
    if (!title.trim()) {
      Alert.alert('تنبيه', 'أدخل عنوان الدرس.');
      return;
    }
    if (
      !rawText.trim() &&
      imagePreviews.length === 0 &&
      !pdfPreview &&
      !audioPreview
    ) {
      Alert.alert('تنبيه', 'أضف نصاً أو صوراً أو PDF أو صوتاً.');
      return;
    }

    const resolvedType = pdfPreview
      ? 'pdf'
      : imagePreviews.length > 0
      ? 'image'
      : 'text';

    setIsAnalyzing(true);
    try {
      const aiData = await analyzeLessonWithAI({
        title: title.trim(),
        subjectName: teacherSession.subjectName,
        stageName: teacherSession.stageName,
        rawText: rawText.trim(),
        fileDataUrl:
          resolvedType === 'pdf' ? pdfPreview : imagePreviews[0] || null,
        fileMimeType: resolvedType === 'pdf' ? 'application/pdf' : 'image/jpeg',
        imageDataUrls: imagePreviews,
        teacherAudioDataUrl: audioPreview,
        teacherAudioMimeType: 'audio/mp4',
        questionCount: Number(questionCount) || 5,
      });

      const created = addSmartLesson({
        schoolId: teacherSession.schoolId,
        stageId: teacherSession.stageId,
        subjectId: teacherSession.subjectId,
        subjectName: teacherSession.subjectName,
        title: title.trim(),
        fileType: resolvedType,
        fileName:
          fileName ||
          (imagePreviews.length > 0 ? `${imagePreviews.length} صور` : ''),
        rawText: rawText.trim(),
        imagePreview: imagePreviews[0] || null,
        imagePreviews,
        pdfPreview,
        audioPreview,
        audioName,
        aiData,
      });

      setTitle('');
      setRawText('');
      setImagePreviews([]);
      setPdfPreview(null);
      setFileName('');
      setAudioPreview(null);
      setAudioName('');
      setExpandedLessonId(created.id);
    } catch {
      Alert.alert('خطأ', 'تعذر نشر الدرس، حاول مجدداً.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const openEditLessonModal = (lesson) => {
    setEditLesson(lesson);
    setEditTitle(lesson.title || '');
    setEditRawText(lesson.rawText || '');
    setEditSummary(lesson.aiSummary || '');
    setEditImages(getLessonImagesList(lesson));
    setEditPdf(lesson.pdfPreview || null);
    setEditFileName(lesson.fileName || '');
  };

  const handleSaveLessonEdits = () => {
    if (!editLesson) return;
    const res = updateLessonDetails(editLesson.id, {
      title: editTitle,
      rawText: editRawText,
      aiSummary: editSummary,
      imagePreviews: editImages,
      pdfPreview: editPdf,
      fileName: editFileName,
      fileType: editPdf ? 'pdf' : editImages.length > 0 ? 'image' : 'text',
    });
    if (res?.error) {
      Alert.alert('تنبيه', res.error);
      return;
    }
    setEditLesson(null);
  };

  const handleSaveInlineQuestion = (lesson, qIdx) => {
    if (!lesson || !qDraft || !qDraft.question.trim()) return;
    const list = [...(lesson.aiQuestions || [])];
    const cleanQ = {
      ...qDraft,
      question: qDraft.question.trim(),
      options: (qDraft.options || ['', '', '', '']).map(
        (o, idx) => o.trim() || `خيار ${idx + 1}`
      ),
    };
    if (qIdx === -1) {
      list.push(cleanQ);
    } else {
      list[qIdx] = cleanQ;
    }
    updateLessonQuestions(lesson.id, list);
    setEditingQKey(null);
    setQDraft(null);
  };

  const handleDeleteQuestion = (lesson, idx) => {
    const list = (lesson.aiQuestions || []).filter((_, i) => i !== idx);
    updateLessonQuestions(lesson.id, list);
  };

  const handleSaveProfile = () => {
    const res = updateTeacherProfile(teacherSession.subjectId, {
      teacherName: profName,
      teacherPassword: profPass,
      icon: profIcon,
      profileColor: profColor,
    });
    if (res?.error) {
      Alert.alert('تنبيه', res.error);
      return;
    }
    setShowProfileModal(false);
  };

  const recSec = Math.floor((recorderState.durationMillis || 0) / 1000);
  const recFormatted = `${String(Math.floor(recSec / 60)).padStart(
    2,
    '0'
  )}:${String(recSec % 60).padStart(2, '0')}`;

  return (
    <View style={[styles.container, { backgroundColor: C.bg }]}>
      {/* هيدر كلاسيكي مرتب */}
      <View
        style={[
          styles.header,
          { backgroundColor: C.headerBg, borderBottomColor: C.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => {
            setProfName(teacherNameLive);
            setProfPass(currentSubject?.teacherPassword || '123');
            setProfIcon(teacherIconLive);
            setProfColor(teacherColorKey);
            setShowProfileModal(true);
          }}
          style={styles.headerRight}
          activeOpacity={0.8}
        >
          <View
            style={[styles.teacherAvatar, { backgroundColor: teacherAccent }]}
          >
            <Text style={{ fontSize: 19 }}>{teacherIconLive}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', flex: 1 }}>
            <Text
              style={{
                color: C.text,
                fontSize: sf(14.5, fontScale),
                fontWeight: '800',
              }}
              numberOfLines={1}
            >
              {teacherSession.subjectName}
            </Text>
            <Text
              style={{
                color: C.textMuted,
                fontSize: sf(11, fontScale),
                fontWeight: '600',
              }}
              numberOfLines={1}
            >
              {teacherNameLive} • {teacherSession.stageName}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.headerActions}>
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

      {/* واجهة واحدة موحّدة وطبيعية: درس جديد + الدروس معاً */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. درس جديد (ظاهر مباشرة بدون أزرار فتح وإغلاق) */}
        <View
          style={[
            styles.card,
            { backgroundColor: C.bgCard, borderColor: C.border },
          ]}
        >
          <View style={styles.cardTitleRow}>
            <Text
              style={[
                styles.sectionTitle,
                { color: C.text, fontSize: sf(14.5, fontScale) },
              ]}
            >
              درس جديد
            </Text>
            <View
              style={[styles.dotAccent, { backgroundColor: teacherAccent }]}
            />
          </View>

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="عنوان الدرس"
            placeholderTextColor={C.textMuted}
            textAlign="right"
            style={[
              styles.inputBox,
              {
                backgroundColor: C.bgInput,
                borderColor: C.borderStrong,
                color: C.text,
                fontSize: sf(13.5, fontScale),
              },
            ]}
          />

          <TextInput
            value={rawText}
            onChangeText={setRawText}
            placeholder="الشرح أو الملاحظات..."
            placeholderTextColor={C.textMuted}
            multiline
            numberOfLines={3}
            textAlign="right"
            textAlignVertical="top"
            style={[
              styles.textArea,
              {
                backgroundColor: C.bgInput,
                borderColor: C.borderStrong,
                color: C.text,
                fontSize: sf(13, fontScale),
              },
            ]}
          />

          {/* شريط المرفقات بسطر واحد */}
          <View style={styles.attachBar}>
            <TouchableOpacity
              onPress={() => pickMultipleImages('create')}
              style={[
                styles.attachChip,
                {
                  backgroundColor:
                    imagePreviews.length > 0 ? C.badgeIndigoBg : C.bgCardAlt,
                  borderColor:
                    imagePreviews.length > 0 ? C.accentIndigo : C.border,
                },
              ]}
            >
              <Ionicons
                name="images-outline"
                size={16}
                color={
                  imagePreviews.length > 0
                    ? C.badgeIndigoText
                    : C.textSecondary
                }
              />
              <Text
                style={{
                  color:
                    imagePreviews.length > 0
                      ? C.badgeIndigoText
                      : C.textSecondary,
                  fontSize: sf(11.5, fontScale),
                  fontWeight: '700',
                }}
              >
                {imagePreviews.length > 0
                  ? `صور (${imagePreviews.length})`
                  : 'صور'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => captureImageFromCamera('create')}
              style={[
                styles.attachIconOnly,
                { backgroundColor: C.bgCardAlt, borderColor: C.border },
              ]}
            >
              <Ionicons name="camera-outline" size={17} color={C.accentSky} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => pickPdfDocument('create')}
              style={[
                styles.attachChip,
                {
                  backgroundColor: pdfPreview ? C.badgeAmberBg : C.bgCardAlt,
                  borderColor: pdfPreview ? C.accentAmber : C.border,
                },
              ]}
            >
              <Ionicons
                name="document-text-outline"
                size={16}
                color={pdfPreview ? C.badgeAmberText : C.textSecondary}
              />
              <Text
                style={{
                  color: pdfPreview ? C.badgeAmberText : C.textSecondary,
                  fontSize: sf(11.5, fontScale),
                  fontWeight: '700',
                }}
              >
                PDF
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleToggleRecording}
              style={[
                styles.attachChip,
                {
                  backgroundColor: recorderState.isRecording
                    ? C.accentRose
                    : audioPreview
                    ? C.badgeEmeraldBg
                    : C.bgCardAlt,
                  borderColor: recorderState.isRecording
                    ? C.accentRose
                    : audioPreview
                    ? C.accentEmerald
                    : C.border,
                },
              ]}
            >
              <Ionicons
                name={recorderState.isRecording ? 'stop' : 'mic-outline'}
                size={16}
                color={
                  recorderState.isRecording
                    ? '#FFFFFF'
                    : audioPreview
                    ? C.badgeEmeraldText
                    : C.textSecondary
                }
              />
              <Text
                style={{
                  color: recorderState.isRecording
                    ? '#FFFFFF'
                    : audioPreview
                    ? C.badgeEmeraldText
                    : C.textSecondary,
                  fontSize: sf(11.5, fontScale),
                  fontWeight: '700',
                }}
              >
                {recorderState.isRecording ? recFormatted : 'صوت'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={pickAudioDocument}
              style={[
                styles.attachIconOnly,
                { backgroundColor: C.bgCardAlt, borderColor: C.border },
              ]}
            >
              <Ionicons
                name="musical-notes-outline"
                size={16}
                color={C.accentPurple}
              />
            </TouchableOpacity>
          </View>

          {imagePreviews.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {imagePreviews.map((imgUri, idx) => (
                <View key={idx} style={styles.thumbWrap}>
                  <TouchableOpacity onPress={() => setZoomImageUri(imgUri)}>
                    <Image source={{ uri: imgUri }} style={styles.thumbImg} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      setImagePreviews((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                    style={styles.thumbDelBtn}
                  >
                    <Ionicons name="close" size={13} color="#FFFFFF" />
                  </TouchableOpacity>
                  <View style={styles.thumbIndex}>
                    <Text style={styles.thumbIndexText}>{idx + 1}</Text>
                  </View>
                </View>
              ))}
              <TouchableOpacity
                onPress={() => pickMultipleImages('create')}
                style={[
                  styles.addMoreThumb,
                  { backgroundColor: C.bgCardAlt, borderColor: C.border },
                ]}
              >
                <Ionicons name="add" size={22} color={C.accentIndigo} />
              </TouchableOpacity>
            </ScrollView>
          )}

          {!!pdfPreview && (
            <View
              style={[
                styles.attachedPillRow,
                { backgroundColor: C.bgCardAlt, borderColor: C.border },
              ]}
            >
              <TouchableOpacity
                onPress={() => {
                  setPdfPreview(null);
                  setFileName('');
                }}
              >
                <Ionicons name="close-circle" size={18} color={C.accentRose} />
              </TouchableOpacity>
              <Text
                style={{
                  color: C.text,
                  fontSize: sf(12, fontScale),
                  fontWeight: '700',
                  flex: 1,
                  textAlign: 'right',
                }}
                numberOfLines={1}
              >
                📄 {fileName || 'ملف_الدرس.pdf'}
              </Text>
            </View>
          )}

          {!!audioPreview && (
            <View
              style={[
                styles.attachedPillRow,
                { backgroundColor: C.bgCardAlt, borderColor: C.border },
              ]}
            >
              <TouchableOpacity
                onPress={() => {
                  stopAllAudioAndSpeech();
                  setIsPlayingAudio(false);
                  setAudioPreview(null);
                  setAudioName('');
                }}
              >
                <Ionicons name="close-circle" size={18} color={C.accentRose} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleTogglePlayAudio(audioPreview)}
                style={[
                  styles.playChip,
                  { backgroundColor: C.badgeEmeraldBg },
                ]}
              >
                <Ionicons
                  name={isPlayingAudio ? 'stop' : 'play'}
                  size={14}
                  color={C.badgeEmeraldText}
                />
                <Text
                  style={{
                    color: C.badgeEmeraldText,
                    fontSize: sf(11.5, fontScale),
                    fontWeight: '800',
                  }}
                >
                  {isPlayingAudio ? 'إيقاف' : 'استماع'}
                </Text>
              </TouchableOpacity>
              <Text
                style={{
                  color: C.textSecondary,
                  fontSize: sf(11.5, fontScale),
                  flex: 1,
                  textAlign: 'right',
                }}
                numberOfLines={1}
              >
                🎙️ {audioName || 'صوت'}
              </Text>
            </View>
          )}

          <View style={styles.publishFooterRow}>
            <TouchableOpacity
              onPress={handlePublishLesson}
              disabled={isAnalyzing}
              style={[
                styles.publishBtn,
                {
                  backgroundColor: isAnalyzing ? C.borderStrong : teacherAccent,
                },
              ]}
            >
              {isAnalyzing ? (
                <>
                  <ActivityIndicator color="#FFFFFF" size="small" />
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: sf(13, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    جاري النشر...
                  </Text>
                </>
              ) : (
                <>
                  <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: sf(13, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    نشر الدرس
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.qChipsRow}>
              {['5', '8', '10', '15'].map((n) => (
                <TouchableOpacity
                  key={n}
                  onPress={() => setQuestionCount(n)}
                  style={[
                    styles.qCountChip,
                    {
                      backgroundColor:
                        questionCount === n ? C.accentIndigo : C.bgCardAlt,
                      borderColor:
                        questionCount === n ? C.accentIndigo : C.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: questionCount === n ? '#FFFFFF' : C.textSecondary,
                      fontSize: sf(11.5, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    {n}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* 2. قائمة الدروس المنشورة في نفس الواجهة مع عرض مدمج داخل البطاقة */}
        <View style={styles.lessonsSection}>
          <View style={styles.lessonsHeaderRow}>
            <Text
              style={{
                color: C.textMuted,
                fontSize: sf(12, fontScale),
                fontWeight: '700',
              }}
            >
              ({myLessons.length})
            </Text>
            <Text
              style={{
                color: C.text,
                fontSize: sf(14.5, fontScale),
                fontWeight: '800',
              }}
            >
              الدروس
            </Text>
          </View>

          {myLessons.length > 4 && (
            <View
              style={[
                styles.searchRow,
                { backgroundColor: C.bgCard, borderColor: C.border },
              ]}
            >
              {!!lessonSearch && (
                <TouchableOpacity onPress={() => setLessonSearch('')}>
                  <Ionicons name="close-circle" size={17} color={C.textMuted} />
                </TouchableOpacity>
              )}
              <TextInput
                value={lessonSearch}
                onChangeText={setLessonSearch}
                placeholder="بحث..."
                placeholderTextColor={C.textMuted}
                textAlign="right"
                style={[
                  styles.searchInput,
                  { color: C.text, fontSize: sf(13, fontScale) },
                ]}
              />
              <Ionicons name="search" size={16} color={C.textMuted} />
            </View>
          )}

          {visibleLessons.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: C.bgCard, borderColor: C.border },
              ]}
            >
              <Ionicons name="book-outline" size={26} color={C.textMuted} />
              <Text
                style={{
                  color: C.textMuted,
                  fontSize: sf(12.5, fontScale),
                  fontWeight: '600',
                }}
              >
                لا توجد دروس
              </Text>
            </View>
          ) : (
            visibleLessons.map((les) => {
              const imgs = getLessonImagesList(les);
              const isExpanded = expandedLessonId === les.id;
              return (
                <View
                  key={les.id}
                  style={[
                    styles.lessonCard,
                    { backgroundColor: C.bgCard, borderColor: C.border },
                  ]}
                >
                  <View style={styles.lessonTopRow}>
                    <View style={styles.lessonIcons}>
                      <TouchableOpacity
                        onPress={() => {
                          Alert.alert('حذف الدرس', `حذف "${les.title}"؟`, [
                            { text: 'إلغاء', style: 'cancel' },
                            {
                              text: 'حذف',
                              style: 'destructive',
                              onPress: () => deleteLesson(les.id),
                            },
                          ]);
                        }}
                        style={[
                          styles.miniIconBtn,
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
                        onPress={() => openEditLessonModal(les)}
                        style={[
                          styles.miniIconBtn,
                          { backgroundColor: C.badgeAmberBg },
                        ]}
                      >
                        <Ionicons
                          name="create-outline"
                          size={15}
                          color={C.badgeAmberText}
                        />
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() =>
                          setExpandedLessonId(isExpanded ? null : les.id)
                        }
                        style={[
                          styles.viewBtn,
                          {
                            backgroundColor: isExpanded
                              ? C.accentIndigo
                              : C.bgCardAlt,
                          },
                        ]}
                      >
                        <Ionicons
                          name={isExpanded ? 'chevron-up' : 'eye-outline'}
                          size={14}
                          color={isExpanded ? '#FFFFFF' : C.text}
                        />
                        <Text
                          style={{
                            color: isExpanded ? '#FFFFFF' : C.text,
                            fontSize: sf(11.5, fontScale),
                            fontWeight: '800',
                          }}
                        >
                          {isExpanded ? 'إخفاء' : 'عرض'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <View style={{ flex: 1, alignItems: 'flex-end', gap: 5 }}>
                      <Text
                        style={{
                          color: C.text,
                          fontSize: sf(14, fontScale),
                          fontWeight: '800',
                          textAlign: 'right',
                        }}
                        numberOfLines={2}
                      >
                        {les.title}
                      </Text>
                      <View style={styles.lessonMetaRow}>
                        <Text
                          style={[
                            styles.metaPill,
                            {
                              backgroundColor: C.badgeIndigoBg,
                              color: C.badgeIndigoText,
                              fontSize: sf(10.5, fontScale),
                            },
                          ]}
                        >
                          {(les.aiQuestions || []).length} أسئلة
                        </Text>
                        {imgs.length > 0 && (
                          <Text
                            style={[
                              styles.metaPill,
                              {
                                backgroundColor: C.badgeSkyBg,
                                color: C.badgeSkyText,
                                fontSize: sf(10.5, fontScale),
                              },
                            ]}
                          >
                            {imgs.length} صور
                          </Text>
                        )}
                        {!!les.pdfPreview && (
                          <Text
                            style={[
                              styles.metaPill,
                              {
                                backgroundColor: C.badgeAmberBg,
                                color: C.badgeAmberText,
                                fontSize: sf(10.5, fontScale),
                              },
                            ]}
                          >
                            PDF
                          </Text>
                        )}
                        {!!les.audioPreview && (
                          <Text
                            style={[
                              styles.metaPill,
                              {
                                backgroundColor: C.badgeEmeraldBg,
                                color: C.badgeEmeraldText,
                                fontSize: sf(10.5, fontScale),
                              },
                            ]}
                          >
                            صوت
                          </Text>
                        )}
                      </View>
                    </View>
                  </View>

                  {/* عرض تفاصيل الدرس والأسئلة مدمج مباشرة داخل نفس الشاشة */}
                  {isExpanded && (
                    <View
                      style={[
                        styles.inlineDetailBox,
                        {
                          backgroundColor: C.bgCardAlt,
                          borderColor: C.border,
                        },
                      ]}
                    >
                      {!!les.audioPreview && (
                        <TouchableOpacity
                          onPress={() => handleTogglePlayAudio(les.audioPreview)}
                          style={[
                            styles.primaryBtn,
                            { backgroundColor: C.accentPurple },
                          ]}
                        >
                          <Ionicons
                            name={isPlayingAudio ? 'stop-circle' : 'play-circle'}
                            size={18}
                            color="#FFFFFF"
                          />
                          <Text
                            style={{
                              color: '#FFFFFF',
                              fontSize: sf(12.5, fontScale),
                              fontWeight: '800',
                            }}
                          >
                            {isPlayingAudio ? 'إيقاف الصوت' : 'تشغيل الصوت'}
                          </Text>
                        </TouchableOpacity>
                      )}

                      {imgs.length > 0 && (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={{ gap: 8 }}
                        >
                          {imgs.map((uri, i) => (
                            <TouchableOpacity
                              key={i}
                              onPress={() => setZoomImageUri(uri)}
                            >
                              <Image
                                source={{ uri }}
                                style={styles.previewImg}
                              />
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      )}

                      {!!les.pdfPreview && (
                        <TouchableOpacity
                          onPress={() => handleOpenPdfNative(les.pdfPreview)}
                          style={[
                            styles.primaryBtn,
                            { backgroundColor: C.badgeAmberBg },
                          ]}
                        >
                          <Ionicons
                            name="document-text"
                            size={16}
                            color={C.badgeAmberText}
                          />
                          <Text
                            style={{
                              color: C.badgeAmberText,
                              fontSize: sf(12.5, fontScale),
                              fontWeight: '800',
                            }}
                          >
                            فتح PDF
                          </Text>
                        </TouchableOpacity>
                      )}

                      {!!les.aiSummary && (
                        <Text
                          style={{
                            color: C.text,
                            fontSize: sf(13, fontScale),
                            textAlign: 'right',
                            lineHeight: sf(21, fontScale),
                          }}
                        >
                          {les.aiSummary}
                        </Text>
                      )}

                      {(les.aiKeyPoints || []).length > 0 && (
                        <View style={{ gap: 3 }}>
                          {(les.aiKeyPoints || []).map((pt, i) => (
                            <Text
                              key={i}
                              style={{
                                color: C.textSecondary,
                                fontSize: sf(12, fontScale),
                                textAlign: 'right',
                                lineHeight: sf(19, fontScale),
                              }}
                            >
                              • {pt}
                            </Text>
                          ))}
                        </View>
                      )}

                      {/* الأسئلة المدمجة */}
                      <View
                        style={[
                          styles.inlineQuestionsWrap,
                          { borderTopColor: C.border },
                        ]}
                      >
                        <View style={styles.qHeaderRow}>
                          <TouchableOpacity
                            onPress={() => {
                              setEditingQKey(`${les.id}_new`);
                              setQDraft({
                                question: '',
                                options: ['', '', '', ''],
                                correctIndex: 0,
                                explanation: '',
                                difficulty: 'متوسط',
                              });
                            }}
                            style={[
                              styles.playChip,
                              { backgroundColor: C.accentEmerald },
                            ]}
                          >
                            <Ionicons name="add" size={14} color="#FFFFFF" />
                            <Text
                              style={{
                                color: '#FFFFFF',
                                fontSize: sf(11, fontScale),
                                fontWeight: '800',
                              }}
                            >
                              سؤال
                            </Text>
                          </TouchableOpacity>
                          <Text
                            style={{
                              color: C.text,
                              fontSize: sf(13, fontScale),
                              fontWeight: '800',
                            }}
                          >
                            الأسئلة ({(les.aiQuestions || []).length})
                          </Text>
                        </View>

                        {(les.aiQuestions || []).map((q, idx) => {
                          const qKey = `${les.id}_${idx}`;
                          if (editingQKey === qKey && qDraft) {
                            return (
                              <View
                                key={idx}
                                style={[
                                  styles.qItem,
                                  {
                                    backgroundColor: C.bgCard,
                                    borderColor: C.accentIndigo,
                                  },
                                ]}
                              >
                                <TextInput
                                  value={qDraft.question}
                                  onChangeText={(v) =>
                                    setQDraft({ ...qDraft, question: v })
                                  }
                                  placeholder="السؤال..."
                                  placeholderTextColor={C.textMuted}
                                  textAlign="right"
                                  style={[
                                    styles.inputBox,
                                    {
                                      backgroundColor: C.bgInput,
                                      borderColor: C.borderStrong,
                                      color: C.text,
                                      fontSize: sf(12.5, fontScale),
                                    },
                                  ]}
                                />
                                {(qDraft.options || []).map((opt, oi) => (
                                  <View key={oi} style={styles.optEditRow}>
                                    <TouchableOpacity
                                      onPress={() =>
                                        setQDraft({
                                          ...qDraft,
                                          correctIndex: oi,
                                        })
                                      }
                                      style={[
                                        styles.correctToggle,
                                        {
                                          backgroundColor:
                                            qDraft.correctIndex === oi
                                              ? C.accentEmerald
                                              : C.bgCardAlt,
                                        },
                                      ]}
                                    >
                                      <Ionicons
                                        name="checkmark"
                                        size={14}
                                        color={
                                          qDraft.correctIndex === oi
                                            ? '#FFFFFF'
                                            : C.textMuted
                                        }
                                      />
                                    </TouchableOpacity>
                                    <TextInput
                                      value={opt}
                                      onChangeText={(v) => {
                                        const opts = [...qDraft.options];
                                        opts[oi] = v;
                                        setQDraft({ ...qDraft, options: opts });
                                      }}
                                      placeholder={`خيار ${oi + 1}`}
                                      placeholderTextColor={C.textMuted}
                                      textAlign="right"
                                      style={[
                                        styles.inputBox,
                                        {
                                          flex: 1,
                                          backgroundColor: C.bgInput,
                                          borderColor:
                                            qDraft.correctIndex === oi
                                              ? C.accentEmerald
                                              : C.borderStrong,
                                          color: C.text,
                                          fontSize: sf(12, fontScale),
                                        },
                                      ]}
                                    />
                                  </View>
                                ))}
                                <View style={styles.rowBtns}>
                                  <TouchableOpacity
                                    onPress={() => {
                                      setEditingQKey(null);
                                      setQDraft(null);
                                    }}
                                    style={[
                                      styles.mediaActionBtn,
                                      { backgroundColor: C.bgCardAlt },
                                    ]}
                                  >
                                    <Text
                                      style={{
                                        color: C.textSecondary,
                                        fontSize: sf(12, fontScale),
                                        fontWeight: '800',
                                      }}
                                    >
                                      إلغاء
                                    </Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    onPress={() =>
                                      handleSaveInlineQuestion(les, idx)
                                    }
                                    style={[
                                      styles.mediaActionBtn,
                                      { backgroundColor: C.accentEmerald },
                                    ]}
                                  >
                                    <Text
                                      style={{
                                        color: '#FFFFFF',
                                        fontSize: sf(12, fontScale),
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
                              key={idx}
                              style={[
                                styles.qItem,
                                {
                                  backgroundColor: C.bgCard,
                                  borderColor: C.border,
                                },
                              ]}
                            >
                              <View style={styles.qItemTop}>
                                <View style={{ flexDirection: 'row', gap: 5 }}>
                                  <TouchableOpacity
                                    onPress={() =>
                                      handleDeleteQuestion(les, idx)
                                    }
                                    style={[
                                      styles.miniBtn,
                                      { backgroundColor: C.badgeRoseBg },
                                    ]}
                                  >
                                    <Ionicons
                                      name="trash-outline"
                                      size={13}
                                      color={C.accentRose}
                                    />
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    onPress={() => {
                                      setEditingQKey(qKey);
                                      const opts = Array.isArray(q.options)
                                        ? [...q.options]
                                        : [];
                                      while (opts.length < 4) opts.push('');
                                      setQDraft({
                                        ...JSON.parse(JSON.stringify(q)),
                                        options: opts.slice(0, 4),
                                      });
                                    }}
                                    style={[
                                      styles.miniBtn,
                                      { backgroundColor: C.badgeAmberBg },
                                    ]}
                                  >
                                    <Ionicons
                                      name="create-outline"
                                      size={13}
                                      color={C.badgeAmberText}
                                    />
                                  </TouchableOpacity>
                                </View>
                                <Text
                                  style={{
                                    color: C.text,
                                    fontSize: sf(12.5, fontScale),
                                    fontWeight: '700',
                                    flex: 1,
                                    textAlign: 'right',
                                  }}
                                >
                                  {idx + 1}. {q.question}
                                </Text>
                              </View>
                              <Text
                                style={{
                                  color: C.accentEmerald,
                                  fontSize: sf(11.5, fontScale),
                                  fontWeight: '700',
                                  textAlign: 'right',
                                }}
                              >
                                ✓ {q.options?.[q.correctIndex]}
                              </Text>
                            </View>
                          );
                        })}

                        {editingQKey === `${les.id}_new` && qDraft && (
                          <View
                            style={[
                              styles.qItem,
                              {
                                backgroundColor: C.bgCard,
                                borderColor: C.accentEmerald,
                              },
                            ]}
                          >
                            <TextInput
                              value={qDraft.question}
                              onChangeText={(v) =>
                                setQDraft({ ...qDraft, question: v })
                              }
                              placeholder="نص السؤال..."
                              placeholderTextColor={C.textMuted}
                              textAlign="right"
                              style={[
                                styles.inputBox,
                                {
                                  backgroundColor: C.bgInput,
                                  borderColor: C.borderStrong,
                                  color: C.text,
                                  fontSize: sf(12.5, fontScale),
                                },
                              ]}
                            />
                            {(qDraft.options || []).map((opt, oi) => (
                              <View key={oi} style={styles.optEditRow}>
                                <TouchableOpacity
                                  onPress={() =>
                                    setQDraft({ ...qDraft, correctIndex: oi })
                                  }
                                  style={[
                                    styles.correctToggle,
                                    {
                                      backgroundColor:
                                        qDraft.correctIndex === oi
                                          ? C.accentEmerald
                                          : C.bgCardAlt,
                                    },
                                  ]}
                                >
                                  <Ionicons
                                    name="checkmark"
                                    size={14}
                                    color={
                                      qDraft.correctIndex === oi
                                        ? '#FFFFFF'
                                        : C.textMuted
                                    }
                                  />
                                </TouchableOpacity>
                                <TextInput
                                  value={opt}
                                  onChangeText={(v) => {
                                    const opts = [...qDraft.options];
                                    opts[oi] = v;
                                    setQDraft({ ...qDraft, options: opts });
                                  }}
                                  placeholder={`خيار ${oi + 1}`}
                                  placeholderTextColor={C.textMuted}
                                  textAlign="right"
                                  style={[
                                    styles.inputBox,
                                    {
                                      flex: 1,
                                      backgroundColor: C.bgInput,
                                      borderColor:
                                        qDraft.correctIndex === oi
                                          ? C.accentEmerald
                                          : C.borderStrong,
                                      color: C.text,
                                      fontSize: sf(12, fontScale),
                                    },
                                  ]}
                                />
                              </View>
                            ))}
                            <View style={styles.rowBtns}>
                              <TouchableOpacity
                                onPress={() => {
                                  setEditingQKey(null);
                                  setQDraft(null);
                                }}
                                style={[
                                  styles.mediaActionBtn,
                                  { backgroundColor: C.bgCardAlt },
                                ]}
                              >
                                <Text
                                  style={{
                                    color: C.textSecondary,
                                    fontSize: sf(12, fontScale),
                                    fontWeight: '800',
                                  }}
                                >
                                  إلغاء
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() =>
                                  handleSaveInlineQuestion(les, -1)
                                }
                                style={[
                                  styles.mediaActionBtn,
                                  { backgroundColor: C.accentEmerald },
                                ]}
                              >
                                <Text
                                  style={{
                                    color: '#FFFFFF',
                                    fontSize: sf(12, fontScale),
                                    fontWeight: '800',
                                  }}
                                >
                                  إضافة
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}
                      </View>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* نافذة تعديل الدرس */}
      <Modal
        visible={!!editLesson}
        transparent
        animationType="slide"
        onRequestClose={() => setEditLesson(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: C.bgOverlay }]}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: C.bgCard,
                borderColor: C.borderStrong,
                maxHeight: '85%',
              },
            ]}
          >
            <View style={styles.qHeaderRow}>
              <TouchableOpacity onPress={() => setEditLesson(null)}>
                <Ionicons name="close" size={21} color={C.textMuted} />
              </TouchableOpacity>
              <Text
                style={{
                  color: C.text,
                  fontSize: sf(14.5, fontScale),
                  fontWeight: '800',
                }}
              >
                تعديل الدرس
              </Text>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 10 }}
            >
              <TextInput
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="العنوان"
                placeholderTextColor={C.textMuted}
                textAlign="right"
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: C.bgInput,
                    borderColor: C.borderStrong,
                    color: C.text,
                    fontSize: sf(13.5, fontScale),
                  },
                ]}
              />

              <View style={styles.rowBtns}>
                <TouchableOpacity
                  onPress={() => pickMultipleImages('edit')}
                  style={[
                    styles.mediaActionBtn,
                    { backgroundColor: C.badgeIndigoBg },
                  ]}
                >
                  <Ionicons
                    name="images-outline"
                    size={16}
                    color={C.badgeIndigoText}
                  />
                  <Text
                    style={{
                      color: C.badgeIndigoText,
                      fontSize: sf(12, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    + صور
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => captureImageFromCamera('edit')}
                  style={[
                    styles.mediaActionBtn,
                    { backgroundColor: C.badgeSkyBg },
                  ]}
                >
                  <Ionicons
                    name="camera-outline"
                    size={16}
                    color={C.badgeSkyText}
                  />
                  <Text
                    style={{
                      color: C.badgeSkyText,
                      fontSize: sf(12, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    كاميرا
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => pickPdfDocument('edit')}
                  style={[
                    styles.mediaActionBtn,
                    { backgroundColor: C.badgeAmberBg },
                  ]}
                >
                  <Ionicons
                    name="document-text-outline"
                    size={16}
                    color={C.badgeAmberText}
                  />
                  <Text
                    style={{
                      color: C.badgeAmberText,
                      fontSize: sf(12, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    PDF
                  </Text>
                </TouchableOpacity>
              </View>

              {editImages.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {editImages.map((uri, i) => (
                    <View key={i} style={styles.thumbWrap}>
                      <Image source={{ uri }} style={styles.thumbImg} />
                      <TouchableOpacity
                        onPress={() =>
                          setEditImages((prev) =>
                            prev.filter((_, idx) => idx !== i)
                          )
                        }
                        style={styles.thumbDelBtn}
                      >
                        <Ionicons name="close" size={13} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}

              <TextInput
                value={editSummary}
                onChangeText={setEditSummary}
                placeholder="الملخص..."
                placeholderTextColor={C.textMuted}
                multiline
                numberOfLines={3}
                textAlign="right"
                textAlignVertical="top"
                style={[
                  styles.textArea,
                  {
                    backgroundColor: C.bgInput,
                    borderColor: C.borderStrong,
                    color: C.text,
                    fontSize: sf(13, fontScale),
                  },
                ]}
              />

              <TextInput
                value={editRawText}
                onChangeText={setEditRawText}
                placeholder="النص..."
                placeholderTextColor={C.textMuted}
                multiline
                numberOfLines={3}
                textAlign="right"
                textAlignVertical="top"
                style={[
                  styles.textArea,
                  {
                    backgroundColor: C.bgInput,
                    borderColor: C.borderStrong,
                    color: C.text,
                    fontSize: sf(13, fontScale),
                  },
                ]}
              />
            </ScrollView>

            <TouchableOpacity
              onPress={handleSaveLessonEdits}
              style={[styles.primaryBtn, { backgroundColor: C.accentEmerald }]}
            >
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: sf(13.5, fontScale),
                  fontWeight: '800',
                }}
              >
                حفظ
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* نافذة إعدادات الأستاذ */}
      <Modal
        visible={showProfileModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowProfileModal(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: C.bgOverlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: C.bgCard, borderColor: C.borderStrong },
            ]}
          >
            <View style={styles.qHeaderRow}>
              <TouchableOpacity onPress={() => setShowProfileModal(false)}>
                <Ionicons name="close" size={21} color={C.textMuted} />
              </TouchableOpacity>
              <Text
                style={{
                  color: C.text,
                  fontSize: sf(14.5, fontScale),
                  fontWeight: '800',
                }}
              >
                الإعدادات
              </Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {TEACHER_AVATARS.map((ic) => (
                <TouchableOpacity
                  key={ic}
                  onPress={() => setProfIcon(ic)}
                  style={[
                    styles.emojiPickBtn,
                    {
                      backgroundColor:
                        profIcon === ic ? teacherAccent : C.bgCardAlt,
                      borderColor: profIcon === ic ? teacherAccent : C.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 19 }}>{ic}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.colorRow}>
              {Object.entries(COLOR_THEMES).map(([key, val]) => (
                <TouchableOpacity
                  key={key}
                  onPress={() => setProfColor(key)}
                  style={[
                    styles.colorSwatch,
                    {
                      backgroundColor: val.swatch,
                      borderWidth: profColor === key ? 3 : 0,
                      borderColor: '#FFFFFF',
                    },
                  ]}
                />
              ))}
            </View>

            <TextInput
              value={profName}
              onChangeText={setProfName}
              placeholder="الاسم"
              placeholderTextColor={C.textMuted}
              textAlign="right"
              style={[
                styles.inputBox,
                {
                  backgroundColor: C.bgInput,
                  borderColor: C.borderStrong,
                  color: C.text,
                  fontSize: sf(13.5, fontScale),
                },
              ]}
            />
            <TextInput
              value={profPass}
              onChangeText={setProfPass}
              placeholder="الرمز"
              placeholderTextColor={C.textMuted}
              textAlign="right"
              style={[
                styles.inputBox,
                {
                  backgroundColor: C.bgInput,
                  borderColor: C.borderStrong,
                  color: C.text,
                  fontSize: sf(13.5, fontScale),
                },
              ]}
            />

            <TouchableOpacity
              onPress={handleSaveProfile}
              style={[styles.primaryBtn, { backgroundColor: teacherAccent }]}
            >
              <Text
                style={{
                  color: '#FFFFFF',
                  fontSize: sf(13.5, fontScale),
                  fontWeight: '800',
                }}
              >
                حفظ
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* عارض الصورة بملء الشاشة */}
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
    flex: 1,
  },
  teacherAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    ...APPLE_CARD_SHADOW,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  dotAccent: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sectionTitle: { fontWeight: '800', textAlign: 'right' },
  inputBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontWeight: '600',
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 72,
    fontWeight: '500',
  },
  attachBar: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  attachChip: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
  },
  attachIconOnly: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbWrap: { position: 'relative' },
  thumbImg: { width: 70, height: 70, borderRadius: 12 },
  thumbDelBtn: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(239,68,68,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbIndex: {
    position: 'absolute',
    bottom: 3,
    left: 3,
    backgroundColor: 'rgba(15,23,42,0.75)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  thumbIndexText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  addMoreThumb: {
    width: 70,
    height: 70,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachedPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
  },
  playChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
  },
  publishFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  qChipsRow: { flexDirection: 'row', gap: 5 },
  qCountChip: {
    width: 32,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  publishBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 12,
  },
  lessonsSection: { gap: 10 },
  lessonsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    paddingHorizontal: 2,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 12,
    height: 42,
    ...APPLE_SOFT_SHADOW,
  },
  searchInput: { flex: 1, paddingVertical: 6, fontWeight: '600' },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 22,
    alignItems: 'center',
    gap: 6,
  },
  lessonCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 13,
    gap: 10,
    ...APPLE_SOFT_SHADOW,
  },
  lessonTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  lessonIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 10,
  },
  lessonMetaRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 5,
  },
  metaPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 7,
    fontWeight: '700',
    overflow: 'hidden',
  },
  inlineDetailBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  inlineQuestionsWrap: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8,
  },
  primaryBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  previewImg: { width: 110, height: 110, borderRadius: 12 },
  qHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qItem: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 5,
  },
  qItemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  miniBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 390,
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  rowBtns: {
    flexDirection: 'row-reverse',
    gap: 8,
  },
  mediaActionBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
  },
  optEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  correctToggle: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiPickBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'center',
    gap: 10,
  },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  zoomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  zoomImage: { width: '100%', height: '82%' },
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
