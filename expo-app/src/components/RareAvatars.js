import React, { useId } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Circle,
  Ellipse,
  Path,
  Polygon,
} from 'react-native-svg';

// نفس مولد SVG المعتمد على الويب لضمان التزامن 100% بين الويب وتطبيق أندرويد وآيفون عبر Firestore
export function buildAnimeCharacterAvatar({
  bg1,
  bg2,
  hair,
  hairShadow,
  skin = '#ffe1cf',
  eye,
  outfit,
  accent,
  accessory = 'none',
  mask = false,
  aura = false,
}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
        <linearGradient id="hairG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${hair}"/>
          <stop offset="100%" stop-color="${hairShadow}"/>
        </linearGradient>
        <linearGradient id="eyeG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${eye}"/>
          <stop offset="100%" stop-color="#0f172a"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="28" fill="url(#bg)"/>
      ${
        aura
          ? `<circle cx="60" cy="60" r="52" fill="none" stroke="${accent}" stroke-width="2.5" stroke-dasharray="6 5" opacity="0.75"/>
             <circle cx="60" cy="60" r="44" fill="${accent}" opacity="0.16"/>
             <path d="M18 28 L22 20 L26 28 L18 24 L26 24 Z" fill="#ffffff" opacity="0.9"/>
             <path d="M96 26 L100 18 L104 26 L96 22 L104 22 Z" fill="#ffffff" opacity="0.9"/>
             <circle cx="20" cy="86" r="2.5" fill="${accent}" opacity="0.8"/>
             <circle cx="102" cy="82" r="2.5" fill="${accent}" opacity="0.8"/>`
          : `<circle cx="22" cy="26" r="2" fill="#ffffff" opacity="0.5"/>
             <circle cx="98" cy="30" r="2.2" fill="${accent}" opacity="0.65"/>`
      }
      <!-- الشعر الخلفي بطبقات الأنمي -->
      <path d="M14 68 L6 42 L26 42 L16 18 L42 28 L60 6 L78 28 L104 18 L94 42 L114 42 L106 68 L96 92 L24 92 Z" fill="${hairShadow}"/>
      <path d="M18 65 L12 42 L30 43 L22 22 L45 30 L60 11 L75 30 L98 22 L90 43 L108 42 L102 65 Z" fill="url(#hairG)"/>
      <!-- العباءة والدرع القتالي -->
      <path d="M18 120 C22 92 38 84 60 84 C82 84 98 92 102 120 Z" fill="${outfit}" stroke="${accent}" stroke-width="1.8"/>
      <path d="M36 87 L60 112 L84 87" fill="#0f172a" stroke="${accent}" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="60,95 66,103 60,111 54,103" fill="${accent}"/>
      <!-- الأذنان والرقبة والوجه -->
      <ellipse cx="33" cy="58" rx="4.5" ry="7" fill="${skin}"/>
      <ellipse cx="87" cy="58" rx="4.5" ry="7" fill="${skin}"/>
      <rect x="51" y="75" width="18" height="16" rx="7" fill="#f3cbb6"/>
      <path d="M34 45 C34 27 86 27 86 45 C86 68 74 83 60 83 C46 83 34 68 34 45 Z" fill="${skin}"/>
      <!-- تظليل الوجه وخدود الأنمي -->
      <ellipse cx="43" cy="64" rx="5" ry="2.4" fill="#fb7185" opacity="0.35"/>
      <ellipse cx="77" cy="64" rx="5" ry="2.4" fill="#fb7185" opacity="0.35"/>
      <!-- عيون الأنمي الاحترافية -->
      ${
        accessory === 'visor'
          ? `<path d="M35 48 L85 48 L81 61 L60 58 L39 61 Z" fill="${accent}" stroke="#ffffff" stroke-width="1.8"/>
             <path d="M41 52 L57 52" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>`
          : `<path d="M38 51 Q47 47 55 52" fill="none" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
             <path d="M65 52 Q73 47 82 51" fill="none" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
             <ellipse cx="47" cy="57" rx="6.8" ry="7.8" fill="#0f172a"/>
             <ellipse cx="73" cy="57" rx="6.8" ry="7.8" fill="#0f172a"/>
             <ellipse cx="47" cy="58" rx="5" ry="5.8" fill="url(#eyeG)"/>
             <ellipse cx="73" cy="58" rx="5" ry="5.8" fill="url(#eyeG)"/>
             <circle cx="47" cy="58" r="2.3" fill="#0f172a"/>
             <circle cx="73" cy="58" r="2.3" fill="#0f172a"/>
             <circle cx="44.5" cy="54" r="2.4" fill="#ffffff"/>
             <circle cx="70.5" cy="54" r="2.4" fill="#ffffff"/>
             <circle cx="49.5" cy="60.5" r="1.3" fill="#ffffff"/>
             <circle cx="75.5" cy="60.5" r="1.3" fill="#ffffff"/>
             <path d="M38 45 Q47 42 55 46" fill="none" stroke="${hairShadow}" stroke-width="2.6" stroke-linecap="round"/>
             <path d="M65 46 Q73 42 82 45" fill="none" stroke="${hairShadow}" stroke-width="2.6" stroke-linecap="round"/>`
      }
      <!-- الأنف والفم أو القناع -->
      <path d="M59 62 L61 64" stroke="#d99b82" stroke-width="1.8" stroke-linecap="round"/>
      ${
        mask
          ? `<path d="M35 62 Q60 57 85 62 C83 76 72 84 60 84 C48 84 37 76 35 62 Z" fill="#0f172a" stroke="${accent}" stroke-width="1.8"/>
             <path d="M45 70 L55 72 M75 70 L65 72" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>`
          : `<path d="M53 71 Q60 76 67 70" fill="none" stroke="#9f1239" stroke-width="2.5" stroke-linecap="round"/>
             <path d="M56 72 Q60 74 64 71.5" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>`
      }
      <!-- خصلات الشعر الأمامية ولمعة الشعر -->
      <path d="M30 48 L38 26 L46 47 L54 27 L60 49 L67 27 L75 47 L82 26 L90 48 C82 32 38 32 30 48 Z" fill="url(#hairG)"/>
      <path d="M40 28 Q60 22 80 28" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.45"/>
      <!-- الإكسسوارات العلوية -->
      ${
        accessory === 'headband'
          ? `<rect x="33" y="33" width="54" height="9.5" rx="4.5" fill="${accent}" stroke="#0f172a" stroke-width="1.2"/>
             <rect x="47" y="34.8" width="26" height="6" rx="2.5" fill="#f8fafc"/>
             <path d="M56 37.8 L64 37.8 M60 35.8 L60 39.8" stroke="#0f172a" stroke-width="1.5" stroke-linecap="round"/>`
          : accessory === 'crown'
          ? `<path d="M36 31 L43 13 L53 24 L60 9 L67 24 L77 13 L84 31 Z" fill="${accent}" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/>
             <circle cx="60" cy="22" r="3" fill="#ef4444"/>`
          : accessory === 'horns'
          ? `<path d="M34 32 Q18 12 35 6 Q40 20 45 28 Z" fill="${accent}" stroke="#ffffff" stroke-width="1.2"/>
             <path d="M86 32 Q102 12 85 6 Q80 20 75 28 Z" fill="${accent}" stroke="#ffffff" stroke-width="1.2"/>`
          : accessory === 'halo'
          ? `<ellipse cx="60" cy="13" rx="24" ry="5.5" fill="none" stroke="${accent}" stroke-width="3.5"/>
             <ellipse cx="60" cy="13" rx="24" ry="5.5" fill="none" stroke="#ffffff" stroke-width="1.2"/>`
          : ''
      }
    </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const RAW_1000 = [
  {
    id: 'char_shinobi',
    name: 'نينجا اللهب',
    cost: 1000,
    cfg: {
      bg1: '#7f1d1d',
      bg2: '#ea580c',
      hair: '#1e293b',
      hairShadow: '#0f172a',
      eye: '#ef4444',
      outfit: '#0f172a',
      accent: '#ef4444',
      accessory: 'headband',
    },
  },
  {
    id: 'char_thunder',
    name: 'بطل البرق',
    cost: 1000,
    cfg: {
      bg1: '#1e3a8a',
      bg2: '#0284c7',
      hair: '#facc15',
      hairShadow: '#ca8a04',
      eye: '#38bdf8',
      outfit: '#1e40af',
      accent: '#facc15',
      accessory: 'headband',
    },
  },
  {
    id: 'char_shadow',
    name: 'صائد الظلال',
    cost: 1000,
    cfg: {
      bg1: '#311042',
      bg2: '#4c1d95',
      hair: '#e2e8f0',
      hairShadow: '#94a3b8',
      eye: '#a855f7',
      outfit: '#1e1b4b',
      accent: '#c084fc',
      accessory: 'none',
      mask: true,
    },
  },
  {
    id: 'char_sakura',
    name: 'محاربة الساكورا',
    cost: 1000,
    cfg: {
      bg1: '#831843',
      bg2: '#ec4899',
      hair: '#f472b6',
      hairShadow: '#db2777',
      eye: '#10b981',
      outfit: '#881337',
      accent: '#fde047',
      accessory: 'crown',
    },
  },
  {
    id: 'char_cyber',
    name: 'ساموراي السايبر',
    cost: 1000,
    cfg: {
      bg1: '#0f172a',
      bg2: '#0d9488',
      hair: '#38bdf8',
      hairShadow: '#0284c7',
      eye: '#2dd4bf',
      outfit: '#111827',
      accent: '#2dd4bf',
      accessory: 'visor',
      mask: true,
    },
  },
  {
    id: 'char_frost',
    name: 'أمير الجليد',
    cost: 1000,
    cfg: {
      bg1: '#0c4a6e',
      bg2: '#38bdf8',
      hair: '#f8fafc',
      hairShadow: '#bae6fd',
      eye: '#0284c7',
      outfit: '#0369a1',
      accent: '#7dd3fc',
      accessory: 'crown',
    },
  },
];

const RAW_2000 = [
  {
    id: 'char_dragon_king',
    name: 'إمبراطور التنين',
    cost: 2000,
    cfg: {
      bg1: '#450a0a',
      bg2: '#d97706',
      hair: '#fef08a',
      hairShadow: '#eab308',
      eye: '#f97316',
      outfit: '#7c2d12',
      accent: '#fbbf24',
      accessory: 'horns',
      aura: true,
    },
  },
  {
    id: 'char_cosmic',
    name: 'حارس المجرة',
    cost: 2000,
    cfg: {
      bg1: '#1e1b4b',
      bg2: '#7e22ce',
      hair: '#c084fc',
      hairShadow: '#7e22ce',
      eye: '#38bdf8',
      outfit: '#312e81',
      accent: '#f472b6',
      accessory: 'halo',
      aura: true,
    },
  },
  {
    id: 'char_mecha',
    name: 'قائد الميكا الخارق',
    cost: 2000,
    cfg: {
      bg1: '#111827',
      bg2: '#b45309',
      hair: '#ef4444',
      hairShadow: '#991b1b',
      eye: '#fbbf24',
      outfit: '#1f2937',
      accent: '#fbbf24',
      accessory: 'visor',
      mask: true,
      aura: true,
    },
  },
  {
    id: 'char_phoenix',
    name: 'أسطورة العنقاء',
    cost: 2000,
    cfg: {
      bg1: '#7c2d12',
      bg2: '#ef4444',
      hair: '#fb923c',
      hairShadow: '#c2410c',
      eye: '#fde047',
      outfit: '#881337',
      accent: '#fde047',
      accessory: 'crown',
      aura: true,
    },
  },
  {
    id: 'char_void',
    name: 'حكيم الأبعاد',
    cost: 2000,
    cfg: {
      bg1: '#022c22',
      bg2: '#10b981',
      hair: '#ecfdf5',
      hairShadow: '#6ee7b7',
      eye: '#10b981',
      outfit: '#064e3b',
      accent: '#34d399',
      accessory: 'horns',
      mask: true,
      aura: true,
    },
  },
  {
    id: 'char_titan',
    name: 'البطل الأسطوري',
    cost: 2000,
    cfg: {
      bg1: '#172554',
      bg2: '#4f46e5',
      hair: '#fde047',
      hairShadow: '#ca8a04',
      eye: '#60a5fa',
      outfit: '#1e1b4b',
      accent: '#38bdf8',
      accessory: 'crown',
      aura: true,
    },
  },
];

export const RARE_AVATARS_1000 = RAW_1000.map((item) => ({
  ...item,
  avatar: buildAnimeCharacterAvatar(item.cfg),
}));

export const RARE_AVATARS_2000 = RAW_2000.map((item) => ({
  ...item,
  avatar: buildAnimeCharacterAvatar(item.cfg),
}));

export const ALL_RARE_AVATARS = [...RARE_AVATARS_1000, ...RARE_AVATARS_2000];

export const REGULAR_AVATAR_OPTIONS = [
  '👨‍🎓',
  '👩‍🎓',
  '🧑‍💻',
  '🦸‍♂️',
  '🦸‍♀️',
  '🥷',
  '🧙‍♂️',
  '🦊',
  '🦁',
  '🐼',
  '🚀',
  '⭐',
  '👑',
  '🤖',
];

// مطابقة ذكية لأي شخصية نادرة سواء تم حفظها من الويب (data:image/svg+xml) أو من التطبيق الأصلي
export function findRareAvatarMatch(avatarValue) {
  if (!avatarValue || typeof avatarValue !== 'string') return null;
  const exact = ALL_RARE_AVATARS.find(
    (item) => item.id === avatarValue || item.avatar === avatarValue
  );
  if (exact) return exact;

  if (avatarValue.startsWith('data:image/svg+xml')) {
    try {
      const decoded = decodeURIComponent(avatarValue);
      const matched = ALL_RARE_AVATARS.find(
        (item) =>
          decoded.includes(item.cfg.bg1) &&
          decoded.includes(item.cfg.bg2) &&
          decoded.includes(item.cfg.hair) &&
          decoded.includes(item.cfg.accent)
      );
      if (matched) return matched;
    } catch {
      // ignore
    }
  }
  return null;
}

export function isAvatarUnlocked(unlockedAvatars = [], rareItem) {
  if (!Array.isArray(unlockedAvatars) || !rareItem) return false;
  return unlockedAvatars.some((entry) => {
    if (entry === rareItem.id || entry === rareItem.avatar) return true;
    const matched = findRareAvatarMatch(entry);
    return matched?.id === rareItem.id;
  });
}

export function RareAvatarSvg({ cfg, size = 44 }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `abg_${uid}`;
  const hairId = `ahair_${uid}`;
  const eyeId = `aeye_${uid}`;
  const {
    bg1,
    bg2,
    hair,
    hairShadow,
    skin = '#ffe1cf',
    eye,
    outfit,
    accent,
    accessory = 'none',
    mask = false,
    aura = false,
  } = cfg;

  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <LinearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor={bg1} />
          <Stop offset="100%" stopColor={bg2} />
        </LinearGradient>
        <LinearGradient id={hairId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={hair} />
          <Stop offset="100%" stopColor={hairShadow} />
        </LinearGradient>
        <LinearGradient id={eyeId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={eye} />
          <Stop offset="100%" stopColor="#0f172a" />
        </LinearGradient>
      </Defs>

      <Rect width="120" height="120" rx="28" fill={`url(#${bgId})`} />

      {aura ? (
        <>
          <Circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke={accent}
            strokeWidth="2.5"
            strokeDasharray="6 5"
            opacity={0.75}
          />
          <Circle cx="60" cy="60" r="44" fill={accent} opacity={0.16} />
          <Path
            d="M18 28 L22 20 L26 28 L18 24 L26 24 Z"
            fill="#ffffff"
            opacity={0.9}
          />
          <Path
            d="M96 26 L100 18 L104 26 L96 22 L104 22 Z"
            fill="#ffffff"
            opacity={0.9}
          />
          <Circle cx="20" cy="86" r="2.5" fill={accent} opacity={0.8} />
          <Circle cx="102" cy="82" r="2.5" fill={accent} opacity={0.8} />
        </>
      ) : (
        <>
          <Circle cx="22" cy="26" r="2" fill="#ffffff" opacity={0.5} />
          <Circle cx="98" cy="30" r="2.2" fill={accent} opacity={0.65} />
        </>
      )}

      {/* الشعر الخلفي */}
      <Path
        d="M14 68 L6 42 L26 42 L16 18 L42 28 L60 6 L78 28 L104 18 L94 42 L114 42 L106 68 L96 92 L24 92 Z"
        fill={hairShadow}
      />
      <Path
        d="M18 65 L12 42 L30 43 L22 22 L45 30 L60 11 L75 30 L98 22 L90 43 L108 42 L102 65 Z"
        fill={`url(#${hairId})`}
      />

      {/* العباءة والدرع */}
      <Path
        d="M18 120 C22 92 38 84 60 84 C82 84 98 92 102 120 Z"
        fill={outfit}
        stroke={accent}
        strokeWidth="1.8"
      />
      <Path
        d="M36 87 L60 112 L84 87"
        fill="#0f172a"
        stroke={accent}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <Polygon points="60,95 66,103 60,111 54,103" fill={accent} />

      {/* الأذنان والرقبة والوجه */}
      <Ellipse cx="33" cy="58" rx="4.5" ry="7" fill={skin} />
      <Ellipse cx="87" cy="58" rx="4.5" ry="7" fill={skin} />
      <Rect x="51" y="75" width="18" height="16" rx="7" fill="#f3cbb6" />
      <Path
        d="M34 45 C34 27 86 27 86 45 C86 68 74 83 60 83 C46 83 34 68 34 45 Z"
        fill={skin}
      />

      {/* الخدود */}
      <Ellipse cx="43" cy="64" rx="5" ry="2.4" fill="#fb7185" opacity={0.35} />
      <Ellipse cx="77" cy="64" rx="5" ry="2.4" fill="#fb7185" opacity={0.35} />

      {/* العيون */}
      {accessory === 'visor' ? (
        <>
          <Path
            d="M35 48 L85 48 L81 61 L60 58 L39 61 Z"
            fill={accent}
            stroke="#ffffff"
            strokeWidth="1.8"
          />
          <Path
            d="M41 52 L57 52"
            stroke="#ffffff"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <Path
            d="M38 51 Q47 47 55 52"
            fill="none"
            stroke="#0f172a"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <Path
            d="M65 52 Q73 47 82 51"
            fill="none"
            stroke="#0f172a"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <Ellipse cx="47" cy="57" rx="6.8" ry="7.8" fill="#0f172a" />
          <Ellipse cx="73" cy="57" rx="6.8" ry="7.8" fill="#0f172a" />
          <Ellipse cx="47" cy="58" rx="5" ry="5.8" fill={`url(#${eyeId})`} />
          <Ellipse cx="73" cy="58" rx="5" ry="5.8" fill={`url(#${eyeId})`} />
          <Circle cx="47" cy="58" r="2.3" fill="#0f172a" />
          <Circle cx="73" cy="58" r="2.3" fill="#0f172a" />
          <Circle cx="44.5" cy="54" r="2.4" fill="#ffffff" />
          <Circle cx="70.5" cy="54" r="2.4" fill="#ffffff" />
          <Circle cx="49.5" cy="60.5" r="1.3" fill="#ffffff" />
          <Circle cx="75.5" cy="60.5" r="1.3" fill="#ffffff" />
          <Path
            d="M38 45 Q47 42 55 46"
            fill="none"
            stroke={hairShadow}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <Path
            d="M65 46 Q73 42 82 45"
            fill="none"
            stroke={hairShadow}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      )}

      {/* الأنف والفم أو القناع */}
      <Path
        d="M59 62 L61 64"
        stroke="#d99b82"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {mask ? (
        <>
          <Path
            d="M35 62 Q60 57 85 62 C83 76 72 84 60 84 C48 84 37 76 35 62 Z"
            fill="#0f172a"
            stroke={accent}
            strokeWidth="1.8"
          />
          <Path
            d="M45 70 L55 72 M75 70 L65 72"
            stroke={accent}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <Path
            d="M53 71 Q60 76 67 70"
            fill="none"
            stroke="#9f1239"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <Path
            d="M56 72 Q60 74 64 71.5"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </>
      )}

      {/* الشعر الأمامي */}
      <Path
        d="M30 48 L38 26 L46 47 L54 27 L60 49 L67 27 L75 47 L82 26 L90 48 C82 32 38 32 30 48 Z"
        fill={`url(#${hairId})`}
      />
      <Path
        d="M40 28 Q60 22 80 28"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
        opacity={0.45}
      />

      {/* الإكسسوارات */}
      {accessory === 'headband' && (
        <>
          <Rect
            x="33"
            y="33"
            width="54"
            height="9.5"
            rx="4.5"
            fill={accent}
            stroke="#0f172a"
            strokeWidth="1.2"
          />
          <Rect x="47" y="34.8" width="26" height="6" rx="2.5" fill="#f8fafc" />
          <Path
            d="M56 37.8 L64 37.8 M60 35.8 L60 39.8"
            stroke="#0f172a"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
      {accessory === 'crown' && (
        <>
          <Path
            d="M36 31 L43 13 L53 24 L60 9 L67 24 L77 13 L84 31 Z"
            fill={accent}
            stroke="#ffffff"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <Circle cx="60" cy="22" r="3" fill="#ef4444" />
        </>
      )}
      {accessory === 'horns' && (
        <>
          <Path
            d="M34 32 Q18 12 35 6 Q40 20 45 28 Z"
            fill={accent}
            stroke="#ffffff"
            strokeWidth="1.2"
          />
          <Path
            d="M86 32 Q102 12 85 6 Q80 20 75 28 Z"
            fill={accent}
            stroke="#ffffff"
            strokeWidth="1.2"
          />
        </>
      )}
      {accessory === 'halo' && (
        <>
          <Ellipse
            cx="60"
            cy="13"
            rx="24"
            ry="5.5"
            fill="none"
            stroke={accent}
            strokeWidth="3.5"
          />
          <Ellipse
            cx="60"
            cy="13"
            rx="24"
            ry="5.5"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
        </>
      )}
    </Svg>
  );
}

// مكوّن موحد لعرض أي صورة شخصية (شخصية نادرة فيكتور، صورة من الجهاز، أو إيموجي)
export function AvatarBadge({
  avatar = '👨‍🎓',
  size = 42,
  bgColor = '#6366f1',
  borderRadius,
  style,
}) {
  const radius = borderRadius !== undefined ? borderRadius : Math.round(size * 0.34);
  const rareMatch = findRareAvatarMatch(avatar);

  if (rareMatch) {
    return (
      <View
        style={[
          styles.wrapper,
          { width: size, height: size, borderRadius: radius, overflow: 'hidden' },
          style,
        ]}
      >
        <RareAvatarSvg cfg={rareMatch.cfg} size={size} />
      </View>
    );
  }

  const isRasterImage =
    typeof avatar === 'string' &&
    (avatar.startsWith('data:image/jpeg') ||
      avatar.startsWith('data:image/jpg') ||
      avatar.startsWith('data:image/png') ||
      avatar.startsWith('data:image/webp') ||
      avatar.startsWith('file://') ||
      avatar.startsWith('http://') ||
      avatar.startsWith('https://'));

  if (isRasterImage) {
    return (
      <View
        style={[
          styles.wrapper,
          {
            width: size,
            height: size,
            borderRadius: radius,
            overflow: 'hidden',
            backgroundColor: bgColor,
          },
          style,
        ]}
      >
        <Image
          source={{ uri: avatar }}
          style={{ width: size, height: size }}
          resizeMode="cover"
        />
      </View>
    );
  }

  const displayEmoji =
    typeof avatar === 'string' && avatar.length > 0 && avatar.length <= 8
      ? avatar
      : '👨‍🎓';

  return (
    <View
      style={[
        styles.wrapper,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: bgColor,
        },
        style,
      ]}
    >
      <Text style={{ fontSize: Math.round(size * 0.52) }}>{displayEmoji}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
