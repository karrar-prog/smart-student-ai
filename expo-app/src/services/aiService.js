// ============================================================================
// محرك الذكاء الاصطناعي والصوتيات الأصلي (Expo Native + Gemini AI + Gemini TTS)
// ============================================================================

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { getDatabaseState, saveSharedGeminiApiKey } from './dbService';

const STORAGE_AI_KEY = 'smart_student_gemini_api_key';
let cachedApiKey = '';

export async function initAiService() {
  try {
    const stored = (await AsyncStorage.getItem(STORAGE_AI_KEY)) || '';
    cachedApiKey = stored.trim();
  } catch {
    cachedApiKey = '';
  }
  return cachedApiKey;
}

export function getGeminiApiKey() {
  if (cachedApiKey) return cachedApiKey;
  try {
    const dbKey = (getDatabaseState()?.geminiApiKey || '').trim();
    if (dbKey) {
      cachedApiKey = dbKey;
      AsyncStorage.setItem(STORAGE_AI_KEY, dbKey).catch(() => {});
      return dbKey;
    }
  } catch {
    // ignore
  }
  return '';
}

export function setGeminiApiKey(key) {
  const clean = (key || '').trim();
  cachedApiKey = clean;
  AsyncStorage.setItem(STORAGE_AI_KEY, clean).catch(() => {});
  try {
    saveSharedGeminiApiKey(clean);
  } catch {
    // ignore
  }
}

// محوّل Base64 نقي 100% متوافق مع Hermes / Android / iOS بدون الاعتماد على window.atob
const B64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP = new Uint8Array(256);
for (let i = 0; i < B64_CHARS.length; i++) {
  B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i;
}

export function base64ToUint8Array(base64) {
  const clean = String(base64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
  let bufferLength = (clean.length * 3) >> 2;
  if (clean.endsWith('==')) bufferLength -= 2;
  else if (clean.endsWith('=')) bufferLength -= 1;

  const bytes = new Uint8Array(Math.max(0, bufferLength));
  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const e1 = B64_LOOKUP[clean.charCodeAt(i)];
    const e2 = B64_LOOKUP[clean.charCodeAt(i + 1)];
    const e3 = B64_LOOKUP[clean.charCodeAt(i + 2)];
    const e4 = B64_LOOKUP[clean.charCodeAt(i + 3)];

    if (p < bytes.length) bytes[p++] = (e1 << 2) | (e2 >> 4);
    if (p < bytes.length) bytes[p++] = ((e2 & 15) << 4) | (e3 >> 2);
    if (p < bytes.length) bytes[p++] = ((e3 & 3) << 6) | (e4 & 63);
  }
  return bytes;
}

function pcm16Base64ToWavBytes(base64Data, sampleRate = 24000) {
  const pcmBytes = base64ToUint8Array(base64Data);
  const pcmLen = pcmBytes.length;
  const wavBuffer = new ArrayBuffer(44 + pcmLen);
  const view = new DataView(wavBuffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmLen, true);

  const outBytes = new Uint8Array(wavBuffer);
  outBytes.set(pcmBytes, 44);
  return outBytes;
}

function hashString(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(36);
}

// ============================================================================
// استدعاء نماذج Gemini للنصوص والصور والـ PDF والصوتيات
// ============================================================================

async function callGeminiModels(apiKey, payload) {
  const models = [
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-flash-latest',
  ];
  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      if (response.ok) {
        const data = await response.json();
        const textResponse = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (textResponse) return textResponse;
      }
    } catch (e) {
      console.warn(`Gemini model ${model} error:`, e);
    }
  }
  return null;
}

export async function analyzeLessonWithAI({
  title,
  subjectName,
  stageName,
  rawText,
  fileDataUrl,
  fileMimeType,
  imageDataUrls,
  teacherAudioDataUrl,
  teacherAudioMimeType,
  questionCount = 5,
}) {
  const targetQuestionCount = Math.max(
    1,
    Math.min(30, Number(questionCount) || 5)
  );
  const apiKey = getGeminiApiKey();

  if (apiKey) {
    try {
      const promptText = `
أنت "مساعد الطالب الذكي"، معلم ذكي ومبسط ومحبوب للطلاب في مرحلة (${stageName || 'المدرسة'}) لمادة (${subjectName || 'الدرس'}).
قام الأستاذ برفع درس بعنوان: "${title}".
${rawText ? `محتوى المادة النصي المرفوع من الأستاذ:\n${rawText}` : 'يرجى قراءة ملف أو صور المادة المرفقة بعناية.'}
${
  teacherAudioDataUrl
    ? `\n🎙️ هام جداً: أرفق الأستاذ أيضاً تسجيلاً صوتياً خاصاً بتوجيهك أنت (الذكاء الاصطناعي) يشرح فيه ما تم شرحه للطلاب اليوم وما يجب أن تركز عليه في هذه المادة. استمع جيداً لتسجيل الأستاذ الصوتي والتزم بتوجيهاته بدقة في صياغة الملخص والنقاط الذهبية والأسئلة الـ (${targetQuestionCount})!`
    : ''
}

المطلوب منك إرجاع النتيجة بصيغة JSON فقط (بدون أي نص خارج JSON) تحتوي على الحقول التالية:
{
  "summary": "شرح مبسط وممتع للدرس بأسلوب قصصي واضح يفهمه الطالب بسرعة (فقرتين إلى 3 فقرات) مع التركيز على ما وجه به الأستاذ",
  "keyPoints": [
    "نقطة مهمة 1 مع إيموجي مناسب",
    "نقطة مهمة 2 مع إيموجي مناسب",
    "نقطة مهمة 3 مع إيموجي مناسب",
    "نقطة مهمة 4 مع إيموجي مناسب"
  ],
  "goldenTip": "نصيحة ذهبية أو طريقة ذكية لتذكر فكرة الدرس الأساسية بالامتحان",
  "questions": [
    {
      "question": "نص السؤال الأول؟",
      "options": ["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"],
      "correctIndex": 0,
      "explanation": "توضيح بسيط لماذا هذا الجواب هو الصحيح",
      "difficulty": "سهل"
    }
  ]
}
يرجى توليد ${targetQuestionCount} أسئلة متنوعة بالضبط (بين سهل، متوسط، وتحدي الأبطال) من صميم الدرس وتوجيهات الأستاذ بحيث تختلف مواقع الإجابة الصحيحة (correctIndex بين 0 و 1 و 2 و 3).
`;

      const parts = [{ text: promptText }];

      const mediaDataUrls =
        Array.isArray(imageDataUrls) && imageDataUrls.length > 0
          ? imageDataUrls
          : fileDataUrl
          ? [fileDataUrl]
          : [];

      mediaDataUrls.forEach((dataUrl) => {
        if (typeof dataUrl === 'string' && dataUrl.includes('base64,')) {
          const base64Data = dataUrl.split('base64,')[1];
          const rawMime =
            dataUrl.substring(
              dataUrl.indexOf(':') + 1,
              dataUrl.indexOf(';')
            ) ||
            fileMimeType ||
            'image/jpeg';
          const cleanMime = rawMime.split(';')[0].trim();
          parts.push({
            inline_data: {
              mime_type: cleanMime,
              data: base64Data,
            },
          });
        }
      });

      if (teacherAudioDataUrl && teacherAudioDataUrl.includes('base64,')) {
        const audioBase64 = teacherAudioDataUrl.split('base64,')[1];
        const rawAudioMime =
          teacherAudioMimeType ||
          teacherAudioDataUrl.substring(
            teacherAudioDataUrl.indexOf(':') + 1,
            teacherAudioDataUrl.indexOf(';')
          ) ||
          'audio/mp4';
        const cleanAudioMime = rawAudioMime.split(';')[0].trim();
        parts.push({
          inline_data: {
            mime_type: cleanAudioMime,
            data: audioBase64,
          },
        });
      }

      const textResponse = await callGeminiModels(apiKey, {
        contents: [{ parts }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json',
        },
      });

      if (textResponse) {
        const cleanedJson = textResponse
          .replace(/^```json\s*/i, '')
          .replace(/```\s*$/i, '')
          .trim();
        const parsed = JSON.parse(cleanedJson);
        if (parsed.summary && Array.isArray(parsed.questions)) {
          return { ...parsed, generatedBy: 'Gemini AI ✨' };
        }
      }
    } catch (err) {
      console.warn('Gemini API fallback triggered:', err);
    }
  }

  // بديل ذكي مدمج عند عدم توفر اتصال أو مفتاح
  await new Promise((res) => setTimeout(res, 900));

  const cleanContent = (rawText || '').trim();
  const sentences = cleanContent
    .split(/[.،\n!؟]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);

  const summary =
    cleanContent.length > 30
      ? `أهلاً بك يا بطل في درس (${title}) ضمن مادة ${subjectName}! 🌟\n\nيتحدث هذا الدرس بشكل مبسط عن: ${cleanContent.slice(0, 280)}${cleanContent.length > 280 ? '...' : ''}\n\nالهدف الأساسي من هذا الدرس هو أن تفهم الفكرة الرئيسية وتطبقها بذكاء بدلاً من الحفظ الصم، لتكون مستعداً للاختبارات السريعة وتحديات الأصدقاء!`
      : `أهلاً بك يا بطل في المراجعة الذكية لدرس "${title}" في مادة ${subjectName}! 🌟\n\nقام الذكاء الاصطناعي بتحليل المادة المرفوعة من أستاذك وتلخيصها لك بأسلوب سهل وممتع يساعدك على الفهم السريع وحصد النقاط في المسابقات.`;

  const keyPoints =
    sentences.length >= 3
      ? sentences
          .slice(0, 4)
          .map((s, idx) => `${['💡', '📌', '🚀', '🎯'][idx % 4]} ${s}`)
      : [
          `💡 الفكرة الأساسية في درس (${title}) تعتمد على الفهم والربط بين المعلومات.`,
          `📌 ركّز على المصطلحات والتعاريف الواردة في شرح الأستاذ لمادة ${subjectName}.`,
          `🚀 تطبيق الأمثلة العملية يساعدك على حل الأسئلة بأسرع وقت في طور التحدي.`,
          `🎯 راجع النقاط المهمة قبل دخول مسابقة الأصدقاء لكسب 50 نقطة إضافية!`,
        ];

  const baseQuestions = [
    {
      question: `ما هو الموضوع الرئيسي الذي يركز عليه درس "${title}" في مادة ${subjectName}؟`,
      options: [
        sentences[0]
          ? sentences[0].slice(0, 65)
          : `فهم وتطبيق مفاهيم ${title} الأساسية`,
        'موضوع خارجي لا علاقة له بالمادة الدراسية',
        'حفظ الأرقام فقط دون فهم المعنى العلمي',
        'تجاهل الأمثلة التطبيقية في الكتاب',
      ],
      correctIndex: 0,
      explanation: `لأن درس "${title}" يهدف بالدرجة الأولى إلى إتقان هذه المفاهيم وتطبيقها الصحيح.`,
      difficulty: 'سهل',
    },
    {
      question: `أيٌّ من النقاط التالية تُعد معلومة صحيحة وردت في مراجعة درس (${title})؟`,
      options: [
        'المعلومات الواردة في الدرس لا تحتاج إلى مراجعة',
        sentences[1]
          ? sentences[1].slice(0, 65)
          : `التركيز على القواعد والأمثلة المشروحة في ${title}`,
        'جميع الخيارات خاطئة تماماً',
        'الدرس مخصص للمرحلة الجامعية فقط',
      ],
      correctIndex: 1,
      explanation: 'هذه النقطة مستخلصة مباشرة من المحتوى الذي رفعه الأستاذ للدرس.',
      difficulty: 'سهل',
    },
    {
      question: `عند تطبيق ما تعلمناه في درس "${title}"، ما هي الطريقة الأذكى للوصول إلى الجواب الصحيح؟`,
      options: [
        'التخمين العشوائي بدون قراءة السؤال',
        'الاعتماد على الحفظ دون فهم خطوات الدرس',
        'تحليل معطيات السؤال وربطها بالقاعدة الأساسية للدرس',
        'ترك السؤال بدون إجابة',
      ],
      correctIndex: 2,
      explanation:
        'ربط المعطيات بالقاعدة المشروحة في الملخص الذكي يضمن لك الإجابة الصحيحة بأقل وقت.',
      difficulty: 'متوسط',
    },
    {
      question: `سؤال تحدي الأبطال 🏆: إذا واجهت سؤالاً تطبيقياً حول "${title}" في المسابقة، علامَ تعتمد لحسم النتيجة؟`,
      options: [
        sentences[2]
          ? sentences[2].slice(0, 65)
          : `تطبيق الفكرة الجوهرية لدرس ${title} بدقة وسرعة`,
        'اختيار أطول إجابة دائماً دون قراءتها',
        'انتظار انتهاء الوقت المحدد للسؤال',
        'تغيير موضوع الدرس بالكامل',
      ],
      correctIndex: 0,
      explanation:
        'أحسنت! الفهم العميق لفكرة الدرس هو سر التفوق في تحديات المساعد الذكي.',
      difficulty: 'تحدي الأبطال',
    },
    {
      question: `ما الفائدة الأساسية من مراجعة النقاط الذهبية لدرس "${title}" قبل الامتحان؟`,
      options: [
        'تثبيت المعلومات المهمة وسرعة استذكارها في الامتحان',
        'نسيان القواعد الأساسية للدرس',
        'عدم الحاجة لقراءة السؤال',
        'تأجيل الدراسة ليوم آخر',
      ],
      correctIndex: 0,
      explanation:
        'مراجعة النقاط الذهبية تساعد على تثبيت الأفكار الرئيسية واسترجاعها بسرعة.',
      difficulty: 'متوسط',
    },
  ];

  const generatedQuestions = [];
  for (let i = 0; i < targetQuestionCount; i++) {
    if (i < baseQuestions.length) {
      generatedQuestions.push(baseQuestions[i]);
    } else {
      const sent = sentences[i % Math.max(1, sentences.length)];
      const difficulties = ['سهل', 'متوسط', 'تحدي الأبطال'];
      generatedQuestions.push({
        question: `سؤال إضافي (${i + 1}) حول "${title}": ما العبارة الأدق علمياً ضمن مادة ${subjectName}؟`,
        options: [
          sent
            ? sent.slice(0, 65)
            : `إتقان القاعدة التطبيقية رقم ${i + 1} في درس ${title}`,
          'عدم وجود علاقة بين مفاهيم الدرس',
          'الاعتماد على إجابات غير علمية',
          'ترك مراجعة أمثلة الأستاذ',
        ],
        correctIndex: 0,
        explanation: `هذه المعلومة من الركائز المهمة في درس "${title}".`,
        difficulty: difficulties[i % difficulties.length],
      });
    }
  }

  return {
    generatedBy: 'المحرك الذكي المدمج 🤖',
    summary,
    keyPoints,
    goldenTip: `تذكّر دائماً في درس "${title}": قراءة السؤال بتركيز في أول 3 ثوانٍ تعطيك أفضلية الفوز بالمركز الأول في المسابقات!`,
    questions: generatedQuestions,
  };
}

export async function askSmartTutor({ question, lesson, chatHistory = [] }) {
  const apiKey = getGeminiApiKey();

  if (apiKey) {
    try {
      const historyText = chatHistory
        .slice(-6)
        .map(
          (m) =>
            `${m.sender === 'student' ? 'الطالب' : 'المساعد الذكي'}: ${m.text}`
        )
        .join('\n');

      const prompt = `
أنت "مساعد الطالب الذكي" (تعمل بأسلوب تطبيق Gemini الذكي والودود).
أنت تشرح وتتحاور مع طالب حول درس: "${lesson.title}" في مادة "${lesson.subjectName}".
ملخص الدرس: ${lesson.aiSummary}
النقاط المهمة: ${(lesson.aiKeyPoints || []).join(' | ')}
النصيحة الذهبية: ${lesson.aiGoldenTip || ''}
محتوى الدرس الأصلي الذي رفعه الأستاذ: ${lesson.rawText || ''}

سجل المحادثة السابق:
${historyText}

رسالة الطالب الجديدة: "${question}"

تعليمات مهمة جداً لأسلوب الرد:
1. التزم التزاماً تاماً بالكتابة باللغة العربية الفصحى السليمة والمبسطة والواضحة فقط، مع وضع حركات التشكيل المناسبة على الكلمات المهمة لضمان نطق صوتي فصيح وسليم، ويُمنع منعاً باتاً استخدام اللهجة المصرية أو أي لهجة عامية في أي كلمة.
2. إذا ألقى الطالب التحية فقط (مثل: مرحبا، السلام عليكم، أهلاً، كيف حالك)، رد عليه بتحية لطيفة ومبهجة باللغة العربية الفصحى، وعرّفه أنك جاهز لمساعدته في درس "${lesson.title}"، واعرض عليه أن تشرح له الدرس أو تختبره بسؤال.
3. إذا تحدث الطالب في موضوع جانبي خارج إطار الدرس تماماً، رد عليه بلطف ومرونة وابتسامة باللغة العربية الفصحى، ووضّح له بطريقة محببة: "نحن هنا يا بطل لنساعدك في فهم درس (${lesson.title}) والتفوق فيه، هيا نعود إلى موضوع درسنا اليوم!" ثم اذكر له معلومة مشوقة أو سؤالاً من الدرس.
4. إذا سأل سؤالاً يخص الدرس أو طلب شرحاً، أجب باللغة العربية الفصحى المبسطة بأسلوب تفاعلي ومنظم بنقاط واضحة، وفي نهاية رسالتك اطرح عليه سؤالاً تشويقياً قصيراً باللغة العربية الفصحى يجعل الحوار مستمراً.
`;
      const reply = await callGeminiModels(apiKey, {
        contents: [{ parts: [{ text: prompt }] }],
      });
      if (reply) return reply;
    } catch (e) {
      console.warn('AI tutor fallback:', e);
    }
  }

  await new Promise((r) => setTimeout(r, 500));

  const q = question.trim();
  const normalizedQ = q
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[؟?!.,،]/g, '')
    .trim()
    .toLowerCase();

  const greetingWords = [
    'مرحبا',
    'مرحبه',
    'اهلا',
    'هلا',
    'هلو',
    'السلام عليكم',
    'سلام عليكم',
    'سلام',
    'صباح الخير',
    'مساء الخير',
    'شلونك',
    'كيف حالك',
    'كيفك',
    'هاي',
    'hi',
    'hello',
  ];
  if (
    greetingWords.some(
      (g) => normalizedQ === g || normalizedQ.startsWith(g + ' ')
    )
  ) {
    return `أهلاً وسهلاً بك يا بطل! 👋✨\n\nأنا مساعدك الذكي، وموجود معك هنا لأساعدك على فهم وإتقان درس (${lesson.title}) في مادة ${lesson.subjectName} بأسهل وأمتع طريقة!\n\nيمكنك أن تسألني أي سؤال يخص موضوع الدرس، أو نبدأ فوراً بتلخيص الفكرة الأساسية أو طرح سؤال تدريبي سريع.. بماذا تحب أن نبدأ؟ 🚀📚`;
  }

  if (q.includes('لخص') || q.includes('اشرح') || q.includes('بسيط')) {
    return `بكل سرور يا بطل! ✨ إليك الشرح المبسط لدرس ${lesson.title}:\n\n${
      lesson.aiSummary
    }\n\n💡 الخلاصة الذهبية: ${
      lesson.aiGoldenTip || 'افهم الفكرة الأساسية واربطها بالأمثلة العملية.'
    }\n\nهل تحب أن أعرض لك أهم النقاط التي تتكرر في الامتحان، أم أطرح عليك سؤالاً سريعاً نختبر به فهمك؟ 🚀`;
  }

  if (q.includes('نقاط') || q.includes('امتحان') || q.includes('مهم')) {
    const pts = (lesson.aiKeyPoints || [])
      .map((p, i) => `${i + 1}. ${p}`)
      .join('\n');
    return `🎯 هذه أهم النقاط الذهبية في درس (${lesson.title}) والمرشحة بقوة للامتحان والمسابقات:\n\n${pts}\n\n🌟 نصيحة سريعة: ${
      lesson.aiGoldenTip || 'ركز على فهم العلاقة بين هذه النقاط.'
    }\n\nهل هناك نقطة منها تحب أن أوضحها لك بمثال أبسط؟`;
  }

  if (q.includes('مثال') || q.includes('قصة') || q.includes('تخيل')) {
    return `تخيّل معي هذه الفكرة المبسطة عن ${lesson.title} 🌟:\n\n${
      lesson.aiSummary
    }\n\nوبهذا المثال العملي تصبح المعلومة راسخة في ذهنك ولن تنساها أبداً وقت المسابقة! 🧠✨\n\nهل تحب الآن أن أطرح عليك سؤال تحدٍّ سريع من الدرس؟`;
  }

  if (q.includes('اسألني') || q.includes('اختبرني') || q.includes('سؤال')) {
    const sampleQ = lesson.aiQuestions?.[0];
    if (sampleQ) {
      return `هيا يا بطل، هذا سؤال ذكي لك من صميم درس ${lesson.title} 🧠🔥:\n\n❓ ${
        sampleQ.question
      }\n\nالخيارات:\n• ${sampleQ.options.join('\n• ')}\n\nاكتب لي إجابتك في الرسالة القادمة لنرى تميزك! 👇`;
    }
  }

  const sampleQ = lesson.aiQuestions?.[0];
  if (
    sampleQ &&
    sampleQ.options.some((opt) => q.includes(opt.slice(0, 8)) || opt.includes(q))
  ) {
    const rightAns = sampleQ.options[sampleQ.correctIndex];
    return `أحسنت يا بطل على هذه المحاولة الرائعة! 👏✨\n\n✅ الإجابة الصحيحة هي: (${rightAns})\n💡 التوضيح العلمي: ${sampleQ.explanation}\n\nيمكنك الآن الضغط على زر "امتحان سريع" أو "تحدي الأصدقاء ⚔️" لتحصل على نقاط إضافية تضاف إلى رصيدك!`;
  }

  const lessonContextText = `${lesson.title || ''} ${lesson.subjectName || ''} ${
    lesson.aiSummary || ''
  } ${(lesson.aiKeyPoints || []).join(' ')} ${lesson.rawText || ''}`.toLowerCase();
  const questionTokens = normalizedQ
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  const isLessonRelated =
    questionTokens.some((tok) => lessonContextText.includes(tok)) ||
    ['ماذا', 'ماهو', 'ما هي', 'كيف', 'لماذا', 'علل', 'عرف', 'عدد', 'فائدة', 'معنى', 'شنو', 'ليش', 'شلون'].some(
      (kw) => normalizedQ.includes(kw)
    );

  if (!isLessonRelated) {
    return `أهلاً بك يا بطل! 😊 حديثك لطيف جداً، ولكننا هنا في مهمة علمية ذكية لنساعدك في فهم درس (${
      lesson.title
    }) وعدم تشتيت تركيزك بمواضيع جانبية 🌟\n\nهيا نعود إلى درسنا اليوم! إليك معلومة سريعة ومهمة من الدرس:\n• ${
      lesson.aiKeyPoints?.[0] || lesson.aiSummary?.slice(0, 140)
    }\n\nهل تحب أن أشرح لك هذه النقطة بتفصيل أكثر أم نختبر معلوماتك بسؤال سريع؟ 📚🚀`;
  }

  return `سؤال ممتاز يا بطل حول درس (${lesson.title})! ✨ إليك التوضيح المبسط باللغة العربية الفصحى:\n\n• ${
    lesson.aiKeyPoints?.[0] || lesson.aiSummary?.slice(0, 150)
  }\n• ${
    lesson.aiKeyPoints?.[1] || lesson.aiGoldenTip || ''
  }\n\nإذا كنت ترغب في توضيح إضافي حول أي فقرة في الدرس أو تريد سؤالاً تدريبياً سريعاً، أخبرني فوراً! 🤖🚀`;
}

// ============================================================================
// قاموس التشكيل والنطق بالفصحى + محرك الصوت الأصلي (Gemini TTS + expo-audio)
// ============================================================================

const FUSHA_PHRASE_VOCALIZATIONS = [
  [/أهلاً وسهلاً بك يا بطل/g, 'أَهْلاً وَسَهْلاً بِكَ يَا بَطَلُ'],
  [/أهلا وسهلا بك يا بطل/g, 'أَهْلاً وَسَهْلاً بِكَ يَا بَطَلُ'],
  [/أهلاً بك يا بطل/g, 'أَهْلاً بِكَ يَا بَطَلُ'],
  [/أهلا بك يا بطل/g, 'أَهْلاً بِكَ يَا بَطَلُ'],
  [/يا بطل/g, 'يَا بَطَلُ'],
  [/أنا مساعدك الذكي/g, 'أَنَا مُسَاعِدُكَ الذَّكِيُّ'],
  [/مساعد الطالب الذكي/g, 'مُسَاعِدُ الطَّالِبِ الذَّكِيُّ'],
  [/المساعد الذكي/g, 'المُسَاعِدُ الذَّكِيُّ'],
  [/بكل سرور/g, 'بِكُلِّ سُرُورٍ'],
  [/إليك الشرح المبسط/g, 'إِلَيْكَ الشَّرْحُ المُبَسَّطُ'],
  [/إليك التوضيح المبسط/g, 'إِلَيْكَ التَّوْضِيحُ المُبَسَّطُ'],
  [/باللغة العربية الفصحى/g, 'بِاللُّغَةِ العَرَبِيَّةِ الفُصْحَى'],
  [/اللغة العربية/g, 'اللُّغَةُ العَرَبِيَّةُ'],
  [/اللغة الإنجليزية/g, 'اللُّغَةُ الإِنْجِلِيزِيَّةُ'],
  [/التربية الإسلامية/g, 'التَّرْبِيَةُ الإِسْلَامِيَّةُ'],
  [/الإسلامية/g, 'الإِسْلَامِيَّةُ'],
  [/الاجتماعيات/g, 'الاِجْتِمَاعِيَّاتُ'],
  [/الرياضيات/g, 'الرِّيَاضِيَّاتُ'],
  [/العلوم/g, 'العُلُومُ'],
  [/الفيزياء/g, 'الفِيزْيَاءُ'],
  [/الخلاصة الذهبية/g, 'الخُلَاصَةُ الذَّهَبِيَّةُ'],
  [/النقاط الذهبية/g, 'النِّقَاطُ الذَّهَبِيَّةُ'],
  [/النصيحة الذهبية/g, 'النَّصِيحَةُ الذَّهَبِيَّةُ'],
  [/أهم النقاط/g, 'أَهَمُّ النِّقَاطِ'],
  [/الإجابة الصحيحة هي/g, 'الإِجَابَةُ الصَّحِيحَةُ هِيَ'],
  [/الجواب الصحيح هو/g, 'الجَوَابُ الصَّحِيحُ هُوَ'],
  [/التوضيح العلمي/g, 'التَّوْضِيحُ العِلْمِيُّ'],
  [/الفكرة الأساسية/g, 'الفِكْرَةُ الأَسَاسِيَّةُ'],
  [/الفكرة الرئيسية/g, 'الفِكْرَةُ الرَّئِيسِيَّةُ'],
  [/البناء الضوئي/g, 'البِنَاءِ الضَّوْئِيِّ'],
  [/النباتات الخضراء/g, 'النَّبَاتَاتِ الخَضْرَاءِ'],
  [/ثنائي أوكسيد الكربون/g, 'ثُنَائِي أُوكْسِيدِ الكَرْبُونِ'],
  [/غاز الأوكسجين/g, 'غَازِ الأُوكْسِجِينِ'],
  [/ضوء الشمس/g, 'ضَوْءِ الشَّمْسِ'],
  [/الطاقة الشمسية/g, 'الطَّاقَةِ الشَّمْسِيَّةِ'],
  [/الكلوروفيل/g, 'الكُلُورُوفِيل'],
  [/اليخضور/g, 'اليَخْضُورِ'],
  [/سكر الجلوكوز/g, 'سُكَّرِ الجُلُوكُوزِ'],
  [/الكائنات الحية/g, 'الكَائِنَاتُ الحَيَّةُ'],
  [/الأعداد العشرية/g, 'الأَعْدَادِ العَشْرِيَّةِ'],
  [/الفاصلة العشرية/g, 'الفَاصِلَةِ العَشْرِيَّةِ'],
  [/الكسور العشرية/g, 'الكُسُورِ العَشْرِيَّةِ'],
  [/المبتدأ والخبر/g, 'المُبْتَدَأِ وَالخَبَرِ'],
  [/الجملة الاسمية/g, 'الجُمْلَةِ الاِسْمِيَّةِ'],
  [/الجملة الفعلية/g, 'الجُمْلَةِ الفِعْلِيَّةِ'],
  [/امتحان سريع/g, 'امْتِحَانٍ سَرِيعٍ'],
  [/تحدي الأصدقاء/g, 'تَحَدِّي الأَصْدِقَاءِ'],
  [/سؤال ممتاز/g, 'سُؤَالٌ مُمْتَازٌ'],
  [/أحسنت/g, 'أَحْسَنْتَ'],
  [/تخيّل معي/g, 'تَخَيَّلْ مَعِي'],
  [/تخيل معي/g, 'تَخَيَّلْ مَعِي'],
  [/تذكّر دائماً/g, 'تَذَكَّرْ دَائِماً'],
  [/تذكر دائما/g, 'تَذَكَّرْ دَائِماً'],
  [/هيا نعود إلى درسنا اليوم/g, 'هَيَّا نَعُودُ إِلَى دَرْسِنَا اليَوْمَ'],
  [/بماذا تحب أن نبدأ/g, 'بِمَاذَا تُحِبُّ أَنْ نَبْدَأَ'],
  [/هل تحب أن/g, 'هَلْ تُحِبُّ أَنْ'],
  [/إذا كنت ترغب في/g, 'إِذَا كُنْتَ تَرْغَبُ فِي'],
  [/أخبرني فوراً/g, 'أَخْبِرْنِي فَوْراً'],
];

function vocalizeArabicForFushaSpeech(text) {
  let out = text;
  for (const [pattern, replacement] of FUSHA_PHRASE_VOCALIZATIONS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function cleanTextForArabicSpeech(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  const stripped = rawText
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
    .replace(/[\u2190-\u21FF\u2300-\u27BF\u2B00-\u2BFF\uFE00-\uFE0F\u200D\u20E3]/g, '')
    .replace(/[*#`_~•▪▫|<>«»[\]{}()—–\-+=^/\\"]/g, ' ')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/(?:\.\s*){2,}/g, '. ')
    .replace(/(?:\s*،\s*)+/g, '، ')
    .replace(/\s+/g, ' ')
    .trim();

  return vocalizeArabicForFushaSpeech(stripped);
}

export function splitTextIntoSpeechSegments(rawText) {
  const clean = cleanTextForArabicSpeech(rawText);
  if (!clean) return [];
  if (clean.length <= 150) return [clean];

  const rawSentences = clean
    .split(/([.؟!])\s+/)
    .reduce((acc, part, idx) => {
      if (idx % 2 === 0) {
        if (part.trim()) acc.push(part.trim());
      } else if (acc.length > 0) {
        acc[acc.length - 1] += part;
      }
      return acc;
    }, []);

  if (rawSentences.length <= 1) {
    const parts = clean
      .split('،')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length <= 1) return [clean];
    const segments = [];
    let current = '';
    for (const p of parts) {
      const maxLen = segments.length === 0 ? 115 : 230;
      if (current && current.length + p.length + 2 > maxLen) {
        segments.push(current);
        current = p;
      } else {
        current = current ? `${current}، ${p}` : p;
      }
    }
    if (current) segments.push(current);
    return segments;
  }

  const segments = [];
  let current = '';
  for (const sent of rawSentences) {
    const maxLen = segments.length === 0 ? 120 : 250;
    if (current && current.length + sent.length + 1 > maxLen) {
      segments.push(current);
      current = sent;
    } else {
      current = current ? `${current} ${sent}` : sent;
    }
  }
  if (current) segments.push(current);
  return segments;
}

const ttsFileCache = new Map();
const ttsInFlightMap = new Map();

export async function generateGeminiArabicSpeechFileUri(
  rawText,
  voiceGender = 'male',
  voiceQuality = 'pro'
) {
  const cleanText = cleanTextForArabicSpeech(rawText);
  if (!cleanText) return null;
  const genderKey = voiceGender === 'female' ? 'female' : 'male';
  const qualityKey = voiceQuality === 'flash' ? 'flash' : 'pro';
  const cacheKey = `${qualityKey}::${genderKey}::${cleanText}`;

  if (ttsFileCache.has(cacheKey)) {
    return ttsFileCache.get(cacheKey);
  }
  if (ttsInFlightMap.has(cacheKey)) {
    return ttsInFlightMap.get(cacheKey);
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  // صوت معلم = Orus، صوت معلمة = Aoede
  const geminiVoiceName = genderKey === 'female' ? 'Aoede' : 'Orus';
  const teacherRoleTitle =
    genderKey === 'female'
      ? 'معلمة عربية محبوبة بصوت استوديو نقي ودافئ ومشجع للأطفال'
      : 'معلم عربي محبوب بصوت استوديو نقي ودافئ ومشجع للأطفال';

  // مستويان للمحاكي الصوتي: فائق Pro (الأعلى جودة استوديو افتراضياً) وسريع Flash
  const ttsModels =
    qualityKey === 'flash'
      ? [
          'gemini-2.5-flash-preview-tts',
          'gemini-3.1-flash-tts-preview',
          'gemini-2.5-pro-preview-tts',
        ]
      : [
          'gemini-2.5-pro-preview-tts',
          'gemini-3.1-flash-tts-preview',
          'gemini-2.5-flash-preview-tts',
        ];

  const narrationInstruction =
    qualityKey === 'pro'
      ? `أنت ${teacherRoleTitle}. اقرأ النص التعليمي التالي بأعلى جودة إذاعية واستوديو باللغة العربية الفصحى السليمة والنقية تماماً، بنبرة تعليمية حنونة وواضحة ومخارج حروف متقنة وتنغيم طبيعي مريح ومشوق للطلاب، وخالٍ تماماً من اللهجة المصرية أو أي لهجة عامية:\n${cleanText}`
      : `اقرأ النص التعليمي التالي باللغة العربية الفصحى السليمة والواضحة بنبرة معلم لطيف خالية تماماً من العامية:\n${cleanText}`;

  const taskPromise = (async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      for (const model of ttsModels) {
        try {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      {
                        text: narrationInstruction,
                      },
                    ],
                  },
                ],
                generationConfig: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: {
                        voiceName: geminiVoiceName,
                      },
                    },
                  },
                },
              }),
            }
          );

          if (response.status === 429 || response.status === 503) {
            await new Promise((r) => setTimeout(r, 700));
            continue;
          }

          if (response.ok) {
            const data = await response.json();
            const inlineData =
              data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
            if (inlineData?.data) {
              const mime = (inlineData.mimeType || '').toLowerCase();
              let fileBytes;
              let ext = 'wav';

              if (mime.includes('mp3') || mime.includes('mpeg')) {
                ext = 'mp3';
                fileBytes = base64ToUint8Array(inlineData.data);
              } else if (mime.includes('wav')) {
                ext = 'wav';
                fileBytes = base64ToUint8Array(inlineData.data);
              } else {
                const rateMatch = mime.match(/rate=(\d+)/);
                const rate = rateMatch ? Number(rateMatch[1]) : 24000;
                ext = 'wav';
                fileBytes = pcm16Base64ToWavBytes(inlineData.data, rate);
              }

              const outFile = new File(
                Paths.cache,
                `tts_${qualityKey}_${genderKey}_${hashString(cleanText)}.${ext}`
              );
              await outFile.write(fileBytes);
              ttsFileCache.set(cacheKey, outFile.uri);
              return outFile.uri;
            }
          }
        } catch (e) {
          console.warn('Gemini Native TTS error:', e);
        }
      }
    }
    return null;
  })();

  ttsInFlightMap.set(cacheKey, taskPromise);
  try {
    return await taskPromise;
  } finally {
    ttsInFlightMap.delete(cacheKey);
  }
}

export async function prefetchGeminiSpeechSegments(
  rawText,
  voiceGender = 'male',
  voiceQuality = 'pro'
) {
  const segments = splitTextIntoSpeechSegments(rawText);
  if (segments.length === 0) return;
  await generateGeminiArabicSpeechFileUri(segments[0], voiceGender, voiceQuality);
  if (segments.length > 1) {
    generateGeminiArabicSpeechFileUri(
      segments[1],
      voiceGender,
      voiceQuality
    ).catch(() => {});
  }
}

// حفظ أي Data URL (صوت أستاذ أو PDF) في مجلد الكاش كملف أصلي للتشغيل أو المعاينة
export async function writeDataUrlToCacheFile(dataUrl, filenamePrefix = 'media') {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  if (dataUrl.startsWith('file://') || dataUrl.startsWith('http')) {
    return dataUrl;
  }
  const commaIdx = dataUrl.indexOf('base64,');
  if (commaIdx === -1) return null;

  const header = dataUrl.slice(0, commaIdx).toLowerCase();
  const base64 = dataUrl.slice(commaIdx + 7);
  let ext = 'bin';
  if (header.includes('pdf')) ext = 'pdf';
  else if (header.includes('mp4') || header.includes('m4a')) ext = 'm4a';
  else if (header.includes('mpeg') || header.includes('mp3')) ext = 'mp3';
  else if (header.includes('wav')) ext = 'wav';
  else if (header.includes('ogg')) ext = 'ogg';
  else if (header.includes('webm')) ext = 'webm';
  else if (header.includes('png')) ext = 'png';
  else if (header.includes('jpeg') || header.includes('jpg')) ext = 'jpg';

  const bytes = base64ToUint8Array(base64);
  const outFile = new File(
    Paths.cache,
    `${filenamePrefix}_${hashString(base64.slice(0, 120) + base64.length)}.${ext}`
  );
  await outFile.write(bytes);
  return outFile.uri;
}

// ============================================================================
// مشغّل الصوت الأصلي الموحد (يدير Gemini TTS المتقطع + تسجيل الأستاذ + expo-speech)
// ============================================================================

let activePlayer = null;
let activePlaybackToken = 0;

export function stopAllAudioAndSpeech() {
  activePlaybackToken += 1;
  try {
    Speech.stop();
  } catch {
    // ignore
  }
  if (activePlayer) {
    try {
      activePlayer.pause();
      activePlayer.remove();
    } catch {
      // ignore
    }
    activePlayer = null;
  }
}

function playSingleAudioUri(uri, token) {
  return new Promise(async (resolve) => {
    if (token !== activePlaybackToken) {
      resolve(false);
      return;
    }
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
    } catch {
      // ignore
    }
    if (token !== activePlaybackToken) {
      resolve(false);
      return;
    }

    if (activePlayer) {
      try {
        activePlayer.pause();
        activePlayer.remove();
      } catch {
        // ignore
      }
      activePlayer = null;
    }

    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };

    try {
      const player = createAudioPlayer({ uri });
      activePlayer = player;
      const sub = player.addListener('playbackStatusUpdate', (status) => {
        if (token !== activePlaybackToken) {
          sub?.remove?.();
          finish(false);
          return;
        }
        if (status?.didJustFinish) {
          sub?.remove?.();
          try {
            player.remove();
          } catch {
            // ignore
          }
          if (activePlayer === player) activePlayer = null;
          finish(true);
        }
      });
      player.play();

      // حماية من عدم وصول حدث النهاية في بعض الأجهزة
      setTimeout(() => {
        if (!settled) {
          if (token !== activePlaybackToken || !player.playing) {
            sub?.remove?.();
            finish(true);
          }
        }
      }, 65000);
    } catch (err) {
      console.warn('Native audio play error:', err);
      finish(false);
    }
  });
}

export async function playRawAudioSource(sourceDataUrlOrUri, { onFinish } = {}) {
  stopAllAudioAndSpeech();
  const token = activePlaybackToken;
  try {
    const uri = await writeDataUrlToCacheFile(sourceDataUrlOrUri, 'teacher_audio');
    if (!uri || token !== activePlaybackToken) {
      onFinish?.();
      return false;
    }
    const ok = await playSingleAudioUri(uri, token);
    if (token === activePlaybackToken) {
      onFinish?.();
    }
    return ok;
  } catch {
    if (token === activePlaybackToken) onFinish?.();
    return false;
  }
}

export async function speakMessageWithGeminiFusha(
  rawText,
  { voiceGender = 'male', voiceQuality = 'pro', onStartPlaying, onFinish } = {}
) {
  stopAllAudioAndSpeech();
  const token = activePlaybackToken;
  const segments = splitTextIntoSpeechSegments(rawText);

  if (segments.length === 0) {
    onFinish?.();
    return;
  }

  let playedAnyGemini = false;
  let nextPromise = generateGeminiArabicSpeechFileUri(
    segments[0],
    voiceGender,
    voiceQuality
  );

  for (let i = 0; i < segments.length; i++) {
    if (token !== activePlaybackToken) return;

    const currentUri = await nextPromise;
    if (token !== activePlaybackToken) return;

    if (i + 1 < segments.length) {
      nextPromise = generateGeminiArabicSpeechFileUri(
        segments[i + 1],
        voiceGender,
        voiceQuality
      );
    }

    if (currentUri) {
      if (!playedAnyGemini) {
        playedAnyGemini = true;
        onStartPlaying?.();
      }
      const ok = await playSingleAudioUri(currentUri, token);
      if (token !== activePlaybackToken) return;
      if (!ok) break;
    } else {
      // بديل النطق الأصلي للجهاز (expo-speech) باللغة العربية الفصحى عند عدم وجود مفتاح Gemini
      if (!playedAnyGemini) {
        playedAnyGemini = true;
        onStartPlaying?.();
      }
      await new Promise((resolve) => {
        Speech.speak(segments[i], {
          language: 'ar-SA',
          pitch: voiceGender === 'female' ? 1.12 : 0.94,
          rate: 0.92,
          onDone: resolve,
          onStopped: resolve,
          onError: resolve,
        });
      });
      if (token !== activePlaybackToken) return;
    }
  }

  if (token === activePlaybackToken) {
    onFinish?.();
  }
}
