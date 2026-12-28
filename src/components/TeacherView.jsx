import React, { useState, useRef, useEffect } from 'react';
import {
  Image as ImageIcon,
  FileUp,
  Sparkles,
  LogOut,
  CheckCircle2,
  Trash2,
  Eye,
  Loader2,
  Sun,
  Moon,
  Camera,
  X,
  Mic,
  Square,
  Pencil,
  Plus,
  ChevronUp,
  Search,
  Music,
} from 'lucide-react';
import { analyzeLessonWithAI } from '../services/aiService';
import {
  addSmartLesson,
  deleteLesson,
  updateLessonQuestions,
  updateLessonDetails,
  updateTeacherProfile,
} from '../services/dbService';

const TEACHER_AVATARS = [
  '👨‍🏫',
  '👩‍🏫',
  '🔬',
  '📐',
  '🌍',
  '🕌',
  '📖',
  '🗺️',
  '🎓',
  '💡',
];

export default function TeacherView({
  session,
  dbState,
  theme,
  onToggleTheme,
  onLogout,
}) {
  // واجهة واحدة موحّدة: بطاقة درس جديد قابلة للطي + قائمة الدروس أسفلها
  const [composerOpen, setComposerOpen] = useState(true);
  const [lessonSearch, setLessonSearch] = useState('');

  const [lessonTitle, setLessonTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [imageFilesList, setImageFilesList] = useState([]);
  const [pdfDataUrl, setPdfDataUrl] = useState(null);
  const [pdfFileName, setPdfFileName] = useState('');
  const [questionCount, setQuestionCount] = useState(5);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [expandedLessonId, setExpandedLessonId] = useState(null);
  const [lessonToDelete, setLessonToDelete] = useState(null);
  const [lessonToEdit, setLessonToEdit] = useState(null);
  const [editLesTitle, setEditLesTitle] = useState('');
  const [editLesFileName, setEditLesFileName] = useState('');
  const [editLesImagesList, setEditLesImagesList] = useState([]);
  const [editLesPdfPreview, setEditLesPdfPreview] = useState(null);
  const [editLesRawText, setEditLesRawText] = useState('');
  const [editLesAiSummary, setEditLesAiSummary] = useState('');
  const [editLesError, setEditLesError] = useState('');
  const [successBanner, setSuccessBanner] = useState('');

  // تعديل وإضافة أسئلة
  const [editingQuestionKey, setEditingQuestionKey] = useState(null);
  const [draftQuestionText, setDraftQuestionText] = useState('');
  const [draftOptions, setDraftOptions] = useState(['', '', '', '']);
  const [draftCorrectIndex, setDraftCorrectIndex] = useState(0);

  // التسجيل الصوتي
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordError, setRecordError] = useState('');
  const [teacherAudioDataUrl, setTeacherAudioDataUrl] = useState(null);
  const [teacherAudioMimeType, setTeacherAudioMimeType] = useState('');
  const [teacherAudioName, setTeacherAudioName] = useState('');
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordTimerRef = useRef(null);

  useEffect(() => {
    try {
      if (window.ReactNativeWebView?.postMessage) {
        window.ReactNativeWebView.postMessage(
          JSON.stringify({ type: 'REQUEST_MIC' })
        );
      }
    } catch {
      // ignore
    }
  }, []);

  // إعدادات الأستاذ
  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [editTeacherName, setEditTeacherName] = useState('');
  const [editTeacherPassword, setEditTeacherPassword] = useState('');
  const [editTeacherIcon, setEditTeacherIcon] = useState('👨‍🏫');
  const [editTeacherColor, setEditTeacherColor] = useState('emerald');
  const [teacherProfileMsg, setTeacherProfileMsg] = useState('');
  const [teacherProfileError, setTeacherProfileError] = useState('');

  const colorThemes = {
    indigo: { bg: 'from-indigo-500 to-purple-600', swatch: 'bg-indigo-500' },
    emerald: { bg: 'from-emerald-500 to-teal-600', swatch: 'bg-emerald-500' },
    sky: { bg: 'from-sky-500 to-blue-600', swatch: 'bg-sky-500' },
    amber: { bg: 'from-amber-500 to-orange-600', swatch: 'bg-amber-500' },
    rose: { bg: 'from-rose-500 to-pink-600', swatch: 'bg-rose-500' },
    pink: { bg: 'from-pink-400 to-fuchsia-500', swatch: 'bg-pink-400' },
    lightBrown: {
      bg: 'from-[#C89F72] to-[#A67B51]',
      swatch: 'bg-[#C89F72]',
    },
  };

  const currentSubject = (dbState.subjects || []).find(
    (s) => s.id === session.subjectId
  );
  const activeTeacherIcon =
    currentSubject?.icon || session.subjectIcon || '👨‍🏫';
  const activeTeacherName =
    currentSubject?.teacherName || session.teacherName || 'أستاذ المادة';
  const activeTeacherColor =
    currentSubject?.profileColor || currentSubject?.color || 'emerald';
  const activeColorTheme =
    colorThemes[activeTeacherColor] || colorThemes.emerald;

  const subjectLessons = (dbState.lessons || []).filter(
    (l) => l.subjectId === session.subjectId
  );
  const visibleLessons = lessonSearch.trim()
    ? subjectLessons.filter((l) =>
        (l.title || '').toLowerCase().includes(lessonSearch.trim().toLowerCase())
      )
    : subjectLessons;

  const openTeacherSettings = () => {
    setEditTeacherName(activeTeacherName);
    setEditTeacherPassword(currentSubject?.teacherPassword || '123');
    setEditTeacherIcon(activeTeacherIcon);
    setEditTeacherColor(activeTeacherColor);
    setTeacherProfileMsg('');
    setTeacherProfileError('');
    setIsTeacherModalOpen(true);
  };

  const handleTeacherPhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setEditTeacherIcon(ev.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveTeacherProfile = (e) => {
    e.preventDefault();
    setTeacherProfileMsg('');
    setTeacherProfileError('');
    const res = updateTeacherProfile(session.subjectId, {
      teacherName: editTeacherName,
      teacherPassword: editTeacherPassword,
      icon: editTeacherIcon,
      profileColor: editTeacherColor,
    });
    if (res.error) {
      setTeacherProfileError(res.error);
      return;
    }
    setTeacherProfileMsg('تم الحفظ ✓');
    setTimeout(() => setIsTeacherModalOpen(false), 600);
  };

  const compressImageDataUrl = (file) =>
    new Promise((resolve) => {
      const mime = file.type || 'image/jpeg';
      const reader = new FileReader();
      reader.onload = () => {
        const resultStr = reader.result;
        if (typeof resultStr !== 'string') {
          resolve(null);
          return;
        }
        if (mime.startsWith('image/') && resultStr.length > 160000) {
          const img = new window.Image();
          img.onload = () => {
            const maxDim = 1150;
            let { width, height } = img;
            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            canvas.getContext('2d').drawImage(img, 0, 0, width, height);
            resolve({
              name: file.name,
              dataUrl: canvas.toDataURL('image/jpeg', 0.75),
              mimeType: 'image/jpeg',
            });
          };
          img.onerror = () =>
            resolve({ name: file.name, dataUrl: resultStr, mimeType: mime });
          img.src = resultStr;
        } else {
          resolve({ name: file.name, dataUrl: resultStr, mimeType: mime });
        }
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });

  const handleImagesPick = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const processed = (
      await Promise.all(files.map((f) => compressImageDataUrl(f)))
    ).filter(Boolean);
    if (processed.length > 0) {
      setImageFilesList((prev) => [...prev, ...processed]);
    }
    e.target.value = '';
  };

  const handlePdfPick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPdfDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAudioFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTeacherAudioName(file.name);
    setTeacherAudioMimeType(file.type || 'audio/webm');
    const reader = new FileReader();
    reader.onload = () => setTeacherAudioDataUrl(reader.result);
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const startVoiceRecording = async () => {
    setRecordError('');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setRecordError('المتصفح لا يدعم التسجيل، اختر ملفاً صوتياً.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported(
        'audio/webm;codecs=opus'
      )
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, {
            mimeType: preferredMime,
            audioBitsPerSecond: 32000,
          })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const cleanMime = (recorder.mimeType || 'audio/webm').split(';')[0];
        const blob = new Blob(audioChunksRef.current, { type: cleanMime });
        const reader = new FileReader();
        reader.onloadend = () => {
          setTeacherAudioDataUrl(reader.result);
          setTeacherAudioMimeType(cleanMime);
          setTeacherAudioName('تسجيل صوتي');
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      recordTimerRef.current = setInterval(
        () => setRecordSeconds((s) => s + 1),
        1000
      );
    } catch {
      setRecordError('تعذر الوصول للمايكروفون.');
    }
  };

  const stopVoiceRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const openEditLessonModal = (les) => {
    if (!les) return;
    setLessonToEdit(les);
    setEditLesTitle(les.title || '');
    const existingImgs =
      Array.isArray(les.imagePreviews) && les.imagePreviews.length > 0
        ? les.imagePreviews
        : les.imagePreview
        ? [les.imagePreview]
        : [];
    setEditLesImagesList(existingImgs);
    setEditLesPdfPreview(les.pdfPreview || null);
    setEditLesFileName(les.fileName || '');
    setEditLesRawText(les.rawText || '');
    setEditLesAiSummary(les.aiSummary || '');
    setEditLesError('');
  };

  const handleEditImagesPick = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const processed = (
      await Promise.all(files.map((f) => compressImageDataUrl(f)))
    ).filter(Boolean);
    if (processed.length > 0) {
      setEditLesImagesList((prev) => [
        ...prev,
        ...processed.map((p) => p.dataUrl),
      ]);
    }
    e.target.value = '';
  };

  const handleEditPdfPick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditLesFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string')
        setEditLesPdfPreview(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveEditedLesson = (e) => {
    e.preventDefault();
    if (!lessonToEdit) return;
    setEditLesError('');
    const cleanTitle = editLesTitle.trim();
    if (!cleanTitle) {
      setEditLesError('أدخل عنوان الدرس.');
      return;
    }
    const resolvedType = editLesPdfPreview
      ? 'pdf'
      : editLesImagesList.length > 0
      ? 'image'
      : 'text';
    const res = updateLessonDetails(lessonToEdit.id, {
      title: cleanTitle,
      fileType: resolvedType,
      fileName: editLesFileName,
      rawText: editLesRawText,
      imagePreview: editLesImagesList[0] || null,
      imagePreviews: editLesImagesList,
      pdfPreview: editLesPdfPreview,
      aiSummary:
        editLesAiSummary.trim() ||
        editLesRawText.trim() ||
        lessonToEdit.aiSummary,
    });
    if (res.error) {
      setEditLesError(res.error);
      return;
    }
    setLessonToEdit(null);
    setSuccessBanner('تم تحديث الدرس ✓');
    setTimeout(() => setSuccessBanner(''), 2500);
  };

  const openOrDownloadTeacherMedia = (
    dataUrl,
    type,
    title,
    fileName,
    mode = 'open'
  ) => {
    try {
      if (!dataUrl || typeof dataUrl !== 'string') return;
      let targetUrl = dataUrl;
      if (dataUrl.startsWith('data:')) {
        const [meta = '', base64 = ''] = dataUrl.split(',');
        const mimeMatch = meta.match(/data:([^;]+)/);
        const mimeType =
          mimeMatch?.[1] ||
          (type === 'pdf' ? 'application/pdf' : 'image/jpeg');
        const binaryStr = window.atob(base64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }
        targetUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
      }
      if (mode === 'download') {
        const ext = type === 'pdf' ? 'pdf' : 'jpg';
        const link = document.createElement('a');
        link.href = targetUrl;
        link.download =
          fileName && fileName.includes('.')
            ? fileName
            : `${title || 'درس'}.${ext}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
      }
    } catch {
      // ignore
    }
  };

  const handlePublishLesson = async (e) => {
    e.preventDefault();
    if (!lessonTitle.trim()) return;
    const activeImageUrls = imageFilesList
      .map((item) => item.dataUrl)
      .filter(Boolean);
    if (
      !rawText.trim() &&
      activeImageUrls.length === 0 &&
      !pdfDataUrl &&
      !teacherAudioDataUrl
    ) {
      return;
    }

    const resolvedType = pdfDataUrl
      ? 'pdf'
      : activeImageUrls.length > 0
      ? 'image'
      : 'text';

    setIsAnalyzing(true);
    setSuccessBanner('');
    try {
      const aiData = await analyzeLessonWithAI({
        title: lessonTitle.trim(),
        subjectName: session.subjectName,
        stageName: session.stageName,
        rawText: rawText.trim(),
        fileDataUrl: resolvedType === 'pdf' ? pdfDataUrl : activeImageUrls[0] || null,
        fileMimeType: resolvedType === 'pdf' ? 'application/pdf' : 'image/jpeg',
        imageDataUrls: activeImageUrls,
        teacherAudioDataUrl,
        teacherAudioMimeType,
        questionCount,
      });

      const created = addSmartLesson({
        schoolId: session.schoolId,
        stageId: session.stageId,
        subjectId: session.subjectId,
        subjectName: session.subjectName,
        title: lessonTitle.trim(),
        fileType: resolvedType,
        fileName:
          pdfFileName ||
          (activeImageUrls.length > 0 ? `${activeImageUrls.length} صور` : ''),
        rawText: rawText.trim(),
        imagePreview: activeImageUrls[0] || null,
        imagePreviews: activeImageUrls,
        pdfPreview: pdfDataUrl || null,
        audioPreview: teacherAudioDataUrl || null,
        audioName: teacherAudioName || 'تسجيل صوتي',
        aiData,
      });

      setLessonTitle('');
      setRawText('');
      setImageFilesList([]);
      setPdfDataUrl(null);
      setPdfFileName('');
      setTeacherAudioDataUrl(null);
      setTeacherAudioMimeType('');
      setTeacherAudioName('');
      setExpandedLessonId(created.id);
      setSuccessBanner('تم نشر الدرس ✓');
      setTimeout(() => setSuccessBanner(''), 3000);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-slate-950 text-white relative">
      {/* تأكيد حذف الدرس */}
      {lessonToDelete && (
        <div
          onClick={() => setLessonToDelete(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700 rounded-3xl max-w-xs w-full p-5 text-center space-y-4 shadow-2xl"
          >
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-black text-white">حذف الدرس؟</h3>
              <p className="text-xs text-slate-400 font-bold">
                {lessonToDelete.title}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  deleteLesson(lessonToDelete.id);
                  setLessonToDelete(null);
                }}
                className="btn-3d-rose text-white py-2.5 rounded-xl text-xs font-black cursor-pointer"
              >
                حذف
              </button>
              <button
                type="button"
                onClick={() => setLessonToDelete(null)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* تعديل الدرس */}
      {lessonToEdit && (
        <div
          onClick={() => setLessonToEdit(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700 rounded-3xl max-w-md w-full max-h-[88vh] overflow-y-auto custom-scroll p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-black text-white">تعديل الدرس</h2>
              <button
                type="button"
                onClick={() => setLessonToEdit(null)}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editLesError && (
              <div className="bg-rose-500/15 text-rose-300 text-xs font-bold p-2.5 rounded-xl">
                {editLesError}
              </div>
            )}

            <form onSubmit={handleSaveEditedLesson} className="space-y-3">
              <input
                type="text"
                required
                value={editLesTitle}
                onChange={(e) => setEditLesTitle(e.target.value)}
                placeholder="العنوان"
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />

              <div className="flex items-center gap-2">
                <label className="flex-1 py-2 px-3 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>+ صور</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleEditImagesPick}
                    className="hidden"
                  />
                </label>
                <label className="flex-1 py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition">
                  <FileUp className="w-3.5 h-3.5" />
                  <span>{editLesPdfPreview ? 'تغيير PDF' : '+ PDF'}</span>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={handleEditPdfPick}
                    className="hidden"
                  />
                </label>
              </div>

              {editLesImagesList.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {editLesImagesList.map((imgUrl, idx) => (
                    <div key={idx} className="relative shrink-0">
                      <img
                        src={imgUrl}
                        alt={`صورة ${idx + 1}`}
                        className="w-16 h-16 rounded-xl object-cover border border-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditLesImagesList((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {editLesPdfPreview && (
                <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                  <span className="truncate text-amber-300 font-bold">
                    📄 {editLesFileName || 'ملف.pdf'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditLesPdfPreview(null);
                      setEditLesFileName('');
                    }}
                    className="text-rose-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <textarea
                rows={3}
                value={editLesAiSummary}
                onChange={(e) => setEditLesAiSummary(e.target.value)}
                placeholder="الملخص..."
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl p-3 text-xs text-white outline-none resize-none"
              />

              <textarea
                rows={3}
                value={editLesRawText}
                onChange={(e) => setEditLesRawText(e.target.value)}
                placeholder="النص..."
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl p-3 text-xs text-white outline-none resize-none"
              />

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="submit"
                  className="btn-3d-emerald py-2.5 rounded-xl text-xs font-black text-white cursor-pointer"
                >
                  حفظ
                </button>
                <button
                  type="button"
                  onClick={() => setLessonToEdit(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* إعدادات المعلم */}
      {isTeacherModalOpen && (
        <div
          onClick={() => setIsTeacherModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700 rounded-3xl max-w-sm w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-black text-white">الإعدادات</h2>
              <button
                type="button"
                onClick={() => setIsTeacherModalOpen(false)}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {teacherProfileMsg && (
              <p className="text-xs font-bold text-emerald-400 text-center">
                {teacherProfileMsg}
              </p>
            )}
            {teacherProfileError && (
              <p className="text-xs font-bold text-rose-400 text-center">
                {teacherProfileError}
              </p>
            )}

            <form onSubmit={handleSaveTeacherProfile} className="space-y-3">
              <div className="flex flex-col items-center gap-2">
                <div
                  className={`w-16 h-16 rounded-2xl bg-gradient-to-tr ${
                    colorThemes[editTeacherColor]?.bg || colorThemes.emerald.bg
                  } flex items-center justify-center text-2xl overflow-hidden shadow`}
                >
                  {editTeacherIcon?.startsWith('data:image') ? (
                    <img
                      src={editTeacherIcon}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{editTeacherIcon || '👨‍🏫'}</span>
                  )}
                </div>

                <label className="bg-slate-800 hover:bg-slate-700 text-indigo-300 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition">
                  <Camera className="w-3.5 h-3.5" />
                  <span>صورة</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleTeacherPhotoChange}
                    className="hidden"
                  />
                </label>

                <div className="flex flex-wrap justify-center gap-1.5">
                  {TEACHER_AVATARS.map((emo) => (
                    <button
                      type="button"
                      key={emo}
                      onClick={() => setEditTeacherIcon(emo)}
                      className={`w-8 h-8 rounded-xl text-sm flex items-center justify-center cursor-pointer border transition ${
                        editTeacherIcon === emo
                          ? 'bg-indigo-600/25 border-indigo-400'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      {emo}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {Object.entries(colorThemes).map(([key, th]) => (
                    <button
                      type="button"
                      key={key}
                      onClick={() => setEditTeacherColor(key)}
                      className={`w-6 h-6 rounded-full ${th.swatch} cursor-pointer transition ${
                        editTeacherColor === key
                          ? 'ring-2 ring-white scale-110'
                          : 'opacity-70'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <input
                type="text"
                value={editTeacherName}
                onChange={(e) => setEditTeacherName(e.target.value)}
                placeholder="الاسم"
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />

              <input
                type="text"
                value={editTeacherPassword}
                onChange={(e) => setEditTeacherPassword(e.target.value)}
                placeholder="الرمز"
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />

              <button
                type="submit"
                className="w-full btn-3d-indigo py-2.5 rounded-xl text-xs font-black text-white cursor-pointer"
              >
                حفظ
              </button>
            </form>
          </div>
        </div>
      )}

      {/* هيدر كلاسيكي موحد */}
      <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 shrink-0 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={openTeacherSettings}
          className="flex items-center gap-2.5 text-right min-w-0 cursor-pointer"
          title="الإعدادات"
        >
          <div
            className={`w-9 h-9 rounded-xl bg-gradient-to-tr ${activeColorTheme.bg} text-white flex items-center justify-center text-lg overflow-hidden shrink-0 shadow-sm`}
          >
            {activeTeacherIcon?.startsWith('data:image') ? (
              <img
                src={activeTeacherIcon}
                alt={activeTeacherName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{activeTeacherIcon}</span>
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-black text-white truncate">
              {session.subjectName}
            </h1>
            <p className="text-[11px] text-slate-400 font-semibold truncate">
              {activeTeacherName} • {session.stageName}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl cursor-pointer transition"
              title="المظهر"
            >
              {theme === 'light' ? (
                <Moon className="w-4 h-4 text-indigo-600" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="p-2 bg-rose-950/70 hover:bg-rose-900 text-rose-300 rounded-xl cursor-pointer transition"
            title="خروج"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* واجهة واحدة موحدة: إنشاء درس ديناميكي + الدروس المنشورة معاً */}
      <div className="p-4 space-y-4 flex-1 min-h-0 overflow-y-auto custom-scroll">
        {/* 1. بطاقة درس جديد */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <button
            type="button"
            onClick={() => setComposerOpen((prev) => !prev)}
            className="w-full flex items-center justify-between cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <h2 className="text-xs font-black text-white">درس جديد</h2>
            </div>
            <span className="w-7 h-7 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-400">
              {composerOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <Plus className="w-4 h-4 text-emerald-400" />
              )}
            </span>
          </button>

          {successBanner && (
            <div className="bg-emerald-500/15 text-emerald-300 text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successBanner}</span>
            </div>
          )}

          {composerOpen && (
            <form onSubmit={handlePublishLesson} className="space-y-2.5">
              <input
                type="text"
                required
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder="عنوان الدرس..."
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />

              <textarea
                rows={3}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="الشرح أو الملاحظات..."
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl p-3 text-xs text-white outline-none resize-none leading-relaxed"
              />

              {/* شريط مرفقات سريع بسطر واحد */}
              <div className="flex items-center gap-1.5">
                <label
                  className={`flex-1 h-9 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    imageFilesList.length > 0
                      ? 'bg-indigo-500/20 border-indigo-500/60 text-indigo-300'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>
                    {imageFilesList.length > 0
                      ? `صور (${imageFilesList.length})`
                      : 'صور'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImagesPick}
                    className="hidden"
                  />
                </label>

                <label
                  className={`flex-1 h-9 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    pdfDataUrl
                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>PDF</span>
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handlePdfPick}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={isRecording ? stopVoiceRecording : startVoiceRecording}
                  className={`flex-1 h-9 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    isRecording
                      ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
                      : teacherAudioDataUrl
                      ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>
                        {Math.floor(recordSeconds / 60)}:
                        {String(recordSeconds % 60).padStart(2, '0')}
                      </span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" />
                      <span>صوت</span>
                    </>
                  )}
                </button>

                <label
                  className="w-9 h-9 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 flex items-center justify-center cursor-pointer transition shrink-0"
                  title="ملف صوتي"
                >
                  <Music className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              {recordError && (
                <p className="text-[11px] font-bold text-rose-400">
                  {recordError}
                </p>
              )}

              {/* معاينات ديناميكية فقط عند وجود مرفقات */}
              {imageFilesList.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {imageFilesList.map((imgItem, idx) => (
                    <div key={idx} className="relative shrink-0">
                      <img
                        src={imgItem.dataUrl}
                        alt={`صورة ${idx + 1}`}
                        className="w-16 h-16 rounded-xl object-cover border border-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setImageFilesList((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {pdfDataUrl && (
                <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs">
                  <span className="truncate text-amber-300 font-bold">
                    📄 {pdfFileName || 'ملف.pdf'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPdfDataUrl(null);
                      setPdfFileName('');
                    }}
                    className="text-rose-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {teacherAudioDataUrl && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-emerald-400 font-bold truncate">
                      🎙️ {teacherAudioName || 'صوت'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherAudioDataUrl(null);
                        setTeacherAudioName('');
                        setTeacherAudioMimeType('');
                      }}
                      className="text-rose-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <audio
                    controls
                    src={teacherAudioDataUrl}
                    className="w-full h-8"
                  />
                </div>
              )}

              {/* عدد الأسئلة + نشر */}
              <div className="flex items-center gap-2 pt-0.5">
                <div className="flex items-center gap-1 shrink-0">
                  {[5, 8, 10, 15].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setQuestionCount(n)}
                      className={`w-7 h-9 rounded-lg border text-[11px] font-black cursor-pointer transition ${
                        questionCount === n
                          ? 'bg-indigo-600 border-indigo-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                      title="عدد الأسئلة"
                    >
                      {n}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={isAnalyzing}
                  className="flex-1 btn-3d-emerald h-9 rounded-xl text-xs font-black text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>جاري النشر...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>نشر الدرس</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* 2. قائمة الدروس المنشورة في نفس الواجهة */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-xs font-black text-white">
              الدروس{' '}
              <span className="text-slate-400 font-bold">
                ({subjectLessons.length})
              </span>
            </h3>
          </div>

          {subjectLessons.length > 4 && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={lessonSearch}
                onChange={(e) => setLessonSearch(e.target.value)}
                placeholder="بحث في الدروس..."
                className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none"
              />
              {lessonSearch && (
                <button
                  type="button"
                  onClick={() => setLessonSearch('')}
                  className="text-slate-400 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {visibleLessons.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 text-center text-xs font-bold text-slate-400">
              لا توجد دروس بعد
            </div>
          ) : (
            visibleLessons.map((les) => {
              const isExpanded = expandedLessonId === les.id;
              const imgs =
                Array.isArray(les.imagePreviews) && les.imagePreviews.length > 0
                  ? les.imagePreviews
                  : les.imagePreview
                  ? [les.imagePreview]
                  : [];

              return (
                <div
                  key={les.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-xs font-black text-white truncate">
                        {les.title}
                      </h4>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="bg-indigo-500/15 text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded-md">
                          {les.aiQuestions?.length || 0} أسئلة
                        </span>
                        {imgs.length > 0 && (
                          <span className="bg-sky-500/15 text-sky-300 text-[10px] font-bold px-2 py-0.5 rounded-md">
                            {imgs.length} صور
                          </span>
                        )}
                        {les.pdfPreview && (
                          <span className="bg-amber-500/15 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-md">
                            PDF
                          </span>
                        )}
                        {les.audioPreview && (
                          <span className="bg-emerald-500/15 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-md">
                            صوت
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedLessonId(isExpanded ? null : les.id)
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ${
                          isExpanded
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{isExpanded ? 'إغلاق' : 'عرض'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditLessonModal(les)}
                        className="p-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-lg cursor-pointer transition"
                        title="تعديل"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLessonToDelete(les)}
                        className="p-1.5 bg-rose-950/60 hover:bg-rose-900 text-rose-400 rounded-lg cursor-pointer transition"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-3 text-xs">
                      {les.audioPreview && (
                        <audio
                          controls
                          src={les.audioPreview}
                          className="w-full h-8"
                        />
                      )}

                      {imgs.length > 0 && (
                        <div className="flex gap-2 overflow-x-auto pb-1">
                          {imgs.map((imgSrc, imgIdx) => (
                            <button
                              key={imgIdx}
                              type="button"
                              onClick={() =>
                                openOrDownloadTeacherMedia(
                                  imgSrc,
                                  'image',
                                  `${les.title}_${imgIdx + 1}`,
                                  les.fileName,
                                  'open'
                                )
                              }
                              className="shrink-0 cursor-pointer"
                            >
                              <img
                                src={imgSrc}
                                alt=""
                                className="h-24 w-24 object-cover rounded-lg border border-slate-800"
                              />
                            </button>
                          ))}
                        </div>
                      )}

                      {les.pdfPreview && (
                        <button
                          type="button"
                          onClick={() =>
                            openOrDownloadTeacherMedia(
                              les.pdfPreview,
                              'pdf',
                              les.title,
                              les.fileName,
                              'open'
                            )
                          }
                          className="w-full py-1.5 px-3 rounded-lg bg-amber-500/15 text-amber-300 font-bold cursor-pointer"
                        >
                          📄 فتح PDF
                        </button>
                      )}

                      {les.aiSummary && (
                        <p className="text-slate-300 whitespace-pre-line leading-relaxed">
                          {les.aiSummary}
                        </p>
                      )}

                      {/* بنك الأسئلة */}
                      <div className="space-y-2 pt-1 border-t border-slate-800">
                        <div className="flex items-center justify-between">
                          <span className="font-black text-indigo-300">
                            الأسئلة ({les.aiQuestions?.length || 0})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuestionKey(`${les.id}_new`);
                              setDraftQuestionText('');
                              setDraftOptions(['', '', '', '']);
                              setDraftCorrectIndex(0);
                            }}
                            className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer transition"
                          >
                            + سؤال
                          </button>
                        </div>

                        {(les.aiQuestions || []).map((q, qIdx) => {
                          const currentKey = `${les.id}_${qIdx}`;
                          if (editingQuestionKey === currentKey) {
                            return (
                              <div
                                key={qIdx}
                                className="bg-slate-900 border border-indigo-500/50 rounded-xl p-2.5 space-y-2"
                              >
                                <input
                                  type="text"
                                  value={draftQuestionText}
                                  onChange={(e) =>
                                    setDraftQuestionText(e.target.value)
                                  }
                                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                                />
                                {draftOptions.map((optVal, oIdx) => (
                                  <div
                                    key={oIdx}
                                    className="flex items-center gap-1.5"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => setDraftCorrectIndex(oIdx)}
                                      className={`w-5 h-5 rounded-full border text-[10px] cursor-pointer shrink-0 ${
                                        draftCorrectIndex === oIdx
                                          ? 'bg-emerald-500 border-emerald-400 text-slate-950 font-black'
                                          : 'bg-slate-950 border-slate-700 text-slate-500'
                                      }`}
                                    >
                                      ✓
                                    </button>
                                    <input
                                      type="text"
                                      value={optVal}
                                      onChange={(e) => {
                                        const next = [...draftOptions];
                                        next[oIdx] = e.target.value;
                                        setDraftOptions(next);
                                      }}
                                      placeholder={`الخيار ${oIdx + 1}`}
                                      className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-white outline-none"
                                    />
                                  </div>
                                ))}
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!draftQuestionText.trim()) return;
                                      const nextQuestions = [
                                        ...(les.aiQuestions || []),
                                      ];
                                      nextQuestions[qIdx] = {
                                        ...q,
                                        question: draftQuestionText.trim(),
                                        options: draftOptions.map(
                                          (o, idx) =>
                                            o.trim() || `خيار ${idx + 1}`
                                        ),
                                        correctIndex: draftCorrectIndex,
                                      };
                                      updateLessonQuestions(
                                        les.id,
                                        nextQuestions
                                      );
                                      setEditingQuestionKey(null);
                                    }}
                                    className="bg-emerald-600 text-white px-3 py-1 rounded-lg text-[11px] font-black cursor-pointer"
                                  >
                                    حفظ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingQuestionKey(null)}
                                    className="bg-slate-800 text-slate-300 px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={qIdx}
                              className="bg-slate-900 border border-slate-800 rounded-lg p-2.5 space-y-1"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="font-bold text-white">
                                  {qIdx + 1}. {q.question}
                                </p>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingQuestionKey(currentKey);
                                      setDraftQuestionText(q.question || '');
                                      const opts = Array.isArray(q.options)
                                        ? [...q.options]
                                        : [];
                                      while (opts.length < 4) opts.push('');
                                      setDraftOptions(opts.slice(0, 4));
                                      setDraftCorrectIndex(
                                        Number(q.correctIndex) || 0
                                      );
                                    }}
                                    className="p-1 bg-slate-800 text-indigo-300 rounded cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateLessonQuestions(
                                        les.id,
                                        (les.aiQuestions || []).filter(
                                          (_, idx) => idx !== qIdx
                                        )
                                      );
                                    }}
                                    className="p-1 bg-slate-800 text-rose-400 rounded cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                              <p className="text-[11px] text-emerald-400 font-bold">
                                ✓ {q.options?.[q.correctIndex]}
                              </p>
                            </div>
                          );
                        })}

                        {editingQuestionKey === `${les.id}_new` && (
                          <div className="bg-slate-900 border border-emerald-500/50 rounded-xl p-2.5 space-y-2">
                            <input
                              type="text"
                              value={draftQuestionText}
                              onChange={(e) =>
                                setDraftQuestionText(e.target.value)
                              }
                              placeholder="نص السؤال..."
                              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                            />
                            {draftOptions.map((optVal, oIdx) => (
                              <div
                                key={oIdx}
                                className="flex items-center gap-1.5"
                              >
                                <button
                                  type="button"
                                  onClick={() => setDraftCorrectIndex(oIdx)}
                                  className={`w-5 h-5 rounded-full border text-[10px] cursor-pointer shrink-0 ${
                                    draftCorrectIndex === oIdx
                                      ? 'bg-emerald-500 border-emerald-400 text-slate-950 font-black'
                                      : 'bg-slate-950 border-slate-700 text-slate-500'
                                  }`}
                                >
                                  ✓
                                </button>
                                <input
                                  type="text"
                                  value={optVal}
                                  onChange={(e) => {
                                    const next = [...draftOptions];
                                    next[oIdx] = e.target.value;
                                    setDraftOptions(next);
                                  }}
                                  placeholder={`الخيار ${oIdx + 1}`}
                                  className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-white outline-none"
                                />
                              </div>
                            ))}
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (!draftQuestionText.trim()) return;
                                  updateLessonQuestions(les.id, [
                                    ...(les.aiQuestions || []),
                                    {
                                      question: draftQuestionText.trim(),
                                      options: draftOptions.map(
                                        (o, idx) => o.trim() || `خيار ${idx + 1}`
                                      ),
                                      correctIndex: draftCorrectIndex,
                                      explanation: '',
                                      difficulty: 'متوسط',
                                    },
                                  ]);
                                  setEditingQuestionKey(null);
                                }}
                                className="bg-emerald-600 text-white px-3 py-1 rounded-lg text-[11px] font-black cursor-pointer"
                              >
                                إضافة
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingQuestionKey(null)}
                                className="bg-slate-800 text-slate-300 px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
