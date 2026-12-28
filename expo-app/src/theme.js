// ============================================================================
// نظام الألوان والخطوط والسمات — Apple Minimalism + ألوان مبهجة للأطفال
// ============================================================================

export const DEFAULT_FONT_SCALE = 110;
export const MIN_FONT_SCALE = 80;
export const MAX_FONT_SCALE = 120;

export function clampFontScale(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return DEFAULT_FONT_SCALE;
  return Math.max(MIN_FONT_SCALE, Math.min(MAX_FONT_SCALE, Math.round(num)));
}

// تحجيم ذكي للخط يضمن وضوح القراءة مع الحفاظ على تناسق التصميم وعدم تداخل العناصر عند 120%
export function sf(baseSize, fontScale = DEFAULT_FONT_SCALE) {
  const scale = clampFontScale(fontScale) / 100;
  const scaled = baseSize * scale;
  const maxAllowed = baseSize >= 20 ? baseSize * 1.16 : baseSize * 1.22;
  const minAllowed = Math.max(9, baseSize * 0.8);
  return Math.round(Math.max(minAllowed, Math.min(maxAllowed, scaled)) * 10) / 10;
}

export const COLOR_THEMES = {
  indigo: {
    primary: '#5856D6',
    secondary: '#7C3AED',
    softBg: 'rgba(88, 86, 214, 0.12)',
    swatch: '#5856D6',
    label: 'بنفسجي',
  },
  emerald: {
    primary: '#22C55E',
    secondary: '#10B981',
    softBg: 'rgba(34, 197, 94, 0.12)',
    swatch: '#22C55E',
    label: 'أخضر',
  },
  sky: {
    primary: '#007AFF',
    secondary: '#0EA5E9',
    softBg: 'rgba(0, 122, 255, 0.12)',
    swatch: '#007AFF',
    label: 'أزرق',
  },
  amber: {
    primary: '#FF9500',
    secondary: '#F59E0B',
    softBg: 'rgba(255, 149, 0, 0.13)',
    swatch: '#FF9500',
    label: 'ذهبي',
  },
  rose: {
    primary: '#FF375F',
    secondary: '#F43F5E',
    softBg: 'rgba(255, 55, 95, 0.12)',
    swatch: '#FF375F',
    label: 'أحمر وردي',
  },
  pink: {
    primary: '#EC4899',
    secondary: '#F472B6',
    softBg: 'rgba(236, 72, 153, 0.12)',
    swatch: '#EC4899',
    label: 'وردي',
  },
  lightBrown: {
    primary: '#C89F72',
    secondary: '#A67B51',
    softBg: 'rgba(200, 159, 114, 0.14)',
    swatch: '#C89F72',
    label: 'بني فاتح',
  },
};

// ظلال أبل الناعمة الهادئة للبطاقات
export const APPLE_CARD_SHADOW = {
  shadowColor: '#0F172A',
  shadowOpacity: 0.06,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};

export const APPLE_SOFT_SHADOW = {
  shadowColor: '#0F172A',
  shadowOpacity: 0.04,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
};

export function getThemePalette(theme = 'light') {
  const isLight = theme === 'light';
  if (isLight) {
    return {
      isLight: true,
      // Apple iOS System Grouped Canvas — مشرق، هادئ ونظيف جداً مع ألوان طفولية مبهجة
      bg: '#F4F6FB',
      bgElevated: '#FFFFFF',
      bgCard: '#FFFFFF',
      bgCardAlt: '#F2F4F8',
      bgMuted: '#E9EDF5',
      bgInput: '#F5F7FB',
      bgOverlay: 'rgba(15, 23, 42, 0.44)',
      border: 'rgba(15, 23, 42, 0.07)',
      borderStrong: 'rgba(15, 23, 42, 0.13)',
      text: '#1D1D1F',
      textSecondary: '#4B5563',
      textMuted: '#86868B',
      headerBg: '#FFFFFF',
      tabBarBg: '#FFFFFF',
      // لون رمادي فاتح داكن قليلاً لتمييز الطالب الحالي في الوضع الصباحي (بطلب المستخدم)
      highlightCardBg: '#DCE3EC',
      highlightCardBorder: '#94A3B8',
      bubbleAiBg: '#FFFFFF',
      bubbleAiBorder: 'rgba(88, 86, 214, 0.14)',
      bubbleUserBg: '#007AFF',
      // ألوان أبل المبهجة والمحببة للأطفال
      accentIndigo: '#5856D6',
      accentPurple: '#AF52DE',
      accentEmerald: '#28CD41',
      accentAmber: '#FF9500',
      accentRose: '#FF375F',
      accentSky: '#007AFF',
      accentPink: '#FF2D55',
      badgeAmberBg: '#FFF4E0',
      badgeAmberText: '#C26D00',
      badgeEmeraldBg: '#E6FAEC',
      badgeEmeraldText: '#15803D',
      badgeIndigoBg: '#EEEEFE',
      badgeIndigoText: '#4338CA',
      badgeRoseBg: '#FFE8EE',
      badgeRoseText: '#C81E4B',
      badgePinkBg: '#FCE7F3',
      badgePinkText: '#BE185D',
      badgeSkyBg: '#E5F2FF',
      badgeSkyText: '#0062CC',
      badgePurpleBg: '#F4EBFF',
      badgePurpleText: '#7E22CE',
    };
  }

  return {
    isLight: false,
    // Apple Dark Mode (OLED Calm Charcoal) + ألوان حيوية مبهجة بدون إزعاج بصري
    bg: '#0B0C12',
    bgElevated: '#151722',
    bgCard: '#151722',
    bgCardAlt: '#1E2130',
    bgMuted: '#262A3C',
    bgInput: '#1C1F2E',
    bgOverlay: 'rgba(0, 0, 0, 0.72)',
    border: 'rgba(255, 255, 255, 0.08)',
    borderStrong: 'rgba(255, 255, 255, 0.15)',
    text: '#F5F5F7',
    textSecondary: '#C7CAD6',
    textMuted: '#8E92A4',
    headerBg: '#11131C',
    tabBarBg: '#11131C',
    highlightCardBg: 'rgba(88, 86, 214, 0.22)',
    highlightCardBorder: 'rgba(129, 140, 248, 0.45)',
    bubbleAiBg: '#151722',
    bubbleAiBorder: 'rgba(255, 255, 255, 0.09)',
    bubbleUserBg: '#0A84FF',
    accentIndigo: '#6E6CF5',
    accentPurple: '#BF5AF2',
    accentEmerald: '#30D158',
    accentAmber: '#FF9F0A',
    accentRose: '#FF375F',
    accentSky: '#0A84FF',
    accentPink: '#FF4F8B',
    badgeAmberBg: 'rgba(255, 159, 10, 0.16)',
    badgeAmberText: '#FFB340',
    badgeEmeraldBg: 'rgba(48, 209, 88, 0.16)',
    badgeEmeraldText: '#4CE070',
    badgeIndigoBg: 'rgba(110, 108, 245, 0.18)',
    badgeIndigoText: '#A5A6FF',
    badgeRoseBg: 'rgba(255, 55, 95, 0.16)',
    badgeRoseText: '#FF7A96',
    badgePinkBg: 'rgba(255, 79, 139, 0.18)',
    badgePinkText: '#FF90B8',
    badgeSkyBg: 'rgba(10, 132, 255, 0.18)',
    badgeSkyText: '#64B5FF',
    badgePurpleBg: 'rgba(191, 90, 242, 0.18)',
    badgePurpleText: '#D896FF',
  };
}
