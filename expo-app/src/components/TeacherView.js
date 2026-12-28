import React, { useState, useEffect } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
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
  theme = 'dark',
  onToggleTheme,
  fontScale = DEFAULT_FONT_SCALE,
}) {
  const C = getThemePalette(theme);
  const [activeTab, setActiveTab] = useState('upload'); // 'upload' | 'lessons'

  // بيانات الأستاذ الحية من قاعدة البيانات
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

  // حقول رفع درس جديد (مع دعم رفع أكثر من صورة!)
  const [title, setTitle] = useState('');
  const [fileType, setFileType] = useState('text'); // 'text' | 'image' | 'pdf'
  const [rawText, setRawText] = useState('');
  const [imagePreviews, setImagePreviews] = useState([]);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [fileName, setFileName] = useState('');
  const [questionCount, setQuestionCount] = useState('5');

  // التسجيل الصوتي للأستاذ عبر expo-audio
  const audioRecorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder);
  const [audioPreview, setAudioPreview] = useState(null);
  const [audioName, setAudioName] = useState('');
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // نافذة معاينة الـ AI + تعديل الأسئلة
  const [previewLessonId, setPreviewLessonId] = useState(null);
  const [editingQIdx, setEditingQIdx] = useState(null);
  const [qDraft, setQDraft] = useState(null);
  const [zoomImageUri, setZoomImageUri] = useState(null);

  // نافذة تعديل الدرس
  const [editLesson, setEditLesson] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editRawText, setEditRawText] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editImages, setEditImages] = useState([]);
  const [editPdf, setEditPdf] = useState(null);
  const [editFileName, setEditFileName] = useState('');

  // نافذة إعدادات الأستاذ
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

  const myLessons = (dbState?.lessons || []).filter(
    (l) => l.subjectId === teacherSession.subjectId
  );

  const previewLesson = myLessons.find((l) => l.id === previewLessonId) || null;

  // اختيار صورة أو عدة صور من المعرض (رفع أكثر من صورة)
  const pickMultipleImages = async (target = 'create') => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('صلاحية الصور', 'يرجى السماح للتطبيق بالوصول إلى الصور.');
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
        setImagePreviews((prev) => [...prev, ...added]);
        setFileType('image');
        setFileName(`${imagePreviews.length + added.length} صورة للدرس`);
      } else {
        setEditImages((prev) => [...prev, ...added]);
      }
    } catch (err) {
      Alert.alert('خطأ', 'تعذر قراءة الصور المختارة.');
    }
  };

  // التقاط صورة مباشرة بالكاميرا وإضافتها إلى قائمة صور الدرس
  const captureImageFromCamera = async (target = 'create') => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('صلاحية الكاميرا', 'يرجى السماح للتطبيق باستخدام الكاميرا.');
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
        setImagePreviews((prev) => [...prev, dataUrl]);
        setFileType('image');
        setFileName(`${imagePreviews.length + 1} صورة للدرس`);
      } else {
        setEditImages((prev) => [...prev, dataUrl]);
      }
    } catch {
      Alert.alert('خطأ', 'تعذر فتح الكاميرا.');
    }
  };

  // اختيار ملف PDF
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
        setFileType('pdf');
      } else {
        setEditPdf(dataUrl);
        setEditFileName(asset.name || 'ملف_الدرس.pdf');
      }
    } catch {
      Alert.alert('خطأ', 'تعذر قراءة ملف PDF.');
    }
  };

  // اختيار ملف صوتي من الجهاز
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
      setAudioName(asset.name || 'تسجيل_صوتي.m4a');
    } catch {
      Alert.alert('خطأ', 'تعذر قراءة الملف الصوتي.');
    }
  };

  // بدء/إيقاف التسجيل الصوتي الأصلي للأستاذ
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
          setAudioName('تسجيل_الأستاذ_الصوتي.m4a');
        }
      } else {
        stopAllAudioAndSpeech();
        setIsPlayingAudio(false);
        const perm = await requestRecordingPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            'صلاحية المايكروفون',
            'يرجى السماح للتطبيق بالوصول إلى المايكروفون لتسجيل الشرح.'
          );
          return;
        }
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        await audioRecorder.prepareToRecordAsync();
        audioRecorder.record();
      }
    } catch (err) {
      Alert.alert('تعذر التسجيل', 'حدث خطأ أثناء تشغيل المايكروفون.');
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
      Alert.alert('ملف PDF', 'ملف الـ PDF محفوظ ومربوط مع الذكاء الاصطناعي.');
    }
  };

  // تحليل ونشر الدرس عبر Gemini AI
  const handlePublishLesson = async () => {
    if (!title.trim()) {
      Alert.alert('تنبيه', 'يرجى كتابة عنوان الدرس أولاً.');
      return;
    }
    if (
      !rawText.trim() &&
      imagePreviews.length === 0 &&
      !pdfPreview &&
      !audioPreview
    ) {
      Alert.alert(
        'محتوى الدرس مطلوب',
        'يرجى كتابة نص الدرس أو رفع صورة/صور أو ملف PDF أو تسجيل صوتي.'
      );
      return;
    }

    setIsAnalyzing(true);
    try {
      const aiData = await analyzeLessonWithAI({
        title: title.trim(),
        subjectName: teacherSession.subjectName,
        stageName: teacherSession.stageName,
        rawText: rawText.trim(),
        fileDataUrl: fileType === 'pdf' ? pdfPreview : imagePreviews[0] || null,
        fileMimeType: fileType === 'pdf' ? 'application/pdf' : 'image/jpeg',
        imageDataUrls: fileType === 'image' ? imagePreviews : [],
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
        fileType,
        fileName,
        rawText: rawText.trim(),
        imagePreview: imagePreviews[0] || null,
        imagePreviews,
        pdfPreview,
        audioPreview,
        audioName,
        aiData,
      });

      // إعادة تصفير النموذج والانتقال للمعاينة
      setTitle('');
      setRawText('');
      setImagePreviews([]);
      setPdfPreview(null);
      setFileName('');
      setAudioPreview(null);
      setAudioName('');
      setActiveTab('lessons');
      setPreviewLessonId(created.id);
    } catch {
      Alert.alert('خطأ', 'حدث خطأ أثناء تحليل الدرس، يرجى المحاولة مجدداً.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // فتح نافذة تعديل الدرس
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
      fileType: editPdf
        ? 'pdf'
        : editImages.length > 0
        ? 'image'
        : 'text',
    });
    if (res?.error) {
      Alert.alert('تنبيه', res.error);
      return;
    }
    setEditLesson(null);
  };

  // تعديل أو إضافة سؤال داخل معاينة الـ AI
  const handleSaveQuestionDraft = () => {
    if (!previewLesson || !qDraft || !qDraft.question.trim()) return;
    const list = [...(previewLesson.aiQuestions || [])];
    if (editingQIdx === -1) {
      list.push(qDraft);
    } else {
      list[editingQIdx] = qDraft;
    }
    updateLessonQuestions(previewLesson.id, list);
    setEditingQIdx(null);
    setQDraft(null);
  };

  const handleDeleteQuestion = (idx) => {
    if (!previewLesson) return;
    const list = (previewLesson.aiQuestions || []).filter((_, i) => i !== idx);
    updateLessonQuestions(previewLesson.id, list);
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
  const recFormatted = `${String(Math.floor(recSec / 60)).padStart(2, '0')}:${String(
    recSec % 60
  ).padStart(2, '0')}`;

  return (
    <View style={[styles.container, { backgroundColor: C.bg }]}>
      {/* الهيدر العلوي للأستاذ */}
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
            <Text style={{ fontSize: 21 }}>{teacherIconLive}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text
              style={{
                color: C.text,
                fontSize: sf(14.5, fontScale),
                fontWeight: '900',
              }}
              numberOfLines={1}
            >
              {teacherNameLive}
            </Text>
            <Text
              style={{
                color: C.textMuted,
                fontSize: sf(11, fontScale),
                fontWeight: '700',
              }}
              numberOfLines={1}
            >
              {teacherSession.subjectName} • {teacherSession.stageName}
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

      {/* شريط التبويبات */}
      <View
        style={[
          styles.tabsBar,
          { backgroundColor: C.headerBg, borderBottomColor: C.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => setActiveTab('upload')}
          style={[
            styles.topTab,
            activeTab === 'upload' && { backgroundColor: teacherAccent },
          ]}
        >
          <Ionicons
            name="cloud-upload-outline"
            size={16}
            color={activeTab === 'upload' ? '#ffffff' : C.textSecondary}
          />
          <Text
            style={{
              color: activeTab === 'upload' ? '#ffffff' : C.textSecondary,
              fontSize: sf(12.5, fontScale),
              fontWeight: '900',
            }}
          >
            رفع درس جديد
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('lessons')}
          style={[
            styles.topTab,
            activeTab === 'lessons' && { backgroundColor: C.accentIndigo },
          ]}
        >
          <Ionicons
            name="library-outline"
            size={16}
            color={activeTab === 'lessons' ? '#ffffff' : C.textSecondary}
          />
          <Text
            style={{
              color: activeTab === 'lessons' ? '#ffffff' : C.textSecondary,
              fontSize: sf(12.5, fontScale),
              fontWeight: '900',
            }}
          >
            دروسي المنشورة ({myLessons.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {activeTab === 'upload' ? (
          <View
            style={[
              styles.card,
              { backgroundColor: C.bgCard, borderColor: C.border },
            ]}
          >
            <Text
              style={[
                styles.sectionTitle,
                { color: C.text, fontSize: sf(15, fontScale) },
              ]}
            >
              ✨ إعداد ونشر درس ذكي للطلاب
            </Text>

            <Text
              style={[
                styles.fieldLabel,
                { color: C.textSecondary, fontSize: sf(12.5, fontScale) },
              ]}
            >
              عنوان الدرس
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="مثال: الجهاز الهضمي في الإنسان"
              placeholderTextColor={C.textMuted}
              textAlign="right"
              style={[
                styles.inputBox,
                {
                  backgroundColor: C.bgInput,
                  borderColor: C.borderStrong,
                  color: C.text,
                  fontSize: sf(14, fontScale),
                },
              ]}
            />

            {/* نوع المادة المرفوعة */}
            <Text
              style={[
                styles.fieldLabel,
                { color: C.textSecondary, fontSize: sf(12.5, fontScale) },
              ]}
            >
              طريقة رفع المادة
            </Text>
            <View style={styles.typeRow}>
              {[
                { id: 'text', label: 'نص مكتوب', icon: 'document-text-outline' },
                { id: 'image', label: 'صور (متعددة)', icon: 'images-outline' },
                { id: 'pdf', label: 'ملف PDF', icon: 'document-attach-outline' },
              ].map((t) => {
                const active = fileType === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => setFileType(t.id)}
                    style={[
                      styles.typeBtn,
                      {
                        backgroundColor: active ? teacherAccent : C.bgCardAlt,
                        borderColor: active ? teacherAccent : C.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={t.icon}
                      size={16}
                      color={active ? '#ffffff' : C.textSecondary}
                    />
                    <Text
                      style={{
                        color: active ? '#ffffff' : C.textSecondary,
                        fontSize: sf(11.5, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* رفع صور متعددة */}
            {fileType === 'image' && (
              <View
                style={[
                  styles.mediaBox,
                  { backgroundColor: C.bgCardAlt, borderColor: C.border },
                ]}
              >
                <View style={styles.rowBtns}>
                  <TouchableOpacity
                    onPress={() => pickMultipleImages('create')}
                    style={[
                      styles.mediaActionBtn,
                      { backgroundColor: C.accentIndigo },
                    ]}
                  >
                    <Ionicons name="images" size={17} color="#ffffff" />
                    <Text
                      style={{
                        color: '#ffffff',
                        fontSize: sf(12.5, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      {imagePreviews.length > 0
                        ? '+ إضافة صورة أخرى'
                        : 'اختيار صور من المعرض'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => captureImageFromCamera('create')}
                    style={[
                      styles.mediaActionBtn,
                      { backgroundColor: C.accentSky },
                    ]}
                  >
                    <Ionicons name="camera" size={17} color="#ffffff" />
                    <Text
                      style={{
                        color: '#ffffff',
                        fontSize: sf(12.5, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      تصوير بالكاميرا
                    </Text>
                  </TouchableOpacity>
                </View>

                {imagePreviews.length > 0 && (
                  <View style={{ gap: 8 }}>
                    <Text
                      style={{
                        color: C.accentEmerald,
                        fontSize: sf(12, fontScale),
                        fontWeight: '800',
                        textAlign: 'right',
                      }}
                    >
                      🖼️ تم اختيار {imagePreviews.length} صورة — سيقوم الذكاء الاصطناعي بقراءتها جميعاً
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 10 }}
                    >
                      {imagePreviews.map((imgUri, idx) => (
                        <View key={idx} style={styles.thumbWrap}>
                          <TouchableOpacity
                            onPress={() => setZoomImageUri(imgUri)}
                          >
                            <Image
                              source={{ uri: imgUri }}
                              style={styles.thumbImg}
                            />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() =>
                              setImagePreviews((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            style={styles.thumbDelBtn}
                          >
                            <Ionicons name="close" size={14} color="#ffffff" />
                          </TouchableOpacity>
                          <View style={styles.thumbIndex}>
                            <Text style={styles.thumbIndexText}>{idx + 1}</Text>
                          </View>
                        </View>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </View>
            )}

            {/* رفع ملف PDF */}
            {fileType === 'pdf' && (
              <View
                style={[
                  styles.mediaBox,
                  { backgroundColor: C.bgCardAlt, borderColor: C.border },
                ]}
              >
                <TouchableOpacity
                  onPress={() => pickPdfDocument('create')}
                  style={[
                    styles.mediaActionBtn,
                    { backgroundColor: C.accentAmber },
                  ]}
                >
                  <Ionicons name="document-attach" size={18} color="#0f172a" />
                  <Text
                    style={{
                      color: '#0f172a',
                      fontSize: sf(13, fontScale),
                      fontWeight: '900',
                    }}
                  >
                    {pdfPreview ? 'تغيير ملف PDF' : 'اختيار ملف PDF من الجهاز'}
                  </Text>
                </TouchableOpacity>
                {!!pdfPreview && (
                  <View style={styles.attachedRow}>
                    <TouchableOpacity
                      onPress={() => {
                        setPdfPreview(null);
                        setFileName('');
                      }}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color={C.accentRose}
                      />
                    </TouchableOpacity>
                    <Text
                      style={{
                        color: C.accentEmerald,
                        fontSize: sf(12.5, fontScale),
                        fontWeight: '800',
                        flex: 1,
                        textAlign: 'right',
                      }}
                      numberOfLines={1}
                    >
                      📄 {fileName || 'ملف_الدرس.pdf'}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* ملاحظات / نص الدرس */}
            <Text
              style={[
                styles.fieldLabel,
                { color: C.textSecondary, fontSize: sf(12.5, fontScale) },
              ]}
            >
              {fileType === 'text'
                ? 'محتوى وشرح الدرس'
                : 'ملاحظات نصية إضافية للذكاء الاصطناعي (اختياري)'}
            </Text>
            <TextInput
              value={rawText}
              onChangeText={setRawText}
              placeholder="اكتب شرح الدرس أو النقاط التي تود التركيز عليها..."
              placeholderTextColor={C.textMuted}
              multiline
              numberOfLines={4}
              textAlign="right"
              textAlignVertical="top"
              style={[
                styles.textArea,
                {
                  backgroundColor: C.bgInput,
                  borderColor: C.borderStrong,
                  color: C.text,
                  fontSize: sf(13.5, fontScale),
                },
              ]}
            />

            {/* التوجيه الصوتي للأستاذ (تسجيل مباشر أو رفع صوت) */}
            <View
              style={[
                styles.mediaBox,
                { backgroundColor: C.bgCardAlt, borderColor: C.border },
              ]}
            >
              <Text
                style={{
                  color: C.text,
                  fontSize: sf(13, fontScale),
                  fontWeight: '900',
                  textAlign: 'right',
                }}
              >
                🎙️ توجيه صوتي من الأستاذ (يستمع له الـ AI والطالب)
              </Text>
              <View style={styles.rowBtns}>
                <TouchableOpacity
                  onPress={handleToggleRecording}
                  style={[
                    styles.mediaActionBtn,
                    {
                      backgroundColor: recorderState.isRecording
                        ? C.accentRose
                        : C.accentPurple,
                    },
                  ]}
                >
                  <Ionicons
                    name={recorderState.isRecording ? 'stop-circle' : 'mic'}
                    size={17}
                    color="#ffffff"
                  />
                  <Text
                    style={{
                      color: '#ffffff',
                      fontSize: sf(12, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    {recorderState.isRecording
                      ? `إيقاف (${recFormatted})`
                      : 'تسجيل صوتي'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={pickAudioDocument}
                  style={[
                    styles.mediaActionBtn,
                    { backgroundColor: C.bgCard, borderWidth: 1, borderColor: C.borderStrong },
                  ]}
                >
                  <Ionicons name="musical-notes" size={16} color={C.text} />
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(12, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    رفع ملف صوت
                  </Text>
                </TouchableOpacity>
              </View>

              {!!audioPreview && (
                <View style={styles.attachedRow}>
                  <TouchableOpacity
                    onPress={() => {
                      stopAllAudioAndSpeech();
                      setIsPlayingAudio(false);
                      setAudioPreview(null);
                      setAudioName('');
                    }}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={C.accentRose}
                    />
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
                      size={15}
                      color={C.badgeEmeraldText}
                    />
                    <Text
                      style={{
                        color: C.badgeEmeraldText,
                        fontSize: sf(12, fontScale),
                        fontWeight: '800',
                      }}
                    >
                      {isPlayingAudio ? 'إيقاف الصوت' : 'استماع للتسجيل'}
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
                    🎧 {audioName}
                  </Text>
                </View>
              )}
            </View>

            {/* عدد الأسئلة المولدة */}
            <View style={styles.qCountRow}>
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
                        color: questionCount === n ? '#ffffff' : C.textSecondary,
                        fontSize: sf(12.5, fontScale),
                        fontWeight: '900',
                      }}
                    >
                      {n}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text
                style={{
                  color: C.textSecondary,
                  fontSize: sf(12.5, fontScale),
                  fontWeight: '800',
                }}
              >
                عدد أسئلة الكويز:
              </Text>
            </View>

            {/* زر التحليل والنشر */}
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
                  <ActivityIndicator color="#ffffff" size="small" />
                  <Text
                    style={{
                      color: '#ffffff',
                      fontSize: sf(14, fontScale),
                      fontWeight: '900',
                    }}
                  >
                    جاري التحليل بالذكاء الاصطناعي...
                  </Text>
                </>
              ) : (
                <>
                  <Ionicons name="sparkles" size={19} color="#ffffff" />
                  <Text
                    style={{
                      color: '#ffffff',
                      fontSize: sf(14, fontScale),
                      fontWeight: '900',
                    }}
                  >
                    تحليل ونشر الدرس للطلاب
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          /* قائمة دروس الأستاذ المنشورة */
          <View style={{ gap: 12 }}>
            {myLessons.length === 0 ? (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: C.bgCard,
                    borderColor: C.border,
                    alignItems: 'center',
                    paddingVertical: 30,
                  },
                ]}
              >
                <Ionicons
                  name="book-outline"
                  size={38}
                  color={C.textMuted}
                />
                <Text
                  style={{
                    color: C.textMuted,
                    fontSize: sf(13.5, fontScale),
                    fontWeight: '700',
                  }}
                >
                  لم تقم برفع أي درس لهذه المادة بعد.
                </Text>
              </View>
            ) : (
              myLessons.map((les) => {
                const imgs = getLessonImagesList(les);
                return (
                  <View
                    key={les.id}
                    style={[
                      styles.card,
                      { backgroundColor: C.bgCard, borderColor: C.border },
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
                      📘 {les.title}
                    </Text>

                    <View style={styles.lessonMetaRow}>
                      <View
                        style={[
                          styles.metaPill,
                          { backgroundColor: C.badgeIndigoBg },
                        ]}
                      >
                        <Text
                          style={{
                            color: C.badgeIndigoText,
                            fontSize: sf(11, fontScale),
                            fontWeight: '800',
                          }}
                        >
                          ❓ {(les.aiQuestions || []).length} سؤال
                        </Text>
                      </View>
                      {imgs.length > 0 && (
                        <View
                          style={[
                            styles.metaPill,
                            { backgroundColor: C.badgeSkyBg },
                          ]}
                        >
                          <Text
                            style={{
                              color: C.badgeSkyText,
                              fontSize: sf(11, fontScale),
                              fontWeight: '800',
                            }}
                          >
                            🖼️ {imgs.length} صورة
                          </Text>
                        </View>
                      )}
                      {!!les.pdfPreview && (
                        <View
                          style={[
                            styles.metaPill,
                            { backgroundColor: C.badgeAmberBg },
                          ]}
                        >
                          <Text
                            style={{
                              color: C.badgeAmberText,
                              fontSize: sf(11, fontScale),
                              fontWeight: '800',
                            }}
                          >
                            📄 PDF
                          </Text>
                        </View>
                      )}
                      {!!les.audioPreview && (
                        <View
                          style={[
                            styles.metaPill,
                            { backgroundColor: C.badgeEmeraldBg },
                          ]}
                        >
                          <Text
                            style={{
                              color: C.badgeEmeraldText,
                              fontSize: sf(11, fontScale),
                              fontWeight: '800',
                            }}
                          >
                            🎙️ صوت الأستاذ
                          </Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.rowBtns}>
                      <TouchableOpacity
                        onPress={() => {
                          Alert.alert(
                            'حذف الدرس',
                            `هل تريد حذف درس "${les.title}"؟`,
                            [
                              { text: 'إلغاء', style: 'cancel' },
                              {
                                text: 'حذف',
                                style: 'destructive',
                                onPress: () => deleteLesson(les.id),
                              },
                            ]
                          );
                        }}
                        style={[
                          styles.lessonActionBtn,
                          { backgroundColor: C.badgeRoseBg, flex: 0.65 },
                        ]}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={15}
                          color={C.accentRose}
                        />
                        <Text
                          style={{
                            color: C.badgeRoseText,
                            fontSize: sf(11.5, fontScale),
                            fontWeight: '800',
                          }}
                        >
                          حذف
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => openEditLessonModal(les)}
                        style={[
                          styles.lessonActionBtn,
                          { backgroundColor: C.badgeAmberBg },
                        ]}
                      >
                        <Ionicons
                          name="create-outline"
                          size={15}
                          color={C.badgeAmberText}
                        />
                        <Text
                          style={{
                            color: C.badgeAmberText,
                            fontSize: sf(11.5, fontScale),
                            fontWeight: '800',
                          }}
                        >
                          تعديل
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => setPreviewLessonId(les.id)}
                        style={[
                          styles.lessonActionBtn,
                          { backgroundColor: C.accentIndigo, flex: 1.2 },
                        ]}
                      >
                        <Ionicons name="eye-outline" size={15} color="#ffffff" />
                        <Text
                          style={{
                            color: '#ffffff',
                            fontSize: sf(11.5, fontScale),
                            fontWeight: '900',
                          }}
                        >
                          معاينة الـ AI والأسئلة
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* نافذة معاينة الـ AI وإدارة الأسئلة */}
      <Modal
        visible={!!previewLesson}
        animationType="slide"
        onRequestClose={() => {
          stopAllAudioAndSpeech();
          setIsPlayingAudio(false);
          setPreviewLessonId(null);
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
                setIsPlayingAudio(false);
                setPreviewLessonId(null);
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
              معاينة: {previewLesson?.title}
            </Text>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent}>
            {previewLesson && (
              <View style={{ gap: 14 }}>
                {/* صوت الأستاذ إن وجد */}
                {!!previewLesson.audioPreview && (
                  <TouchableOpacity
                    onPress={() =>
                      handleTogglePlayAudio(previewLesson.audioPreview)
                    }
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: C.accentPurple },
                    ]}
                  >
                    <Ionicons
                      name={isPlayingAudio ? 'stop-circle' : 'play-circle'}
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
                      {isPlayingAudio
                        ? 'إيقاف تسجيل الأستاذ'
                        : '🎧 الاستماع إلى توجيه الأستاذ الصوتي'}
                    </Text>
                  </TouchableOpacity>
                )}

                {/* صور الدرس المتعددة */}
                {getLessonImagesList(previewLesson).length > 0 && (
                  <View
                    style={[
                      styles.card,
                      { backgroundColor: C.bgCard, borderColor: C.border },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sectionTitle,
                        { color: C.text, fontSize: sf(13.5, fontScale) },
                      ]}
                    >
                      🖼️ صور الدرس ({getLessonImagesList(previewLesson).length})
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 10 }}
                    >
                      {getLessonImagesList(previewLesson).map((uri, i) => (
                        <TouchableOpacity
                          key={i}
                          onPress={() => setZoomImageUri(uri)}
                        >
                          <Image source={{ uri }} style={styles.previewImg} />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* ملف PDF */}
                {!!previewLesson.pdfPreview && (
                  <TouchableOpacity
                    onPress={() => handleOpenPdfNative(previewLesson.pdfPreview)}
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: C.badgeAmberBg },
                    ]}
                  >
                    <Ionicons
                      name="document-text"
                      size={18}
                      color={C.badgeAmberText}
                    />
                    <Text
                      style={{
                        color: C.badgeAmberText,
                        fontSize: sf(13, fontScale),
                        fontWeight: '900',
                      }}
                    >
                      📄 فتح ملف PDF ({previewLesson.fileName || 'الدرس.pdf'})
                    </Text>
                  </TouchableOpacity>
                )}

                {/* الملخص الذكي */}
                <View
                  style={[
                    styles.card,
                    { backgroundColor: C.bgCard, borderColor: C.border },
                  ]}
                >
                  <Text
                    style={[
                      styles.sectionTitle,
                      { color: C.accentIndigo, fontSize: sf(14, fontScale) },
                    ]}
                  >
                    ✨ الملخص الذكي
                  </Text>
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(13.5, fontScale),
                      textAlign: 'right',
                      lineHeight: sf(22, fontScale),
                    }}
                  >
                    {previewLesson.aiSummary}
                  </Text>

                  {(previewLesson.aiKeyPoints || []).map((pt, i) => (
                    <Text
                      key={i}
                      style={{
                        color: C.textSecondary,
                        fontSize: sf(13, fontScale),
                        textAlign: 'right',
                        lineHeight: sf(20, fontScale),
                      }}
                    >
                      {pt}
                    </Text>
                  ))}
                </View>

                {/* أسئلة الاختبار مع إمكانية الإضافة والتعديل والحذف */}
                <View
                  style={[
                    styles.card,
                    { backgroundColor: C.bgCard, borderColor: C.border },
                  ]}
                >
                  <View style={styles.qHeaderRow}>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingQIdx(-1);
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
                      <Ionicons name="add" size={16} color="#ffffff" />
                      <Text
                        style={{
                          color: '#ffffff',
                          fontSize: sf(11.5, fontScale),
                          fontWeight: '900',
                        }}
                      >
                        إضافة سؤال
                      </Text>
                    </TouchableOpacity>
                    <Text
                      style={{
                        color: C.text,
                        fontSize: sf(14, fontScale),
                        fontWeight: '900',
                      }}
                    >
                      ❓ أسئلة الدرس ({(previewLesson.aiQuestions || []).length})
                    </Text>
                  </View>

                  {(previewLesson.aiQuestions || []).map((q, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.qItem,
                        { backgroundColor: C.bgCardAlt, borderColor: C.border },
                      ]}
                    >
                      <View style={styles.qItemTop}>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <TouchableOpacity
                            onPress={() => handleDeleteQuestion(idx)}
                            style={[
                              styles.miniBtn,
                              { backgroundColor: C.badgeRoseBg },
                            ]}
                          >
                            <Ionicons
                              name="trash-outline"
                              size={14}
                              color={C.accentRose}
                            />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              setEditingQIdx(idx);
                              setQDraft(JSON.parse(JSON.stringify(q)));
                            }}
                            style={[
                              styles.miniBtn,
                              { backgroundColor: C.badgeAmberBg },
                            ]}
                          >
                            <Ionicons
                              name="create-outline"
                              size={14}
                              color={C.badgeAmberText}
                            />
                          </TouchableOpacity>
                        </View>
                        <Text
                          style={{
                            color: C.text,
                            fontSize: sf(13, fontScale),
                            fontWeight: '800',
                            flex: 1,
                            textAlign: 'right',
                          }}
                        >
                          {idx + 1}. {q.question}
                        </Text>
                      </View>
                      {(q.options || []).map((opt, oi) => (
                        <Text
                          key={oi}
                          style={{
                            color:
                              oi === q.correctIndex
                                ? C.accentEmerald
                                : C.textMuted,
                            fontSize: sf(12, fontScale),
                            fontWeight: oi === q.correctIndex ? '900' : '600',
                            textAlign: 'right',
                          }}
                        >
                          {oi === q.correctIndex ? '✅ ' : '• '}
                          {opt}
                        </Text>
                      ))}
                    </View>
                  ))}
                </View>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* نافذة تعديل/إضافة سؤال */}
      <Modal
        visible={qDraft !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setQDraft(null);
          setEditingQIdx(null);
        }}
      >
        <View style={[styles.modalOverlay, { backgroundColor: C.bgOverlay }]}>
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'center',
              width: '100%',
            }}
            style={{ width: '100%' }}
          >
            {qDraft && (
              <View
                style={[
                  styles.modalCard,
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
                  {editingQIdx === -1 ? '➕ سؤال جديد' : '✏️ تعديل السؤال'}
                </Text>
                <TextInput
                  value={qDraft.question}
                  onChangeText={(v) => setQDraft({ ...qDraft, question: v })}
                  placeholder="نص السؤال..."
                  placeholderTextColor={C.textMuted}
                  textAlign="right"
                  multiline
                  style={[
                    styles.inputBox,
                    {
                      backgroundColor: C.bgInput,
                      borderColor: C.borderStrong,
                      color: C.text,
                      fontSize: sf(13, fontScale),
                    },
                  ]}
                />
                {(qDraft.options || []).map((opt, oi) => (
                  <View key={oi} style={styles.optEditRow}>
                    <TouchableOpacity
                      onPress={() => setQDraft({ ...qDraft, correctIndex: oi })}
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
                        size={16}
                        color={
                          qDraft.correctIndex === oi ? '#ffffff' : C.textMuted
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
                      placeholder={`الخيار ${oi + 1}`}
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
                          fontSize: sf(13, fontScale),
                        },
                      ]}
                    />
                  </View>
                ))}
                <TextInput
                  value={qDraft.explanation || ''}
                  onChangeText={(v) => setQDraft({ ...qDraft, explanation: v })}
                  placeholder="التوضيح العلمي للإجابة..."
                  placeholderTextColor={C.textMuted}
                  textAlign="right"
                  style={[
                    styles.inputBox,
                    {
                      backgroundColor: C.bgInput,
                      borderColor: C.borderStrong,
                      color: C.text,
                      fontSize: sf(13, fontScale),
                    },
                  ]}
                />
                <View style={styles.rowBtns}>
                  <TouchableOpacity
                    onPress={() => {
                      setQDraft(null);
                      setEditingQIdx(null);
                    }}
                    style={[
                      styles.mediaActionBtn,
                      { backgroundColor: C.bgCardAlt },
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
                    onPress={handleSaveQuestionDraft}
                    style={[
                      styles.mediaActionBtn,
                      { backgroundColor: C.accentEmerald },
                    ]}
                  >
                    <Text
                      style={{
                        color: '#ffffff',
                        fontSize: sf(13, fontScale),
                        fontWeight: '900',
                      }}
                    >
                      حفظ السؤال
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* نافذة تعديل تفاصيل الدرس وصوره المتعددة */}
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
                <Ionicons name="close" size={22} color={C.textMuted} />
              </TouchableOpacity>
              <Text
                style={{
                  color: C.text,
                  fontSize: sf(15, fontScale),
                  fontWeight: '900',
                }}
              >
                ✏️ تعديل الدرس
              </Text>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 10 }}
            >
              <Text
                style={[
                  styles.fieldLabel,
                  { color: C.textSecondary, fontSize: sf(12, fontScale) },
                ]}
              >
                عنوان الدرس
              </Text>
              <TextInput
                value={editTitle}
                onChangeText={setEditTitle}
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

              <Text
                style={[
                  styles.fieldLabel,
                  { color: C.textSecondary, fontSize: sf(12, fontScale) },
                ]}
              >
                صور الدرس ({editImages.length})
              </Text>
              <View style={styles.rowBtns}>
                <TouchableOpacity
                  onPress={() => pickMultipleImages('edit')}
                  style={[
                    styles.mediaActionBtn,
                    { backgroundColor: C.accentIndigo },
                  ]}
                >
                  <Ionicons name="images" size={16} color="#ffffff" />
                  <Text
                    style={{
                      color: '#ffffff',
                      fontSize: sf(12, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    + إضافة صور
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => captureImageFromCamera('edit')}
                  style={[
                    styles.mediaActionBtn,
                    { backgroundColor: C.accentSky },
                  ]}
                >
                  <Ionicons name="camera" size={16} color="#ffffff" />
                  <Text
                    style={{
                      color: '#ffffff',
                      fontSize: sf(12, fontScale),
                      fontWeight: '800',
                    }}
                  >
                    كاميرا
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
                        <Ionicons name="close" size={13} color="#ffffff" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}

              <Text
                style={[
                  styles.fieldLabel,
                  { color: C.textSecondary, fontSize: sf(12, fontScale) },
                ]}
              >
                محتوى الدرس النصي
              </Text>
              <TextInput
                value={editRawText}
                onChangeText={setEditRawText}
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

              <Text
                style={[
                  styles.fieldLabel,
                  { color: C.textSecondary, fontSize: sf(12, fontScale) },
                ]}
              >
                الملخص الذكي
              </Text>
              <TextInput
                value={editSummary}
                onChangeText={setEditSummary}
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
              <Ionicons name="save-outline" size={17} color="#ffffff" />
              <Text
                style={{
                  color: '#ffffff',
                  fontSize: sf(13.5, fontScale),
                  fontWeight: '900',
                }}
              >
                حفظ التعديلات
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* نافذة إعدادات ملف الأستاذ */}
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
                <Ionicons name="close" size={22} color={C.textMuted} />
              </TouchableOpacity>
              <Text
                style={{
                  color: C.text,
                  fontSize: sf(15, fontScale),
                  fontWeight: '900',
                }}
              >
                ⚙️ إعدادات حساب الأستاذ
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
                  <Text style={{ fontSize: 20 }}>{ic}</Text>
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
                      borderColor: '#ffffff',
                    },
                  ]}
                />
              ))}
            </View>

            <TextInput
              value={profName}
              onChangeText={setProfName}
              placeholder="اسم الأستاذ"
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
              placeholder="الرمز السري"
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
                  color: '#ffffff',
                  fontSize: sf(13.5, fontScale),
                  fontWeight: '900',
                }}
              >
                حفظ التغييرات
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
            <Ionicons name="close" size={24} color="#ffffff" />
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
    paddingHorizontal: 14,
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
    width: 40,
    height: 40,
    borderRadius: 14,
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
  scrollContent: { padding: 16, paddingBottom: 34 },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 11,
    ...APPLE_CARD_SHADOW,
  },
  sectionTitle: { fontWeight: '800', textAlign: 'right' },
  fieldLabel: { fontWeight: '700', textAlign: 'right', marginTop: 2 },
  inputBox: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontWeight: '600',
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 13,
    minHeight: 88,
    fontWeight: '600',
  },
  typeRow: {
    flexDirection: 'row-reverse',
    gap: 6,
  },
  typeBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  mediaBox: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 12,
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
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
  },
  thumbWrap: {
    position: 'relative',
  },
  thumbImg: {
    width: 82,
    height: 82,
    borderRadius: 12,
  },
  thumbDelBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(239,68,68,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbIndex: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: 'rgba(15,23,42,0.8)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  thumbIndexText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  attachedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  playChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  qCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  qChipsRow: { flexDirection: 'row', gap: 6 },
  qCountChip: {
    minWidth: 38,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  publishBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    marginTop: 4,
  },
  lessonMetaRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9,
  },
  lessonActionBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 12,
  },
  primaryBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
  },
  previewImg: {
    width: 150,
    height: 150,
    borderRadius: 14,
  },
  qHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qItem: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 11,
    gap: 5,
  },
  qItemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 4,
  },
  miniBtn: {
    width: 28,
    height: 28,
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
    maxWidth: 400,
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  optEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  correctToggle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiPickBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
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
    width: 30,
    height: 30,
    borderRadius: 15,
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
