import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Alert,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import * as ImagePicker from 'expo-image-picker';
import {
  AvatarBadge,
  RareAvatarSvg,
  RARE_AVATARS_1000,
  RARE_AVATARS_2000,
  REGULAR_AVATAR_OPTIONS,
  findRareAvatarMatch,
  isAvatarUnlocked,
} from './RareAvatars';
import {
  COLOR_THEMES,
  getThemePalette,
  DEFAULT_FONT_SCALE,
  MIN_FONT_SCALE,
  MAX_FONT_SCALE,
  sf,
} from '../theme';
import {
  purchaseRareAvatar,
  updateStudentProfile,
  updateStudentVoiceGender,
} from '../services/dbService';

export default function StudentSettingsModal({
  visible,
  onClose,
  student,
  theme = 'dark',
  currentFontScale = DEFAULT_FONT_SCALE,
  onApplyFontScale,
}) {
  const C = getThemePalette(theme);

  const [editName, setEditName] = useState(student?.name || '');
  const [editCode, setEditCode] = useState(student?.code || '');
  const [editAvatar, setEditAvatar] = useState(student?.avatar || '👨‍🎓');
  const [editColor, setEditColor] = useState(student?.profileColor || 'indigo');
  const [editVoiceGender, setEditVoiceGender] = useState(
    student?.voiceGender === 'female' ? 'female' : 'male'
  );
  const [draftFontScale, setDraftFontScale] = useState(currentFontScale);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingPurchase, setPendingPurchase] = useState(null);

  useEffect(() => {
    if (visible && student) {
      setEditName(student.name || '');
      setEditCode(student.code || '');
      setEditAvatar(student.avatar || '👨‍🎓');
      setEditColor(student.profileColor || 'indigo');
      setEditVoiceGender(student.voiceGender === 'female' ? 'female' : 'male');
      setDraftFontScale(currentFontScale);
      setStatusMessage('');
      setErrorMsg('');
      setPendingPurchase(null);
    }
  }, [visible, student?.id, currentFontScale]);

  const unlockedAvatars = Array.isArray(student?.unlockedAvatars)
    ? student.unlockedAvatars
    : [];
  const isRareSelected = !!findRareAvatarMatch(editAvatar);

  const handlePickPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('صلاحية الصور', 'يرجى السماح بالوصول لمعرض الصور.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.4,
        base64: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      const uri = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;
      setEditAvatar(uri);
    } catch {
      Alert.alert('خطأ', 'تعذر اختيار الصورة.');
    }
  };

  const handleTapRareAvatar = (item) => {
    setErrorMsg('');
    setStatusMessage('');
    if (isAvatarUnlocked(unlockedAvatars, item)) {
      setEditAvatar(item.avatar);
      setStatusMessage(`✨ تم اختيار شخصية (${item.name})`);
      return;
    }
    const pts = Number(student?.points) || 0;
    if (pts < item.cost) {
      setErrorMsg(
        `🔒 شخصية (${item.name}) مقفولة! تحتاج إلى ${item.cost} نقطة لفتحها (رصيدك الحالي: ${pts} نقطة).`
      );
      return;
    }
    setPendingPurchase(item);
  };

  const confirmPurchaseRare = () => {
    if (!pendingPurchase || !student) return;
    const res = purchaseRareAvatar(
      student.id,
      pendingPurchase.avatar,
      pendingPurchase.cost
    );
    if (res?.error) {
      setErrorMsg(res.error);
      setPendingPurchase(null);
      return;
    }
    setEditAvatar(pendingPurchase.avatar);
    setStatusMessage(
      `🎉 مبروك! تم شراء وفتح شخصية (${pendingPurchase.name}) بنجاح!`
    );
    setPendingPurchase(null);
  };

  const handleSelectVoice = (gender) => {
    setEditVoiceGender(gender);
    if (student?.id) {
      updateStudentVoiceGender(student.id, gender);
    }
  };

  const handleSave = () => {
    if (!student) return;
    setErrorMsg('');
    const res = updateStudentProfile(student.id, {
      name: editName,
      code: editCode,
      avatar: editAvatar,
      profileColor: editColor,
      voiceGender: editVoiceGender,
      fontScale: draftFontScale,
    });
    if (res?.error) {
      setErrorMsg(res.error);
      return;
    }
    onApplyFontScale?.(draftFontScale);
    onClose?.();
  };

  // ملاحظة مهمة بطلب المستخدم: جميع كلمات الإعدادات تبقى ثابتة الحجم، وفقط عبارة "هكذا سوف تظهر الكلمة" يتغير حجمها مع الشريط قبل الحفظ!
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: C.bgOverlay }]}>
        {/* مستطيل قصير قابل للتمرير للأعلى (بطلب المستخدم) */}
        <View
          style={[
            styles.sheet,
            { backgroundColor: C.bgCard, borderColor: C.borderStrong },
          ]}
        >
          {/* رأس نافذة الإعدادات */}
          <View
            style={[styles.header, { borderBottomColor: C.border }]}
          >
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={C.textMuted} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: C.text }]}>
              ⚙️ الإعدادات والملف الشخصي
            </Text>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={true}
            contentContainerStyle={styles.scrollBody}
            keyboardShouldPersistTaps="handled"
          >
            {/* المعاينة الحالية + زر اختيار صورة */}
            <View style={styles.avatarPreviewRow}>
              <TouchableOpacity
                onPress={handlePickPhoto}
                style={[
                  styles.photoBtn,
                  { backgroundColor: C.badgeIndigoBg, borderColor: C.accentIndigo },
                ]}
              >
                <Ionicons name="image-outline" size={16} color={C.badgeIndigoText} />
                <Text
                  style={{
                    color: C.badgeIndigoText,
                    fontSize: 12,
                    fontWeight: '800',
                  }}
                >
                  صورة من الجهاز
                </Text>
              </TouchableOpacity>
              <AvatarBadge
                avatar={editAvatar}
                size={60}
                bgColor={COLOR_THEMES[editColor]?.primary || C.accentIndigo}
                borderRadius={20}
              />
            </View>

            {/* تنبيهات الشراء أو الأخطاء */}
            {!!errorMsg && (
              <View
                style={[
                  styles.noticeBox,
                  { backgroundColor: C.badgeRoseBg, borderColor: C.accentRose },
                ]}
              >
                <Text
                  style={{
                    color: C.badgeRoseText,
                    fontSize: 12,
                    fontWeight: '800',
                    textAlign: 'right',
                  }}
                >
                  {errorMsg}
                </Text>
              </View>
            )}
            {!!statusMessage && (
              <View
                style={[
                  styles.noticeBox,
                  {
                    backgroundColor: C.badgeEmeraldBg,
                    borderColor: C.accentEmerald,
                  },
                ]}
              >
                <Text
                  style={{
                    color: C.badgeEmeraldText,
                    fontSize: 12,
                    fontWeight: '800',
                    textAlign: 'right',
                  }}
                >
                  {statusMessage}
                </Text>
              </View>
            )}

            {/* 1. اختيار الإيموجي العادي */}
            <Text style={[styles.sectionLabel, { color: C.textSecondary }]}>
              اختر صورتك الرمزية
            </Text>
            <View style={styles.emojiGrid}>
              {REGULAR_AVATAR_OPTIONS.map((em) => {
                const selected = editAvatar === em;
                return (
                  <TouchableOpacity
                    key={em}
                    onPress={() => setEditAvatar(em)}
                    style={[
                      styles.emojiBtn,
                      {
                        backgroundColor: selected ? C.accentIndigo : C.bgCardAlt,
                        borderColor: selected ? C.accentIndigo : C.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 20 }}>{em}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 2. الشخصيات النادرة (1000 نقطة) */}
            <Text style={[styles.sectionLabel, { color: C.accentAmber }]}>
              ⭐ شخصيات الأنمي النادرة (1000 نقطة) — رصيدك: 💎 {student?.points || 0}
            </Text>
            <View style={styles.rareGrid}>
              {RARE_AVATARS_1000.map((item) => {
                const owned = isAvatarUnlocked(unlockedAvatars, item);
                const selected =
                  findRareAvatarMatch(editAvatar)?.id === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => handleTapRareAvatar(item)}
                    style={[
                      styles.rareItem,
                      {
                        borderColor: selected
                          ? C.accentAmber
                          : owned
                          ? C.accentEmerald
                          : C.border,
                        backgroundColor: C.bgCardAlt,
                      },
                    ]}
                  >
                    <View style={{ position: 'relative' }}>
                      <RareAvatarSvg cfg={item.cfg} size={46} />
                      {!owned && (
                        <View style={styles.lockOverlay}>
                          <Text style={{ fontSize: 15 }}>🔒</Text>
                        </View>
                      )}
                    </View>
                    <Text
                      style={{
                        color: C.text,
                        fontSize: 10,
                        fontWeight: '800',
                        textAlign: 'center',
                      }}
                      numberOfLines={1}
                    >
                      {item.name}
                    </Text>
                    <Text
                      style={{
                        color: owned ? C.accentEmerald : C.accentAmber,
                        fontSize: 9.5,
                        fontWeight: '900',
                      }}
                    >
                      {owned ? 'مفتوح ✓' : '1000 💎'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 3. الشخصيات الأسطورية (2000 نقطة) */}
            <Text style={[styles.sectionLabel, { color: C.accentPink }]}>
              👑 الشخصيات الأسطورية (2000 نقطة)
            </Text>
            <View style={styles.rareGrid}>
              {RARE_AVATARS_2000.map((item) => {
                const owned = isAvatarUnlocked(unlockedAvatars, item);
                const selected =
                  findRareAvatarMatch(editAvatar)?.id === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => handleTapRareAvatar(item)}
                    style={[
                      styles.rareItem,
                      {
                        borderColor: selected
                          ? C.accentPink
                          : owned
                          ? C.accentEmerald
                          : C.border,
                        backgroundColor: C.bgCardAlt,
                      },
                    ]}
                  >
                    <View style={{ position: 'relative' }}>
                      <RareAvatarSvg cfg={item.cfg} size={46} />
                      {!owned && (
                        <View style={styles.lockOverlay}>
                          <Text style={{ fontSize: 15 }}>🔒</Text>
                        </View>
                      )}
                    </View>
                    <Text
                      style={{
                        color: C.text,
                        fontSize: 10,
                        fontWeight: '800',
                        textAlign: 'center',
                      }}
                      numberOfLines={1}
                    >
                      {item.name}
                    </Text>
                    <Text
                      style={{
                        color: owned ? C.accentEmerald : C.accentPink,
                        fontSize: 9.5,
                        fontWeight: '900',
                      }}
                    >
                      {owned ? 'مفتوح ✓' : '2000 💎'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 4. لون الخلفية */}
            <View style={{ opacity: isRareSelected ? 0.45 : 1 }}>
              <Text style={[styles.sectionLabel, { color: C.textSecondary }]}>
                لون الملف الشخصي{' '}
                {isRareSelected ? '(معطل مع الشخصيات النادرة)' : ''}
              </Text>
              <View style={styles.colorRow}>
                {Object.entries(COLOR_THEMES).map(([key, val]) => (
                  <TouchableOpacity
                    key={key}
                    disabled={isRareSelected}
                    onPress={() => setEditColor(key)}
                    style={[
                      styles.colorSwatch,
                      {
                        backgroundColor: val.swatch,
                        borderWidth: editColor === key ? 3 : 0,
                        borderColor: C.isLight ? '#0f172a' : '#ffffff',
                      },
                    ]}
                  />
                ))}
              </View>
            </View>

            {/* 5. تغيير الصوت: صوت معلم (أزرق) / صوت معلمة (وردي) مع الإيموجي داخل المربع */}
            <View
              style={[
                styles.boxSection,
                { backgroundColor: C.bgCardAlt, borderColor: C.border },
              ]}
            >
              <Text style={[styles.sectionLabel, { color: C.text }]}>
                🔊 تغيير الصوت
              </Text>
              <View style={styles.voiceRow}>
                <TouchableOpacity
                  onPress={() => handleSelectVoice('female')}
                  style={[
                    styles.voiceBtn,
                    {
                      backgroundColor:
                        editVoiceGender === 'female' ? '#ec4899' : C.bgCard,
                      borderColor:
                        editVoiceGender === 'female' ? '#f472b6' : C.borderStrong,
                    },
                  ]}
                  activeOpacity={0.85}
                >
                  <Text style={{ fontSize: 20 }}>👩‍🏫</Text>
                  <Text
                    style={{
                      color:
                        editVoiceGender === 'female' ? '#ffffff' : C.text,
                      fontSize: 13,
                      fontWeight: '900',
                    }}
                  >
                    صوت معلمة
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleSelectVoice('male')}
                  style={[
                    styles.voiceBtn,
                    {
                      backgroundColor:
                        editVoiceGender === 'male' ? '#2563eb' : C.bgCard,
                      borderColor:
                        editVoiceGender === 'male' ? '#60a5fa' : C.borderStrong,
                    },
                  ]}
                  activeOpacity={0.85}
                >
                  <Text style={{ fontSize: 20 }}>👨‍🏫</Text>
                  <Text
                    style={{
                      color:
                        editVoiceGender === 'male' ? '#ffffff' : C.text,
                      fontSize: 13,
                      fontWeight: '900',
                    }}
                  >
                    صوت معلم
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 6. تغيير حجم الخط + زر ارجاع + معاينة عبارة "هكذا سوف تظهر الكلمة" فقط */}
            <View
              style={[
                styles.boxSection,
                { backgroundColor: C.bgCardAlt, borderColor: C.border },
              ]}
            >
              <View style={styles.fontHeaderRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => setDraftFontScale(DEFAULT_FONT_SCALE)}
                    style={[
                      styles.resetFontBtn,
                      {
                        backgroundColor: C.badgeIndigoBg,
                        borderColor: C.accentIndigo,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: C.badgeIndigoText,
                        fontSize: 11.5,
                        fontWeight: '900',
                      }}
                    >
                      ارجاع
                    </Text>
                  </TouchableOpacity>
                  <Text
                    style={{
                      color: C.accentIndigo,
                      fontSize: 12.5,
                      fontWeight: '900',
                    }}
                  >
                    {draftFontScale}%
                  </Text>
                </View>

                <Text style={[styles.sectionLabel, { color: C.text }]}>
                  🔠 تغيير حجم الخط
                </Text>
              </View>

              <Slider
                minimumValue={MIN_FONT_SCALE}
                maximumValue={MAX_FONT_SCALE}
                step={1}
                value={draftFontScale}
                onValueChange={(v) => setDraftFontScale(Math.round(v))}
                minimumTrackTintColor={C.accentIndigo}
                maximumTrackTintColor={C.borderStrong}
                thumbTintColor={C.accentIndigo}
                style={{ width: '100%', height: 36 }}
              />

              <View
                style={[
                  styles.fontPreviewBox,
                  { backgroundColor: C.bgCard, borderColor: C.border },
                ]}
              >
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(15, draftFontScale),
                    fontWeight: '800',
                    textAlign: 'center',
                  }}
                >
                  هكذا سوف تظهر الكلمة
                </Text>
              </View>
            </View>

            {/* 7. الاسم وكلمة السر */}
            <View style={{ gap: 6 }}>
              <Text style={[styles.sectionLabel, { color: C.textSecondary }]}>
                اسم الطالب
              </Text>
              <TextInput
                value={editName}
                onChangeText={setEditName}
                textAlign="right"
                style={[
                  styles.input,
                  {
                    backgroundColor: C.bgInput,
                    borderColor: C.borderStrong,
                    color: C.text,
                  },
                ]}
              />

              <Text style={[styles.sectionLabel, { color: C.textSecondary }]}>
                الرمز السري
              </Text>
              <TextInput
                value={editCode}
                onChangeText={setEditCode}
                textAlign="right"
                style={[
                  styles.input,
                  {
                    backgroundColor: C.bgInput,
                    borderColor: C.borderStrong,
                    color: C.text,
                  },
                ]}
              />
            </View>
          </ScrollView>

          {/* زر الحفظ الثابت بالأسفل */}
          <View style={[styles.footerBar, { borderTopColor: C.border }]}>
            <TouchableOpacity
              onPress={handleSave}
              style={[styles.saveBtn, { backgroundColor: C.accentIndigo }]}
              activeOpacity={0.85}
            >
              <Ionicons name="checkmark-circle" size={18} color="#ffffff" />
              <Text style={styles.saveBtnText}>حفظ التغييرات</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* نافذة تأكيد شراء شخصية نادرة */}
        {!!pendingPurchase && (
          <View style={styles.purchaseOverlay}>
            <View
              style={[
                styles.purchaseCard,
                { backgroundColor: C.bgCard, borderColor: C.accentAmber },
              ]}
            >
              <RareAvatarSvg cfg={pendingPurchase.cfg} size={74} />
              <Text
                style={{
                  color: C.text,
                  fontSize: 15,
                  fontWeight: '900',
                  textAlign: 'center',
                }}
              >
                هل تريد حقاً أن تشتري هذا الشكل؟
              </Text>
              <Text
                style={{
                  color: C.accentAmber,
                  fontSize: 13,
                  fontWeight: '800',
                  textAlign: 'center',
                }}
              >
                {pendingPurchase.name} • مقابل {pendingPurchase.cost} نقطة 💎
              </Text>
              <View style={styles.voiceRow}>
                <TouchableOpacity
                  onPress={() => setPendingPurchase(null)}
                  style={[
                    styles.purchaseBtn,
                    { backgroundColor: C.bgCardAlt },
                  ]}
                >
                  <Text
                    style={{
                      color: C.textSecondary,
                      fontSize: 13,
                      fontWeight: '800',
                    }}
                  >
                    إلغاء
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={confirmPurchaseRare}
                  style={[
                    styles.purchaseBtn,
                    { backgroundColor: C.accentEmerald },
                  ]}
                >
                  <Text
                    style={{
                      color: '#ffffff',
                      fontSize: 13,
                      fontWeight: '900',
                    }}
                  >
                    نعم، شراء
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '64%',
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  scrollBody: {
    padding: 14,
    gap: 12,
  },
  avatarPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  photoBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  noticeBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '900',
    textAlign: 'right',
  },
  emojiGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
  },
  emojiBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rareGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
  },
  rareItem: {
    width: '31%',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 3,
  },
  lockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(2, 6, 23, 0.56)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  boxSection: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  voiceRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  voiceBtn: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 13,
    borderWidth: 1.5,
  },
  fontHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resetFontBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9,
    borderWidth: 1,
  },
  fontPreviewBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '700',
  },
  footerBar: {
    padding: 12,
    borderTopWidth: 1,
  },
  saveBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
  purchaseOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  purchaseCard: {
    width: '100%',
    maxWidth: 310,
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  purchaseBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
});
