// ============================================================================
// قاعدة البيانات السحابية لتطبيق Expo الأصلي (Android & iOS + Firebase Firestore)
// متوافقة 100% مع الويب عبر نفس المستند السحابي: smart_student_app/global_state
// ============================================================================

import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';
import { DEFAULT_FONT_SCALE, clampFontScale } from '../theme';

const STORAGE_DB_KEY = 'smart_student_db_v1';
const STORAGE_FB_CONFIG = 'smart_student_firebase_config';
const STORAGE_SESSION_KEY = 'smart_student_active_session_v1';
const STORAGE_CREDS_KEY = 'smart_student_saved_auth_creds_v1';
const STORAGE_THEME_KEY = 'smart_student_theme_v1';
const STORAGE_FONT_SCALE_KEY = 'smart_student_font_scale_v2';

export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyA-uDV7LxsWI8f8lcLHXrR5TM9pOPXRS7w',
  authDomain: 'smart-student-ai-iq.firebaseapp.com',
  projectId: 'smart-student-ai-iq',
  storageBucket: 'smart-student-ai-iq.firebasestorage.app',
  messagingSenderId: '709243083057',
  appId: '1:709243083057:web:af9bfd5b138f4239187810',
};

const INITIAL_DATA = {
  adminCredentials: {
    username: 'Admin_MK2016',
    password: 'Mujtaba$10!Karrar',
  },
  geminiApiKey: '',
  deletedStudentIds: [],
  schools: [
    {
      id: 'sch_1',
      name: 'مدرسة المتفوقين الذكية',
      city: 'بغداد',
      createdAt: Date.now() - 86400000 * 5,
    },
    {
      id: 'sch_2',
      name: 'مدرسة الإبداع العلمي',
      city: 'النجف الأشرف',
      createdAt: Date.now() - 86400000 * 3,
    },
  ],
  stages: [
    { id: 'stg_1', schoolId: 'sch_1', name: 'الصف الخامس الابتدائي' },
    { id: 'stg_2', schoolId: 'sch_1', name: 'الصف السادس الابتدائي' },
    { id: 'stg_3', schoolId: 'sch_1', name: 'الصف الأول المتوسط' },
    { id: 'stg_4', schoolId: 'sch_2', name: 'الصف الخامس الابتدائي' },
  ],
  subjects: [
    {
      id: 'sub_1',
      schoolId: 'sch_1',
      stageId: 'stg_1',
      name: 'العلوم 🔬',
      icon: '🔬',
      color: 'emerald',
      profileColor: 'emerald',
      teacherName: 'أ. أحمد العلمي',
      teacherUsername: 'sci5',
      teacherPassword: '123',
    },
    {
      id: 'sub_2',
      schoolId: 'sch_1',
      stageId: 'stg_1',
      name: 'الرياضيات 📐',
      icon: '📐',
      color: 'indigo',
      profileColor: 'indigo',
      teacherName: 'أ. سارة علي',
      teacherUsername: 'math5',
      teacherPassword: '123',
    },
    {
      id: 'sub_3',
      schoolId: 'sch_1',
      stageId: 'stg_1',
      name: 'اللغة الإنجليزية 🌍',
      icon: '🌍',
      color: 'amber',
      profileColor: 'amber',
      teacherName: 'أ. عمر خالد',
      teacherUsername: 'eng5',
      teacherPassword: '123',
    },
    {
      id: 'sub_5',
      schoolId: 'sch_1',
      stageId: 'stg_1',
      name: 'الإسلامية 🕌',
      icon: '🕌',
      color: 'emerald',
      profileColor: 'emerald',
      teacherName: 'أ. محمد الصادق',
      teacherUsername: 'isl5',
      teacherPassword: '123',
    },
    {
      id: 'sub_6',
      schoolId: 'sch_1',
      stageId: 'stg_1',
      name: 'اللغة العربية 📖',
      icon: '📖',
      color: 'rose',
      profileColor: 'rose',
      teacherName: 'أ. زينب حسن',
      teacherUsername: 'arb5',
      teacherPassword: '123',
    },
    {
      id: 'sub_7',
      schoolId: 'sch_1',
      stageId: 'stg_1',
      name: 'الاجتماعيات 🗺️',
      icon: '🗺️',
      color: 'amber',
      profileColor: 'amber',
      teacherName: 'أ. حيدر كريم',
      teacherUsername: 'soc5',
      teacherPassword: '123',
    },
    {
      id: 'sub_4',
      schoolId: 'sch_1',
      stageId: 'stg_2',
      name: 'الفيزياء والعلوم ⚡',
      icon: '⚡',
      color: 'purple',
      profileColor: 'purple',
      teacherName: 'أ. حسين الفيزيائي',
      teacherUsername: 'phy6',
      teacherPassword: '123',
    },
  ],
  lessons: [
    {
      id: 'les_1',
      schoolId: 'sch_1',
      stageId: 'stg_1',
      subjectId: 'sub_1',
      subjectName: 'العلوم 🔬',
      title: 'البناء الضوئي في النباتات 🌿',
      fileType: 'text',
      fileName: 'ملخص_البناء_الضوئي.txt',
      rawText:
        'البناء الضوئي هو العملية الحيوية التي تصنع بها النباتات الخضراء غذاءها بنفسها باستخدام ضوء الشمس والماء وثنائي أوكسيد الكربون، وتتم داخل البلاستيدات الخضراء التي تحتوي على صبغة الكلوروفيل، وينتج عنها سكر الجلوكوز وغاز الأوكسجين اللازم لتنفس الكائنات الحية.',
      imagePreview: null,
      imagePreviews: [],
      aiSummary:
        'تُعد عملية البناء الضوئي بمثابة «المطبخ السحري» للنباتات الخضراء! حيث تمتص الأوراق ضوء الشمس بواسطة صبغة الكلوروفيل الخضراء، وتمتص الجذور الماء من التربة، وتأخذ الأوراق غاز ثنائي أوكسيد الكربون من الهواء، لتصنع غذاءها (سكر الجلوكوز) وتطلق لنا غاز الأوكسجين النقي لنتنفسه.',
      aiKeyPoints: [
        '☀️ الطاقة المستخدمة: ضوء الشمس المباشر.',
        '🍃 مكان العملية: البلاستيدات الخضراء (الكلوروفيل) داخل الأوراق.',
        '💧 المواد الداخلة: الماء + غاز ثنائي أوكسيد الكربون + ضوء الشمس.',
        '🌬️ النواتج: غذاء النبات (الجلوكوز) + غاز الأوكسجين المنعش.',
      ],
      aiGoldenTip:
        'تذكّر دائماً: النبات يأخذ غازاً ضاراً (ثنائي أوكسيد الكربون) ويعطينا غاز الحياة (الأوكسجين)!',
      aiQuestions: [
        {
          question: 'ما هو الغاز الذي تطلقه النباتات أثناء عملية البناء الضوئي ونتنفسه نحن؟',
          options: ['غاز الأوكسجين', 'ثنائي أوكسيد الكربون', 'غاز النيتروجين', 'غاز الهيليوم'],
          correctIndex: 0,
          explanation: 'النبات يطلق الأوكسجين النقي كأحد نواتج البناء الضوئي.',
          difficulty: 'سهل',
        },
        {
          question: 'ما اسم الصبغة الخضراء التي تمتص ضوء الشمس داخل أوراق النبات؟',
          options: ['الهيموغلوبين', 'الكلوروفيل (اليخضور)', 'الأنسولين', 'الميلانين'],
          correctIndex: 1,
          explanation: 'صبغة الكلوروفيل هي التي تمنح الأوراق لونها الأخضر وتمتص الطاقة الشمسية.',
          difficulty: 'متوسط',
        },
        {
          question: 'أيّ عضو في النبات يمتص الماء والأملاح من التربة لعملية البناء الضوئي؟',
          options: ['الزهور', 'البذور', 'الجذور', 'الثمار'],
          correctIndex: 2,
          explanation: 'تمتص الجذور الماء من التربة وتنقله عبر الساق إلى الأوراق.',
          difficulty: 'سهل',
        },
        {
          question: 'ما هو الغذاء الأساسي الذي يصنعه النبات لنفسه في عملية البناء الضوئي؟',
          options: ['الملح المعدني', 'الزيت النباتي', 'الحليب', 'سكر الجلوكوز'],
          correctIndex: 3,
          explanation: 'ينتج النبات سكر الجلوكوز ليستخدمه كمصدر للطاقة والنمو.',
          difficulty: 'متوسط',
        },
        {
          question: 'ماذا يحدث لعملية البناء الضوئي إذا وُضع النبات في غرفة مظلمة تماماً لعدة أيام؟',
          options: [
            'تزداد سرعتها للضعف',
            'تتوقف العملية ويذبل النبات تدريجياً',
            'ينتج النبات كمية أكبر من الأوكسجين',
            'تتحول الأوراق إلى لون أزرق',
          ],
          correctIndex: 1,
          explanation: 'ضوء الشمس شرط أساسي لحدوث البناء الضوئي وبدونه لا يصنع النبات غذاءه.',
          difficulty: 'تحدي الأبطال',
        },
      ],
      createdAt: Date.now() - 86400000 * 2,
    },
    {
      id: 'les_2',
      schoolId: 'sch_1',
      stageId: 'stg_1',
      subjectId: 'sub_2',
      subjectName: 'الرياضيات 📐',
      title: 'الأعداد العشرية وجمعها 🔢',
      fileType: 'text',
      fileName: 'الأعداد_العشرية.txt',
      rawText:
        'العدد العشري يتكون من جزء صحيح وفاصلة عشرية وجزء عشري. عند جمع أو طرح الأعداد العشرية يجب ترتيب الفواصل العشرية تحت بعضها تماماً، ويمكن إضافة أصفار على يمين الجزء العشري لمساواة المراتب قبل الجمع.',
      imagePreview: null,
      imagePreviews: [],
      aiSummary:
        'الأعداد العشرية سهلة جداً وممتعة! تخيل أن الفاصلة العشرية هي «العمود الفقري»؛ عند الجمع أو الطرح كل ما عليك فعله هو وضع الفواصل العشرية تحت بعضها بخط مستقيم، وإضافة أصفار لتوحيد المراتب ثم الجمع بشكل عادي جداً!',
      aiKeyPoints: [
        '📍 القاعدة الذهبية: رتب الفواصل العشرية تحت بعضها عمودياً.',
        '0️⃣ إضافة صفر على يمين العدد العشري لا تغير قيمته (مثل 2.5 = 2.50).',
        '➕ نبدأ الجمع دائماً من أقصى اليمين باتجاه اليسار.',
        '⬇️ عند الوصول للفاصلة العشرية نقوم بإنزالها في مكانها بالناتج.',
      ],
      aiGoldenTip:
        'في الامتحان، دائماً اجعل عدد الأرقام بعد الفاصلة متساوياً بإضافة أصفار حتى لا تخطئ أبداً!',
      aiQuestions: [
        {
          question: 'ما هو ناتج جمع العددين العشريين: 2.5 + 1.25 ؟',
          options: ['3.30', '3.75', '3.50', '4.00'],
          correctIndex: 1,
          explanation: 'نكتب 2.5 بصورة 2.50 ثم نجمع: 2.50 + 1.25 = 3.75.',
          difficulty: 'سهل',
        },
        {
          question: 'أيُّ عدد من الأعداد التالية يساوي بالضبط العدد 4.7 ؟',
          options: ['4.07', '4.77', '4.70', '47.0'],
          correctIndex: 2,
          explanation: 'إضافة صفر على يمين الجزء العشري لا تغير قيمة العدد (4.7 = 4.70).',
          difficulty: 'سهل',
        },
        {
          question: 'ما هي الخطوة الأولى والأهم قبل جمع أو طرح الأعداد العشرية؟',
          options: [
            'حذف الفاصلة العشرية نهائياً',
            'ترتيب الفواصل العشرية تحت بعضها تماماً',
            'ضرب العددين في 100',
            'جمع الأرقام من اليسار إلى اليمين',
          ],
          correctIndex: 1,
          explanation: 'ترتيب الفواصل عمودياً يضمن جمع كل مرتبة مع المرتبة المماثلة لها.',
          difficulty: 'متوسط',
        },
        {
          question: 'اشترى مجتبى قلماً بسعر 1.50 ألف دينار ودفتراً بسعر 2.25 ألف دينار، كم دفع بالمجموع؟',
          options: ['3.25 ألف', '3.50 ألف', '4.25 ألف', '3.75 ألف'],
          correctIndex: 3,
          explanation: '1.50 + 2.25 = 3.75 ألف دينار.',
          difficulty: 'متوسط',
        },
        {
          question: 'ما ناتج الطرح: 5.0 - 1.75 ؟',
          options: ['3.25', '4.25', '3.75', '3.15'],
          correctIndex: 0,
          explanation: 'نكتب 5.00 - 1.75 فيكون الناتج الدقيق 3.25.',
          difficulty: 'تحدي الأبطال',
        },
      ],
      createdAt: Date.now() - 86400000,
    },
  ],
  students: [
    {
      id: 'std_1',
      name: 'مجتبى كرار حساني',
      code: '1234',
      avatar: '👨‍🎓',
      profileColor: 'indigo',
      unlockedAvatars: [],
      voiceGender: 'male',
      voiceQuality: 'pro',
      fontScale: DEFAULT_FONT_SCALE,
      schoolId: 'sch_1',
      stageId: 'stg_1',
      status: 'approved',
      points: 320,
      wins: 4,
      quizzesCompleted: 6,
      level: 5,
      performanceHistory: [42, 54, 48, 66, 74, 88],
      createdAt: Date.now() - 86400000 * 4,
    },
    {
      id: 'std_2',
      name: 'فاطمة الزهراء',
      code: '1111',
      avatar: '👩‍🎓',
      profileColor: 'rose',
      unlockedAvatars: [],
      voiceGender: 'female',
      fontScale: DEFAULT_FONT_SCALE,
      schoolId: 'sch_1',
      stageId: 'stg_1',
      status: 'approved',
      points: 280,
      wins: 3,
      quizzesCompleted: 5,
      level: 4,
      performanceHistory: [58, 52, 65, 58, 61, 68],
      createdAt: Date.now() - 86400000 * 3,
    },
    {
      id: 'std_3',
      name: 'حسين كرار',
      code: '2222',
      avatar: '🧑‍💻',
      profileColor: 'sky',
      unlockedAvatars: [],
      voiceGender: 'male',
      voiceQuality: 'pro',
      fontScale: DEFAULT_FONT_SCALE,
      schoolId: 'sch_1',
      stageId: 'stg_1',
      status: 'approved',
      points: 210,
      wins: 2,
      quizzesCompleted: 4,
      level: 3,
      performanceHistory: [60, 56, 48, 52, 42, 34],
      createdAt: Date.now() - 86400000 * 2,
    },
    {
      id: 'std_4',
      name: 'علي حيدر',
      code: '3333',
      avatar: '🦸‍♂️',
      profileColor: 'amber',
      unlockedAvatars: [],
      voiceGender: 'male',
      voiceQuality: 'pro',
      fontScale: DEFAULT_FONT_SCALE,
      schoolId: 'sch_1',
      stageId: 'stg_1',
      status: 'pending',
      points: 0,
      wins: 0,
      quizzesCompleted: 0,
      level: 1,
      performanceHistory: [45, 48, 46, 50, 48, 52],
      createdAt: Date.now() - 3600000 * 5,
    },
  ],
  rooms: [],
};

// ============================================================================
// ذاكرة النظام المحلية + مزامنة Firebase السحابية بالوقت الفعلي
// ============================================================================

let memoryState = JSON.parse(JSON.stringify(INITIAL_DATA));
let firestoreDb = null;
let unsubscribeFirestore = null;
let isCloudSyncActive = false;
let cloudSyncError = null;
let isInitialized = false;
const subscribers = new Set();
const localCanceledRoomIds = new Set();
const localRecentRoomsMap = new Map();

export function normalizeStudentName(str = '') {
  return String(str)
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

export function normalizeStudentCode(str = '') {
  return String(str ?? '')
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function hydrateState(raw) {
  const parsed = raw ? JSON.parse(JSON.stringify(raw)) : JSON.parse(JSON.stringify(INITIAL_DATA));

  // تثبيت بيانات الإدارة المعتمدة
  parsed.adminCredentials = INITIAL_DATA.adminCredentials;

  if (!Array.isArray(parsed.schools)) parsed.schools = INITIAL_DATA.schools;
  if (!Array.isArray(parsed.stages)) parsed.stages = INITIAL_DATA.stages;
  if (!Array.isArray(parsed.subjects)) parsed.subjects = INITIAL_DATA.subjects;
  if (!Array.isArray(parsed.lessons)) parsed.lessons = INITIAL_DATA.lessons;
  if (!Array.isArray(parsed.students)) parsed.students = INITIAL_DATA.students;
  if (!Array.isArray(parsed.rooms)) parsed.rooms = [];
  if (!Array.isArray(parsed.deletedStudentIds)) parsed.deletedStudentIds = [];

  const deletedStdIds = parsed.deletedStudentIds;

  // تطبيع الطلاب + عدم إعادة الطلاب المحذوفين
  parsed.students = parsed.students
    .filter((s) => !deletedStdIds.includes(s.id))
    .map((s) => {
      const initStd = INITIAL_DATA.students.find((is) => is.id === s.id);
      return {
        ...s,
        avatar: s.avatar || initStd?.avatar || '👨‍🎓',
        profileColor: s.profileColor || initStd?.profileColor || 'indigo',
        unlockedAvatars: Array.isArray(s.unlockedAvatars) ? s.unlockedAvatars : [],
        voiceGender: s.voiceGender === 'female' ? 'female' : 'male',
        voiceQuality: s.voiceQuality === 'flash' ? 'flash' : 'pro',
        fontScale:
          typeof s.fontScale === 'number' && s.fontScale !== 100
            ? clampFontScale(s.fontScale)
            : DEFAULT_FONT_SCALE,
        performanceHistory:
          Array.isArray(s.performanceHistory) && s.performanceHistory.length >= 6
            ? s.performanceHistory
            : initStd?.performanceHistory || [45, 50, 48, 52, 50, 55],
      };
    });

  INITIAL_DATA.students.forEach((initStd) => {
    if (
      !deletedStdIds.includes(initStd.id) &&
      !parsed.students.some((s) => s.id === initStd.id)
    ) {
      parsed.students.push(initStd);
    }
  });

  // تطبيع المواد
  INITIAL_DATA.subjects.forEach((initSub) => {
    if (!parsed.subjects.some((s) => s.id === initSub.id)) {
      parsed.subjects.push(initSub);
    }
  });

  // تطبيع الدروس (مع دعم imagePreviews[] المتعددة)
  parsed.lessons = parsed.lessons.map((l) => {
    const imgs =
      Array.isArray(l.imagePreviews) && l.imagePreviews.length > 0
        ? l.imagePreviews.filter(Boolean)
        : l.imagePreview
        ? [l.imagePreview]
        : [];
    return {
      ...l,
      imagePreview: imgs[0] || null,
      imagePreviews: imgs,
    };
  });
  INITIAL_DATA.lessons.forEach((initLes) => {
    if (!parsed.lessons.some((l) => l.id === initLes.id)) {
      parsed.lessons.push(initLes);
    }
  });

  // تنظيف الغرف القديمة جداً (> ساعتين) أو الملغاة محلياً
  const now = Date.now();
  parsed.rooms = parsed.rooms.filter((r) => {
    if (localCanceledRoomIds.has(r.id)) return false;
    const age = now - (r.createdAt || 0);
    return age <= 7200000;
  });

  return parsed;
}

export function getDatabaseState() {
  return memoryState;
}

export function getSyncStatus() {
  return {
    isCloudSyncActive,
    cloudSyncError,
  };
}

export async function getFirebaseConfig() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_FB_CONFIG);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.apiKey && parsed.projectId) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_FIREBASE_CONFIG;
}

export async function saveFirebaseConfig(configObj) {
  if (!configObj) {
    await AsyncStorage.removeItem(STORAGE_FB_CONFIG);
  } else {
    await AsyncStorage.setItem(STORAGE_FB_CONFIG, JSON.stringify(configObj));
  }
  await initCloudSync();
  notifySubscribers();
}

export async function initDatabase() {
  if (isInitialized) return memoryState;
  isInitialized = true;

  try {
    const raw = await AsyncStorage.getItem(STORAGE_DB_KEY);
    if (raw) {
      memoryState = hydrateState(JSON.parse(raw));
    } else {
      memoryState = hydrateState(INITIAL_DATA);
      await AsyncStorage.setItem(STORAGE_DB_KEY, JSON.stringify(memoryState));
    }
  } catch {
    memoryState = hydrateState(INITIAL_DATA);
  }

  notifySubscribers();
  await initCloudSync();
  return memoryState;
}

async function initCloudSync() {
  if (unsubscribeFirestore) {
    try {
      unsubscribeFirestore();
    } catch {
      // ignore
    }
    unsubscribeFirestore = null;
  }

  const config = await getFirebaseConfig();
  if (!config || !config.apiKey || !config.projectId) {
    isCloudSyncActive = false;
    firestoreDb = null;
    notifySubscribers();
    return;
  }

  try {
    const existingApps = getApps();
    const app = existingApps.length ? existingApps[0] : initializeApp(config);
    firestoreDb = getFirestore(app);
    const stateDocRef = doc(firestoreDb, 'smart_student_app', 'global_state');

    unsubscribeFirestore = onSnapshot(
      stateDocRef,
      (snapshot) => {
        isCloudSyncActive = true;
        cloudSyncError = null;
        if (snapshot.exists()) {
          const cloudData = snapshot.data();
          if (cloudData && cloudData.schools) {
            const currentLocal = memoryState;
            const localDeletedIds = Array.isArray(currentLocal?.deletedStudentIds)
              ? currentLocal.deletedStudentIds
              : [];
            const cloudDeletedIds = Array.isArray(cloudData.deletedStudentIds)
              ? cloudData.deletedStudentIds
              : [];
            const mergedDeletedIds = Array.from(
              new Set([...localDeletedIds, ...cloudDeletedIds])
            );

            // دمج ذكي للغرف المحلية الحديثة والملغاة
            const nowTs = Date.now();
            const cloudRooms = Array.isArray(cloudData.rooms) ? cloudData.rooms : [];
            const filteredCloudRooms = cloudRooms.filter(
              (r) => !localCanceledRoomIds.has(r.id)
            );
            const mergedRooms = [...filteredCloudRooms];
            localRecentRoomsMap.forEach((localRoom, rid) => {
              if (
                localCanceledRoomIds.has(rid) ||
                nowTs - (localRoom.createdAt || 0) > 15000
              ) {
                localRecentRoomsMap.delete(rid);
                return;
              }
              if (!mergedRooms.some((r) => r.id === rid)) {
                mergedRooms.unshift(localRoom);
              } else {
                localRecentRoomsMap.delete(rid);
              }
            });

            // الحفاظ على الطلاب المسجلين محلياً في آخر 15 ثانية قبل اكتمال مزامنتهم للسحابة
            const cloudStudents = Array.isArray(cloudData.students)
              ? cloudData.students
              : [];
            const mergedStudents = [...cloudStudents].filter(
              (s) => !mergedDeletedIds.includes(s.id)
            );
            (currentLocal?.students || []).forEach((localStd) => {
              if (mergedDeletedIds.includes(localStd.id)) return;
              const isRecentLocal =
                nowTs - (localStd.lastLoginAt || localStd.createdAt || 0) < 15000;
              const existsInCloud = mergedStudents.some(
                (cs) =>
                  cs.id === localStd.id ||
                  normalizeStudentName(cs.name) ===
                    normalizeStudentName(localStd.name)
              );
              if (isRecentLocal && !existsInCloud) {
                mergedStudents.push(localStd);
              }
            });

            const nextMerged = hydrateState({
              ...cloudData,
              geminiApiKey:
                cloudData.geminiApiKey || currentLocal?.geminiApiKey || '',
              deletedStudentIds: mergedDeletedIds,
              students: mergedStudents,
              rooms: mergedRooms,
            });

            memoryState = nextMerged;
            AsyncStorage.setItem(STORAGE_DB_KEY, JSON.stringify(memoryState)).catch(
              () => {}
            );
            notifySubscribers();
          }
        } else {
          // أول تهيئة للسحابة
          setDoc(stateDocRef, memoryState).catch((e) =>
            console.warn('Initial Firestore seed error:', e)
          );
        }
      },
      (err) => {
        console.warn('Firestore snapshot error:', err);
        isCloudSyncActive = false;
        cloudSyncError = err?.message || 'تعذر الاتصال السحابي';
        notifySubscribers();
      }
    );
  } catch (err) {
    console.warn('Firebase init error:', err);
    isCloudSyncActive = false;
    cloudSyncError = err?.message || 'خطأ في إعدادات Firebase';
    notifySubscribers();
  }
}

function compactStateForFirestore(stateObj) {
  const cleanState = JSON.parse(JSON.stringify(stateObj));
  if (
    JSON.stringify(cleanState).length > 900000 &&
    Array.isArray(cleanState.lessons)
  ) {
    for (let i = 0; i < cleanState.lessons.length; i++) {
      if (JSON.stringify(cleanState).length <= 880000) break;
      if (
        cleanState.lessons[i].pdfPreview &&
        cleanState.lessons[i].pdfPreview.length > 250000
      ) {
        cleanState.lessons[i].pdfPreview = null;
      }
      if (
        JSON.stringify(cleanState).length > 880000 &&
        cleanState.lessons[i].audioPreview &&
        cleanState.lessons[i].audioPreview.length > 250000
      ) {
        cleanState.lessons[i].audioPreview = null;
      }
      if (
        JSON.stringify(cleanState).length > 880000 &&
        cleanState.lessons[i].imagePreview &&
        cleanState.lessons[i].imagePreview.length > 250000
      ) {
        cleanState.lessons[i].imagePreview = null;
      }
    }
    if (JSON.stringify(cleanState).length > 900000) {
      for (let i = cleanState.lessons.length - 1; i >= 0; i--) {
        if (JSON.stringify(cleanState).length <= 880000) break;
        cleanState.lessons[i].pdfPreview = null;
        cleanState.lessons[i].audioPreview = null;
        if (JSON.stringify(cleanState).length > 880000) {
          cleanState.lessons[i].imagePreview = null;
          cleanState.lessons[i].imagePreviews = [];
        }
      }
    }
  }
  return cleanState;
}

function saveDatabaseState(newState) {
  memoryState = hydrateState(newState);

  AsyncStorage.setItem(STORAGE_DB_KEY, JSON.stringify(memoryState)).catch(() => {
    try {
      const compactLocal = compactStateForFirestore(memoryState);
      AsyncStorage.setItem(STORAGE_DB_KEY, JSON.stringify(compactLocal)).catch(
        () => {}
      );
    } catch {
      // ignore
    }
  });

  if (firestoreDb) {
    const stateDocRef = doc(firestoreDb, 'smart_student_app', 'global_state');
    const cleanState = compactStateForFirestore(memoryState);
    setDoc(stateDocRef, cleanState).catch((e) =>
      console.warn('Firestore sync error:', e)
    );
  }
  notifySubscribers();
}

function notifySubscribers() {
  const snapshot = memoryState;
  subscribers.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore
    }
  });
}

export function subscribeToDatabase(callback) {
  subscribers.add(callback);
  callback(memoryState);
  return () => subscribers.delete(callback);
}

export function saveSharedGeminiApiKey(apiKey) {
  const clean = (apiKey || '').trim();
  const state = getDatabaseState();
  if ((state.geminiApiKey || '') === clean) return;
  saveDatabaseState({
    ...state,
    geminiApiKey: clean,
  });
}

export function resetDemoDatabase() {
  localCanceledRoomIds.clear();
  localRecentRoomsMap.clear();
  saveDatabaseState(INITIAL_DATA);
}

// ============================================================================
// إدارة المدارس والمراحل والمواد والطلاب (Admin Actions)
// ============================================================================

export function addSchool({ name, city }) {
  const state = getDatabaseState();
  const newSchool = {
    id: 'sch_' + Date.now(),
    name: name.trim(),
    city: (city || 'العراق').trim(),
    createdAt: Date.now(),
  };
  saveDatabaseState({
    ...state,
    schools: [...state.schools, newSchool],
  });
  return newSchool;
}

export function deleteSchool(schoolId) {
  const state = getDatabaseState();
  saveDatabaseState({
    ...state,
    schools: state.schools.filter((s) => s.id !== schoolId),
    stages: state.stages.filter((st) => st.schoolId !== schoolId),
    subjects: state.subjects.filter((sub) => sub.schoolId !== schoolId),
  });
}

export function addStage({ schoolId, name }) {
  const state = getDatabaseState();
  const newStage = {
    id: 'stg_' + Date.now(),
    schoolId,
    name: name.trim(),
  };
  saveDatabaseState({
    ...state,
    stages: [...state.stages, newStage],
  });
  return newStage;
}

export function deleteStage(stageId) {
  const state = getDatabaseState();
  saveDatabaseState({
    ...state,
    stages: state.stages.filter((st) => st.id !== stageId),
    subjects: state.subjects.filter((sub) => sub.stageId !== stageId),
  });
}

export function addSubject({
  schoolId,
  stageId,
  name,
  icon = '📚',
  teacherName,
  teacherUsername,
  teacherPassword,
}) {
  const state = getDatabaseState();
  const colors = ['emerald', 'indigo', 'amber', 'rose', 'sky'];
  const newSubject = {
    id: 'sub_' + Date.now(),
    schoolId,
    stageId,
    name: name.trim(),
    icon,
    color: colors[state.subjects.length % colors.length],
    profileColor: colors[state.subjects.length % colors.length],
    teacherName: (teacherName || 'أستاذ المادة').trim(),
    teacherUsername: teacherUsername.trim(),
    teacherPassword: teacherPassword.trim(),
  };
  saveDatabaseState({
    ...state,
    subjects: [...state.subjects, newSubject],
  });
  return newSubject;
}

export function updateSubject(
  subjectId,
  { name, teacherName, teacherUsername, teacherPassword }
) {
  const state = getDatabaseState();
  const cleanName = (name || '').trim();
  const cleanUser = (teacherUsername || '').trim();
  const cleanPass = (teacherPassword || '').trim();
  if (!cleanName || !cleanUser || !cleanPass) {
    return { error: 'يرجى إدخال المادة واليوزر والرمز.' };
  }
  const cleanTeacher = (teacherName || 'أستاذ المادة').trim();
  const updatedSubjects = state.subjects.map((sub) =>
    sub.id === subjectId
      ? {
          ...sub,
          name: cleanName,
          teacherName: cleanTeacher,
          teacherUsername: cleanUser,
          teacherPassword: cleanPass,
        }
      : sub
  );
  const updatedLessons = (state.lessons || []).map((les) =>
    les.subjectId === subjectId ? { ...les, subjectName: cleanName } : les
  );
  saveDatabaseState({
    ...state,
    subjects: updatedSubjects,
    lessons: updatedLessons,
  });
  return { ok: true };
}

export function deleteSubject(subjectId) {
  const state = getDatabaseState();
  saveDatabaseState({
    ...state,
    subjects: state.subjects.filter((sub) => sub.id !== subjectId),
  });
}

export function updateStudentJoinStatus(studentId, newStatus) {
  const state = getDatabaseState();
  const updatedStudents = state.students.map((std) =>
    std.id === studentId ? { ...std, status: newStatus } : std
  );
  saveDatabaseState({
    ...state,
    students: updatedStudents,
  });
}

export function deleteStudent(studentId) {
  const state = getDatabaseState();
  const target = (state.students || []).find((std) => std.id === studentId);
  const targetNormName = target ? normalizeStudentName(target.name) : null;
  const deletedIds = Array.isArray(state.deletedStudentIds)
    ? state.deletedStudentIds
    : [];
  const removedIds = (state.students || [])
    .filter(
      (std) =>
        std.id === studentId ||
        (targetNormName && normalizeStudentName(std.name) === targetNormName)
    )
    .map((std) => std.id);

  saveDatabaseState({
    ...state,
    students: (state.students || []).filter(
      (std) => !removedIds.includes(std.id)
    ),
    deletedStudentIds: Array.from(new Set([...deletedIds, ...removedIds])),
  });
}

// ============================================================================
// تسجيل الدخول والمصادقة (Admin / Teacher / Student)
// ============================================================================

export function loginAdmin(username, password) {
  const state = getDatabaseState();
  if (
    username.trim().toLowerCase() ===
      state.adminCredentials.username.toLowerCase() &&
    password.trim() === state.adminCredentials.password
  ) {
    return { role: 'admin', name: 'مدير النظام العام' };
  }
  return null;
}

export function loginTeacherBySubject(username, password) {
  const state = getDatabaseState();
  const subject = state.subjects.find(
    (s) =>
      s.teacherUsername.toLowerCase() === username.trim().toLowerCase() &&
      s.teacherPassword === password.trim()
  );
  if (!subject) return null;

  const school = state.schools.find((sc) => sc.id === subject.schoolId);
  const stage = state.stages.find((st) => st.id === subject.stageId);

  return {
    role: 'teacher',
    subjectId: subject.id,
    subjectName: subject.name,
    subjectIcon: subject.icon,
    teacherName: subject.teacherName,
    schoolId: subject.schoolId,
    schoolName: school?.name || 'المدرسة',
    stageId: subject.stageId,
    stageName: stage?.name || 'المرحلة',
  };
}

export function loginOrRegisterStudent(name, code) {
  const state = getDatabaseState();
  const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
  const cleanCode = normalizeStudentCode(code);
  const normName = normalizeStudentName(cleanName);

  if (!cleanName || !cleanCode) {
    return { error: 'يرجى إدخال الاسم الكامل والرمز السري.' };
  }

  const matchingByName = (state.students || []).filter(
    (s) => normalizeStudentName(s.name) === normName
  );

  if (matchingByName.length > 0) {
    // التحقق الصارم: يجب تطابق الاسم والرمز السري معاً للدخول إلى الحساب المسجّل
    const matchingByNameAndCode = matchingByName.filter(
      (s) => normalizeStudentCode(s.code) === cleanCode
    );

    if (matchingByNameAndCode.length === 0) {
      return {
        error:
          'الرمز السري غير صحيح لهذا الحساب! يجب إدخال نفس الاسم ونفس الرمز السري المسجل.',
      };
    }

    const statusRank = { approved: 3, pending: 2, none: 1, rejected: 0 };
    const sortedMatches = [...matchingByNameAndCode].sort((a, b) => {
      const rankDiff =
        (statusRank[b.status] ?? 0) - (statusRank[a.status] ?? 0);
      if (rankDiff !== 0) return rankDiff;
      return (b.points || 0) - (a.points || 0);
    });

    const primary = sortedMatches[0];
    const maxPoints = Math.max(
      ...matchingByNameAndCode.map((s) => Number(s.points) || 0)
    );
    const maxWins = Math.max(
      ...matchingByNameAndCode.map((s) => Number(s.wins) || 0)
    );
    const maxQuizzes = Math.max(
      ...matchingByNameAndCode.map((s) => Number(s.quizzesCompleted) || 0)
    );
    const mergedUnlocked = Array.from(
      new Set(
        matchingByNameAndCode.flatMap((s) =>
          Array.isArray(s.unlockedAvatars) ? s.unlockedAvatars : []
        )
      )
    );

    const updatedStudent = {
      ...primary,
      name: primary.name || cleanName,
      code: primary.code || cleanCode,
      points: maxPoints,
      wins: maxWins,
      quizzesCompleted: maxQuizzes,
      unlockedAvatars: mergedUnlocked,
      lastLoginAt: Date.now(),
    };

    const duplicateIds = matchingByNameAndCode
      .filter((s) => s.id !== primary.id)
      .map((s) => s.id);

    const updatedStudentsList = (state.students || [])
      .filter((s) => !duplicateIds.includes(s.id))
      .map((s) => (s.id === primary.id ? updatedStudent : s));

    saveDatabaseState({
      ...state,
      students: updatedStudentsList,
    });

    return { student: updatedStudent };
  }

  const newStudent = {
    id: 'std_' + Date.now(),
    name: cleanName,
    code: cleanCode,
    avatar: '👨‍🎓',
    profileColor: 'indigo',
    unlockedAvatars: [],
    voiceGender: 'male',
    fontScale: DEFAULT_FONT_SCALE,
    schoolId: null,
    stageId: null,
    status: 'none',
    points: 0,
    wins: 0,
    quizzesCompleted: 0,
    level: 1,
    performanceHistory: [45, 50, 48, 52, 50, 55],
    createdAt: Date.now(),
    lastLoginAt: Date.now(),
  };

  saveDatabaseState({
    ...state,
    students: [...(state.students || []), newStudent],
  });

  return { student: newStudent };
}

export function requestStudentJoinSchoolStage(studentId, schoolId, stageId) {
  const state = getDatabaseState();
  const updated = state.students.map((s) =>
    s.id === studentId
      ? { ...s, schoolId, stageId, status: 'pending', requestedAt: Date.now() }
      : s
  );
  saveDatabaseState({
    ...state,
    students: updated,
  });
}

export function updateStudentProfile(
  studentId,
  { name, code, avatar, profileColor, voiceGender, voiceQuality, fontScale }
) {
  const state = getDatabaseState();
  const cleanName = name ? name.trim() : '';
  const cleanCode = code ? normalizeStudentCode(code) : '';

  if (!cleanName || !cleanCode) {
    return { error: 'يرجى إدخال الاسم وكلمة السر!' };
  }

  const duplicate = state.students.find(
    (s) =>
      s.id !== studentId &&
      normalizeStudentName(s.name) === normalizeStudentName(cleanName)
  );
  if (duplicate) {
    return { error: 'هذا الاسم مستخدم لطالب آخر بالفعل!' };
  }

  const updated = state.students.map((s) =>
    s.id === studentId
      ? {
          ...s,
          name: cleanName,
          code: cleanCode,
          avatar: avatar || s.avatar || '👨‍🎓',
          profileColor: profileColor || s.profileColor || 'indigo',
          voiceGender: voiceGender || s.voiceGender || 'male',
          voiceQuality:
            voiceQuality === 'flash'
              ? 'flash'
              : voiceQuality === 'pro'
              ? 'pro'
              : s.voiceQuality || 'pro',
          fontScale:
            typeof fontScale === 'number'
              ? clampFontScale(fontScale)
              : s.fontScale || DEFAULT_FONT_SCALE,
        }
      : s
  );
  saveDatabaseState({
    ...state,
    students: updated,
  });
  return { success: true };
}

export function updateStudentVoiceGender(studentId, voiceGender) {
  const state = getDatabaseState();
  const cleanGender = voiceGender === 'female' ? 'female' : 'male';
  const updated = (state.students || []).map((s) =>
    s.id === studentId ? { ...s, voiceGender: cleanGender } : s
  );
  saveDatabaseState({
    ...state,
    students: updated,
  });
}

export function updateStudentVoiceQuality(studentId, voiceQuality) {
  const state = getDatabaseState();
  const cleanQuality = voiceQuality === 'flash' ? 'flash' : 'pro';
  const updated = (state.students || []).map((s) =>
    s.id === studentId ? { ...s, voiceQuality: cleanQuality } : s
  );
  saveDatabaseState({
    ...state,
    students: updated,
  });
}

export function purchaseRareAvatar(studentId, avatarValue, cost) {
  const state = getDatabaseState();
  const target = state.students.find((s) => s.id === studentId);
  if (!target) {
    return { error: 'لم يتم العثور على حساب الطالب!' };
  }

  const unlocked = Array.isArray(target.unlockedAvatars)
    ? target.unlockedAvatars
    : [];

  if (unlocked.includes(avatarValue)) {
    const updated = state.students.map((s) =>
      s.id === studentId ? { ...s, avatar: avatarValue } : s
    );
    saveDatabaseState({ ...state, students: updated });
    return {
      success: true,
      alreadyOwned: true,
      remainingPoints: target.points || 0,
    };
  }

  const currentPoints = Number(target.points) || 0;
  const numericCost = Number(cost) || 0;

  if (currentPoints < numericCost) {
    return {
      error: `🔒 هذا الشكل مقفول! تحتاج إلى ${numericCost} نقطة لفتحه (رصيدك الحالي: ${currentPoints} نقطة).`,
    };
  }

  const remainingPoints = currentPoints - numericCost;
  const newUnlocked = [...unlocked, avatarValue];

  const updated = state.students.map((s) =>
    s.id === studentId
      ? {
          ...s,
          points: remainingPoints,
          unlockedAvatars: newUnlocked,
          avatar: avatarValue,
        }
      : s
  );

  saveDatabaseState({ ...state, students: updated });

  return {
    success: true,
    alreadyOwned: false,
    remainingPoints,
  };
}

export function updateTeacherProfile(
  subjectId,
  { teacherName, teacherPassword, icon, profileColor }
) {
  const state = getDatabaseState();
  const cleanName = teacherName ? teacherName.trim() : '';
  const cleanPass = teacherPassword ? teacherPassword.trim() : '';

  if (!cleanName || !cleanPass) {
    return { error: 'يرجى إدخال الاسم والرمز السري!' };
  }

  const updatedSubjects = state.subjects.map((sub) =>
    sub.id === subjectId
      ? {
          ...sub,
          teacherName: cleanName,
          teacherPassword: cleanPass,
          icon: icon || sub.icon || '👨‍🏫',
          profileColor: profileColor || sub.profileColor || sub.color || 'emerald',
        }
      : sub
  );

  saveDatabaseState({ ...state, subjects: updatedSubjects });
  return { success: true };
}

// ============================================================================
// إدارة الدروس (إنشاء، تعديل، حذف، تعديل الأسئلة)
// ============================================================================

export function addSmartLesson({
  schoolId,
  stageId,
  subjectId,
  subjectName,
  title,
  fileType,
  fileName,
  rawText,
  imagePreview,
  imagePreviews,
  pdfPreview,
  audioPreview,
  audioName,
  aiData,
}) {
  const state = getDatabaseState();
  const normalizedImages =
    Array.isArray(imagePreviews) && imagePreviews.length > 0
      ? imagePreviews.filter(Boolean)
      : imagePreview
      ? [imagePreview]
      : [];
  const newLesson = {
    id: 'les_' + Date.now(),
    schoolId,
    stageId,
    subjectId,
    subjectName,
    title: title.trim(),
    fileType: fileType || 'text',
    fileName: fileName || '',
    rawText: rawText || '',
    imagePreview: normalizedImages[0] || null,
    imagePreviews: normalizedImages,
    pdfPreview: pdfPreview || null,
    audioPreview: audioPreview || null,
    audioName: audioName || '',
    aiSummary: aiData.summary,
    aiKeyPoints: aiData.keyPoints || [],
    aiGoldenTip: aiData.goldenTip || '',
    aiQuestions: aiData.questions || [],
    generatedBy: aiData.generatedBy || 'AI',
    createdAt: Date.now(),
  };

  saveDatabaseState({
    ...state,
    lessons: [newLesson, ...state.lessons],
  });
  return newLesson;
}

export function deleteLesson(lessonId) {
  const state = getDatabaseState();
  saveDatabaseState({
    ...state,
    lessons: state.lessons.filter((l) => l.id !== lessonId),
  });
}

export function updateLessonQuestions(lessonId, updatedQuestions) {
  const state = getDatabaseState();
  const updatedLessons = (state.lessons || []).map((l) =>
    l.id === lessonId
      ? {
          ...l,
          aiQuestions: Array.isArray(updatedQuestions) ? updatedQuestions : [],
        }
      : l
  );
  saveDatabaseState({ ...state, lessons: updatedLessons });
  return { success: true };
}

export function updateLessonDetails(
  lessonId,
  {
    title,
    fileType,
    fileName,
    rawText,
    imagePreview,
    imagePreviews,
    pdfPreview,
    audioPreview,
    audioName,
    aiSummary,
  }
) {
  const state = getDatabaseState();
  const cleanTitle = title ? title.trim() : '';
  if (!cleanTitle) {
    return { error: 'يرجى إدخال عنوان الدرس!' };
  }

  const updatedLessons = (state.lessons || []).map((l) => {
    if (l.id !== lessonId) return l;
    const nextImages =
      imagePreviews !== undefined
        ? Array.isArray(imagePreviews)
          ? imagePreviews.filter(Boolean)
          : []
        : imagePreview !== undefined
        ? imagePreview
          ? [imagePreview]
          : []
        : Array.isArray(l.imagePreviews)
        ? l.imagePreviews
        : l.imagePreview
        ? [l.imagePreview]
        : [];
    return {
      ...l,
      title: cleanTitle,
      fileType: fileType !== undefined ? fileType : l.fileType,
      fileName: fileName !== undefined ? fileName : l.fileName,
      rawText: rawText !== undefined ? rawText : l.rawText,
      imagePreview: nextImages[0] || null,
      imagePreviews: nextImages,
      pdfPreview: pdfPreview !== undefined ? pdfPreview : l.pdfPreview,
      audioPreview: audioPreview !== undefined ? audioPreview : l.audioPreview,
      audioName: audioName !== undefined ? audioName : l.audioName,
      aiSummary: aiSummary !== undefined ? aiSummary : l.aiSummary,
    };
  });

  saveDatabaseState({ ...state, lessons: updatedLessons });
  return { success: true };
}

// ============================================================================
// النقاط ومؤشر الأداء وغرف التحدي الحية (Multiplayer Challenges)
// ============================================================================

function appendPerformanceStep(prevHistory, perfDelta) {
  const base =
    Array.isArray(prevHistory) && prevHistory.length >= 6
      ? prevHistory.slice(-6)
      : [42, 48, 45, 54, 50, 62];
  const lastVal = base[base.length - 1];

  if (perfDelta > 0) {
    if (lastVal + perfDelta > 94) {
      const shiftDown = lastVal + perfDelta - 92;
      const shifted = base
        .slice(-5)
        .map((v) => Math.max(18, Math.round(v - shiftDown)));
      const newTop = Math.min(95, shifted[shifted.length - 1] + perfDelta);
      return [...shifted, newTop];
    }
    return [...base.slice(-5), Math.min(95, lastVal + perfDelta)];
  }

  if (perfDelta < 0) {
    if (lastVal + perfDelta < 18) {
      const shiftUp = 20 - (lastVal + perfDelta);
      const shifted = base
        .slice(-5)
        .map((v) => Math.min(90, Math.round(v + shiftUp)));
      const newBottom = Math.max(15, shifted[shifted.length - 1] + perfDelta);
      return [...shifted, newBottom];
    }
    return [...base.slice(-5), Math.max(15, lastVal + perfDelta)];
  }

  return base;
}

export function addPointsToStudent(
  studentId,
  deltaPoints,
  isWin = false,
  isQuiz = false
) {
  const state = getDatabaseState();
  const updated = state.students.map((s) => {
    if (s.id !== studentId) return s;
    const prevHistory =
      Array.isArray(s.performanceHistory) && s.performanceHistory.length >= 6
        ? s.performanceHistory
        : [42, 48, 45, 54, 50, 62];
    const lastVal = prevHistory[prevHistory.length - 1];
    const currentLvl =
      typeof s.level === 'number'
        ? s.level
        : Math.max(1, Math.round(lastVal / 16));

    let perfDelta = 0;
    let levelDelta = 0;
    if (isQuiz) {
      if (deltaPoints >= 12) {
        perfDelta = deltaPoints === 20 ? 18 : deltaPoints === 16 ? 15 : 12;
        levelDelta = 1;
      } else {
        perfDelta = deltaPoints <= 4 ? -18 : -14;
        levelDelta = -1;
      }
    } else if (isWin) {
      perfDelta = 18;
      levelDelta = 1;
    }

    const updatedHistory =
      perfDelta !== 0
        ? appendPerformanceStep(prevHistory, perfDelta)
        : prevHistory;

    return {
      ...s,
      points: (s.points || 0) + deltaPoints,
      wins: isWin ? (s.wins || 0) + 1 : s.wins || 0,
      quizzesCompleted: isQuiz
        ? (s.quizzesCompleted || 0) + 1
        : s.quizzesCompleted || 0,
      level: Math.max(1, currentLvl + levelDelta),
      performanceHistory: updatedHistory,
    };
  });
  saveDatabaseState({ ...state, students: updated });
}

export function createChallengeRoom({
  hostStudent,
  lesson,
  challengeTier = 'standard',
}) {
  const state = getDatabaseState();
  const code = String(Math.floor(1000 + Math.random() * 9000));
  const rewardPoints = challengeTier === 'champions' ? 100 : 50;

  const newRoom = {
    id: 'room_' + Date.now(),
    roomCode: code,
    schoolId: hostStudent.schoolId,
    stageId: hostStudent.stageId,
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    subjectName: lesson.subjectName,
    challengeTier,
    rewardPoints,
    hostId: hostStudent.id,
    hostName: hostStudent.name,
    status: 'waiting',
    inviteStartedAt: null,
    currentQuestionIndex: 0,
    questionStartedAt: null,
    questions: lesson.aiQuestions || [],
    players: [
      {
        id: hostStudent.id,
        name: hostStudent.name,
        avatar: hostStudent.avatar || '👨‍🎓',
        score: 0,
        correctCount: 0,
        lastAnsweredQuestion: -1,
        isBot: false,
        hasAccepted: true,
      },
    ],
    winnerId: null,
    winnerName: null,
    createdAt: Date.now(),
  };

  localRecentRoomsMap.set(newRoom.id, newRoom);
  saveDatabaseState({
    ...state,
    rooms: [newRoom, ...state.rooms],
  });
  return newRoom;
}

export function joinChallengeRoom({ roomCode, student }) {
  const state = getDatabaseState();
  const room = state.rooms.find(
    (r) => r.roomCode === roomCode.trim() && r.status !== 'finished'
  );
  if (!room) {
    return { error: 'لم يتم العثور على غرفة تحدي بهذا الكود أو أن المسابقة انتهت!' };
  }

  const alreadyIn = room.players.some((p) => p.id === student.id);
  const updatedPlayers = alreadyIn
    ? room.players.map((p) =>
        p.id === student.id ? { ...p, hasAccepted: true } : p
      )
    : [
        ...room.players,
        {
          id: student.id,
          name: student.name,
          avatar: student.avatar || '👨‍🎓',
          score: 0,
          correctCount: 0,
          lastAnsweredQuestion: -1,
          isBot: false,
          hasAccepted: true,
        },
      ];

  const updatedRooms = state.rooms.map((r) =>
    r.id === room.id ? { ...r, players: updatedPlayers } : r
  );

  saveDatabaseState({ ...state, rooms: updatedRooms });
  return { room: { ...room, players: updatedPlayers } };
}

export function inviteStudentToChallengeRoom(roomId, friendStudent) {
  if (!roomId || !friendStudent) return;
  const state = getDatabaseState();
  const updatedRooms = state.rooms.map((r) => {
    if (r.id !== roomId) return r;
    if (r.players.some((p) => p.id === friendStudent.id)) {
      return r;
    }
    const nextRoom = {
      ...r,
      inviteStartedAt: r.inviteStartedAt || Date.now(),
      players: [
        ...r.players,
        {
          id: friendStudent.id,
          name: friendStudent.name,
          avatar: friendStudent.avatar || '👨‍🎓',
          score: 0,
          correctCount: 0,
          lastAnsweredQuestion: -1,
          isBot: false,
          isInvitedFriend: true,
          hasAccepted: false,
        },
      ],
    };
    if (localRecentRoomsMap.has(roomId)) {
      localRecentRoomsMap.set(roomId, nextRoom);
    }
    return nextRoom;
  });
  saveDatabaseState({ ...state, rooms: updatedRooms });
}

export function acceptChallengeInvitation(roomId, studentId) {
  if (!roomId || !studentId) return;
  const state = getDatabaseState();
  const updatedRooms = state.rooms.map((r) => {
    if (r.id !== roomId || r.status !== 'waiting') return r;
    const updatedPlayers = r.players.map((p) =>
      p.id === studentId ? { ...p, hasAccepted: true } : p
    );
    const allInvitedAccepted =
      updatedPlayers.length >= 2 &&
      updatedPlayers.every((p) => p.hasAccepted !== false);
    if (allInvitedAccepted) {
      return {
        ...r,
        status: 'playing',
        currentQuestionIndex: 0,
        questionStartedAt: Date.now(),
        players: updatedPlayers,
      };
    }
    return { ...r, players: updatedPlayers };
  });
  saveDatabaseState({ ...state, rooms: updatedRooms });
}

export function cancelChallengeRoom(roomId) {
  if (!roomId) return;
  localCanceledRoomIds.add(roomId);
  localRecentRoomsMap.delete(roomId);
  const state = getDatabaseState();
  saveDatabaseState({
    ...state,
    rooms: state.rooms.filter((r) => r.id !== roomId),
  });
}

export function declineChallengeInvitation(roomId, studentId) {
  if (!roomId || !studentId) return;
  const state = getDatabaseState();
  const updatedRooms = (state.rooms || [])
    .map((r) => {
      if (r.id !== roomId) return r;
      const remainingPlayers = (r.players || []).filter(
        (p) => p.id !== studentId
      );
      return { ...r, players: remainingPlayers };
    })
    .filter((r) => {
      if (r.id !== roomId) return true;
      return r.players.length >= 2;
    });

  saveDatabaseState({ ...state, rooms: updatedRooms });
}

export function addBotToChallengeRoom(roomId) {
  const state = getDatabaseState();
  const botNames = [
    'أحمد الذكي 🤖',
    'زينب المتفوقة 🤖',
    'يوسف السريع 🤖',
    'مريم البطلة 🤖',
  ];
  const updatedRooms = state.rooms.map((r) => {
    if (r.id !== roomId) return r;
    const pickedName = botNames[r.players.length % botNames.length];
    const nextRoom = {
      ...r,
      players: [
        ...r.players,
        {
          id: 'bot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          name: pickedName,
          avatar: '🤖',
          score: 0,
          correctCount: 0,
          lastAnsweredQuestion: -1,
          isBot: true,
          hasAccepted: true,
        },
      ],
    };
    if (localRecentRoomsMap.has(roomId)) {
      localRecentRoomsMap.set(roomId, nextRoom);
    }
    return nextRoom;
  });
  saveDatabaseState({ ...state, rooms: updatedRooms });
}

export function startChallengeGame(roomId) {
  const state = getDatabaseState();
  const updatedRooms = state.rooms.map((r) => {
    if (r.id !== roomId) return r;
    if (!Array.isArray(r.players) || r.players.length < 2) {
      return r;
    }
    const activePlayers = r.players.filter((p) => p.hasAccepted !== false);
    return {
      ...r,
      status: 'playing',
      currentQuestionIndex: 0,
      questionStartedAt: Date.now(),
      players: activePlayers.length > 0 ? activePlayers : r.players,
    };
  });
  saveDatabaseState({ ...state, rooms: updatedRooms });
}

export function submitPlayerRoomAnswer({
  roomId,
  playerId,
  questionIndex,
  isCorrect,
  timeRemainingSec,
}) {
  const state = getDatabaseState();
  const speedBonus = isCorrect
    ? Math.max(10, Math.round(timeRemainingSec * 12))
    : 0;
  const pointsEarned = isCorrect ? 100 + speedBonus : 0;

  const updatedRooms = state.rooms.map((r) => {
    if (r.id !== roomId) return r;

    const updatedPlayers = r.players.map((p) => {
      if (p.id === playerId && p.lastAnsweredQuestion < questionIndex) {
        return {
          ...p,
          score: p.score + pointsEarned,
          correctCount: isCorrect ? p.correctCount + 1 : p.correctCount,
          lastAnsweredQuestion: questionIndex,
        };
      }
      if (p.isBot && p.id !== playerId && p.lastAnsweredQuestion < questionIndex) {
        const botCorrect = Math.random() > 0.32;
        const botPoints = botCorrect
          ? 100 + Math.floor(Math.random() * 110)
          : 0;
        return {
          ...p,
          score: p.score + botPoints,
          correctCount: botCorrect ? p.correctCount + 1 : p.correctCount,
          lastAnsweredQuestion: questionIndex,
        };
      }
      return p;
    });

    return { ...r, players: updatedPlayers };
  });

  saveDatabaseState({ ...state, rooms: updatedRooms });
}

export function advanceOrFinishChallengeRoom(roomId, expectedQuestionIndex) {
  const state = getDatabaseState();
  const targetRoom = state.rooms.find((r) => r.id === roomId);
  if (!targetRoom || targetRoom.status !== 'playing') return;
  if (
    typeof expectedQuestionIndex === 'number' &&
    targetRoom.currentQuestionIndex !== expectedQuestionIndex
  ) {
    return;
  }
  const rankRewards = {};

  const updatedRooms = state.rooms.map((r) => {
    if (r.id !== roomId) return r;
    const nextIdx = r.currentQuestionIndex + 1;
    if (nextIdx < r.questions.length) {
      return {
        ...r,
        currentQuestionIndex: nextIdx,
        questionStartedAt: Date.now(),
      };
    } else {
      const sorted = [...r.players].sort((a, b) => b.score - a.score);
      const winner = sorted[0];
      const totalQ = Math.max(1, (r.questions || []).length);
      if (!r.winnerId) {
        sorted.forEach((p, idx) => {
          const pts = idx === 0 ? 50 : idx === 1 ? 25 : idx === 2 ? 10 : 0;
          const correctRatio = (p.correctCount || 0) / totalQ;
          let perfDelta = 0;
          let levelDelta = 0;
          if (correctRatio >= 0.6 || (idx === 0 && correctRatio >= 0.4)) {
            perfDelta = correctRatio >= 0.8 ? 18 : 14;
            levelDelta = 1;
          } else {
            perfDelta = correctRatio <= 0.2 ? -18 : -14;
            levelDelta = -1;
          }
          if (!p.isBot) {
            rankRewards[p.id] = {
              points: pts,
              isWin: idx === 0,
              perfDelta,
              levelDelta,
            };
          }
        });
      }
      const playersWithReward = sorted.map((p, idx) => ({
        ...p,
        rewardPoints: idx === 0 ? 50 : idx === 1 ? 25 : idx === 2 ? 10 : 0,
      }));
      return {
        ...r,
        status: 'finished',
        players: playersWithReward,
        winnerId: winner?.id || null,
        winnerName: winner?.name || 'تعادل',
      };
    }
  });

  const updatedStudents = state.students.map((s) => {
    const reward = rankRewards[s.id];
    if (!reward) return s;
    const prevHistory =
      Array.isArray(s.performanceHistory) && s.performanceHistory.length >= 6
        ? s.performanceHistory
        : [42, 48, 45, 54, 50, 62];
    const lastVal = prevHistory[prevHistory.length - 1];
    const currentLvl =
      typeof s.level === 'number'
        ? s.level
        : Math.max(1, Math.round(lastVal / 16));
    return {
      ...s,
      points: (s.points || 0) + reward.points,
      wins: reward.isWin ? (s.wins || 0) + 1 : s.wins || 0,
      level: Math.max(1, currentLvl + (reward.levelDelta || 0)),
      performanceHistory: appendPerformanceStep(
        prevHistory,
        reward.perfDelta || 0
      ),
    };
  });

  saveDatabaseState({
    ...state,
    rooms: updatedRooms,
    students: updatedStudents,
  });
}

// ============================================================================
// حفظ الجلسة والتفضيلات المحلية (AsyncStorage Helpers)
// ============================================================================

export async function loadSavedSession() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function saveSession(session) {
  try {
    if (!session) {
      await AsyncStorage.removeItem(STORAGE_SESSION_KEY);
    } else {
      await AsyncStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

export async function loadSavedAuthCreds() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_CREDS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function saveAuthCreds(creds) {
  try {
    await AsyncStorage.setItem(STORAGE_CREDS_KEY, JSON.stringify(creds || {}));
  } catch {
    // ignore
  }
}

export async function loadThemePreference() {
  try {
    const val = await AsyncStorage.getItem(STORAGE_THEME_KEY);
    // الافتراضي الصباحي المشرق بتصميم Apple Minimalism المبهج للأطفال إذا لم يختر المستخدم الليلي
    return val === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export async function saveThemePreference(theme) {
  try {
    await AsyncStorage.setItem(
      STORAGE_THEME_KEY,
      theme === 'light' ? 'light' : 'dark'
    );
  } catch {
    // ignore
  }
}

export async function loadFontScalePreference() {
  try {
    const val = await AsyncStorage.getItem(STORAGE_FONT_SCALE_KEY);
    if (!val) return DEFAULT_FONT_SCALE;
    return clampFontScale(Number(val));
  } catch {
    return DEFAULT_FONT_SCALE;
  }
}

export async function saveFontScalePreference(scale) {
  try {
    await AsyncStorage.setItem(
      STORAGE_FONT_SCALE_KEY,
      String(clampFontScale(scale))
    );
  } catch {
    // ignore
  }
}
