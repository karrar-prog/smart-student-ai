// ============================================================================
// نظام الألوان والخطوط والسمات الأصلي لتطبيق مساعد الطالب الذكي (Expo Native)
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
  // نضع سقفاً ذكياً للخطوط الكبيرة جداً كي لا تتكسر المسافات أو العناوين على الشاشات الصغيرة
  const maxAllowed = baseSize >= 20 ? baseSize * 1.16 : baseSize * 1.22;
  const minAllowed = Math.max(9, baseSize * 0.8);
  return Math.round(Math.max(minAllowed, Math.min(maxAllowed, scaled)) * 10) / 10;
}

export const COLOR_THEMES = {
  indigo: {
    primary: '#6366f1',
    secondary: '#9333ea',
    softBg: 'rgba(99, 102, 241, 0.14)',
    swatch: '#6366f1',
    label: 'بنفسجي',
  },
  emerald: {
    primary: '#10b981',
    secondary: '#0d9488',
    softBg: 'rgba(16, 185, 129, 0.14)',
    swatch: '#10b981',
    label: 'أخضر',
  },
  sky: {
    primary: '#0ea5e9',
    secondary: '#2563eb',
    softBg: 'rgba(14, 165, 233, 0.14)',
    swatch: '#0ea5e9',
    label: 'أزرق',
  },
  amber: {
    primary: '#f59e0b',
    secondary: '#ea580c',
    softBg: 'rgba(245, 158, 11, 0.14)',
    swatch: '#f59e0b',
    label: 'ذهبي',
  },
  rose: {
    primary: '#f43f5e',
    secondary: '#db2777',
    softBg: 'rgba(244, 63, 94, 0.14)',
    swatch: '#f43f5e',
    label: 'أحمر وردي',
  },
  pink: {
    primary: '#f472b6',
    secondary: '#d946ef',
    softBg: 'rgba(244, 114, 182, 0.14)',
    swatch: '#f472b6',
    label: 'وردي',
  },
  lightBrown: {
    primary: '#C89F72',
    secondary: '#A67B51',
    softBg: 'rgba(200, 159, 114, 0.16)',
    swatch: '#C89F72',
    label: 'بني فاتح',
  },
};

export function getThemePalette(theme = 'dark') {
  const isLight = theme === 'light';
  if (isLight) {
    return {
      isLight: true,
      bg: '#f1f5f9',
      bgElevated: '#ffffff',
      bgCard: '#ffffff',
      bgCardAlt: '#f8fafc',
      bgMuted: '#e2e8f0',
      bgInput: '#f8fafc',
      bgOverlay: 'rgba(15, 23, 42, 0.52)',
      border: '#e2e8f0',
      borderStrong: '#cbd5e1',
      text: '#0f172a',
      textSecondary: '#475569',
      textMuted: '#64748b',
      headerBg: '#ffffff',
      tabBarBg: '#ffffff',
      // لون رمادي فاتح داكن قليلاً لتمييز الطالب الحالي في الوضع الصباحي (بطلب المستخدم)
      highlightCardBg: '#dce3ec',
      highlightCardBorder: '#94a3b8',
      bubbleAiBg: '#ffffff',
      bubbleAiBorder: '#e2e8f0',
      bubbleUserBg: '#4f46e5',
      accentIndigo: '#4f46e5',
      accentPurple: '#7c3aed',
      accentEmerald: '#059669',
      accentAmber: '#d97706',
      accentRose: '#e11d48',
      accentSky: '#0284c7',
      accentPink: '#db2777',
      badgeAmberBg: '#fef3c7',
      badgeAmberText: '#b45309',
      badgeEmeraldBg: '#d1fae5',
      badgeEmeraldText: '#047857',
      badgeIndigoBg: '#e0e7ff',
      badgeIndigoText: '#4338ca',
      badgeRoseBg: '#ffe4e6',
      badgeRoseText: '#be123c',
      badgePinkBg: '#fce7f3',
      badgePinkText: '#be185d',
      badgeSkyBg: '#e0f2fe',
      badgeSkyText: '#0369a1',
    };
  }

  return {
    isLight: false,
    bg: '#020617',
    bgElevated: '#0f172a',
    bgCard: '#0f172a',
    bgCardAlt: '#1e293b',
    bgMuted: '#1e293b',
    bgInput: '#1e293b',
    bgOverlay: 'rgba(2, 6, 23, 0.78)',
    border: '#1e293b',
    borderStrong: '#334155',
    text: '#f8fafc',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
    headerBg: '#0b1224',
    tabBarBg: '#0b1224',
    highlightCardBg: 'rgba(79, 70, 229, 0.22)',
    highlightCardBorder: 'rgba(129, 140, 248, 0.5)',
    bubbleAiBg: '#0f172a',
    bubbleAiBorder: '#1e293b',
    bubbleUserBg: '#4f46e5',
    accentIndigo: '#6366f1',
    accentPurple: '#9333ea',
    accentEmerald: '#10b981',
    accentAmber: '#f59e0b',
    accentRose: '#f43f5e',
    accentSky: '#38bdf8',
    accentPink: '#f472b6',
    badgeAmberBg: 'rgba(245, 158, 11, 0.16)',
    badgeAmberText: '#fbbf24',
    badgeEmeraldBg: 'rgba(16, 185, 129, 0.16)',
    badgeEmeraldText: '#34d399',
    badgeIndigoBg: 'rgba(99, 102, 241, 0.2)',
    badgeIndigoText: '#a5b4fc',
    badgeRoseBg: 'rgba(244, 63, 94, 0.16)',
    badgeRoseText: '#fda4af',
    badgePinkBg: 'rgba(236, 72, 153, 0.18)',
    badgePinkText: '#f9a8d4',
    badgeSkyBg: 'rgba(14, 165, 233, 0.18)',
    badgeSkyText: '#7dd3fc',
  };
}
