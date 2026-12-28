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
  APPLE_CARD_SHADOW,
} from '../theme';
import {
  purchaseRareAvatar,
  updateStudentProfile,
  updateStudentVoiceGender,
  updateStudentVoiceQuality,
} from '../services/dbService';

export default function StudentSettingsModal({
  visible,
  onClose,
  student,
  theme = 'light',
  currentFontScale = DEFAULT_FONT_SCALE,
  onApplyFontScale,
  onDeleteAccount,
}) {
  const C = getThemePalette(theme);

  const [editName, setEditName] = useState(student?.name || '');
  const [editCode, setEditCode] = useState(student?.code || '');
  const [editAvatar, setEditAvatar] = useState(student?.avatar || '👨‍🎓');
  const [editColor, setEditColor] = useState(student?.profileColor || 'indigo');
  const [editVoiceGender, setEditVoiceGender] = useState(
    student?.voiceGender === 'female' ? 'female' : 'male'
  );
  const [editVoiceQuality, setEditVoiceQuality] = useState(
    student?.voiceQuality === 'flash' ? 'flash' : 'pro'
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
      setEditVoiceQuality(student.voiceQuality === 'flash' ? 'flash' : 'pro');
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
      setStatusMessage(`تم اختيار شخصية (${item.name})`);
      return;
    }
    const pts = Number(student?.points) || 0;
    if (pts < item.cost) {
      setErrorMsg(
        `شخصية (${item.name}) مقفولة — تحتاج إلى ${item.cost} نقطة لفتحها (رصيدك: ${pts}).`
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
    setStatusMessage(`مبروك! تم فتح شخصية (${pendingPurchase.name}) بنجاح!`);
    setPendingPurchase(null);
  };

  const handleSelectVoice = (gender) => {
    setEditVoiceGender(gender);
    if (student?.id) {
      updateStudentVoiceGender(student.id, gender);
    }
  };

  const handleSelectVoiceQuality = (quality) => {
    setEditVoiceQuality(quality);
    if (student?.id) {
      updateStudentVoiceQuality(student.id, quality);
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
      voiceQuality: editVoiceQuality,
      fontScale: draftFontScale,
    });
    if (res?.error) {
      setErrorMsg(res.error);
      return;
    }
    onApplyFontScale?.(draftFontScale);
    onClose?.();
  };

  // جميع كلمات الإعدادات ثابتة الحجم؛ فقط عبارة "هكذا سوف تظهر الكلمة" تتغير فورياً مع الشريط قبل الحفظ
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: C.bgOverlay }]}>
        {/* مستطيل قصير قابل للتمرير للأعلى بتصميم Apple Sheet النظيف */}
        <View
          style={[
            styles.sheet,
            { backgroundColor: C.bgCard, borderColor: C.border },
            APPLE_CARD_SHADOW,
          ]}
        >
          <View style={styles.handleWrap}>
            <View
              style={[styles.handleBar, { backgroundColor: C.borderStrong }]}
            />
          </View>

          <View style={[styles.header, { borderBottomColor: C.border }]}>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: C.bgCardAlt }]}
            >
              <Ionicons name="close" size={18} color={C.textSecondary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: C.text }]}>
              الإعدادات
            </Text>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={true}
            contentContainerStyle={styles.scrollBody}
            keyboardShouldPersistTaps="handled"
          >
            {/* الصورة الشخصية + اختيار من المعرض */}
            <View style={styles.avatarPreviewRow}>
              <TouchableOpacity
                onPress={handlePickPhoto}
                style={[
                  styles.photoBtn,
                  { backgroundColor: C.badgeSkyBg },
                ]}
              >
                <Ionicons name="image-outline" size={16} color={C.badgeSkyText} />
                <Text
                  style={{
                    color: C.badgeSkyText,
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

            {!!errorMsg && (
              <View
                style={[styles.noticeBox, { backgroundColor: C.badgeRoseBg }]}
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
                  { backgroundColor: C.badgeEmeraldBg },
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

            {/* 1. تغيير الصوت: صوت معلم (أزرق) / صوت معلمة (وردي) مع الإيموجي داخل المربع */}
            <View
              style={[
                styles.boxSection,
                { backgroundColor: C.bgCardAlt },
              ]}
            >
              <Text style={[styles.sectionLabel, { color: C.text }]}>
                تغيير الصوت
              </Text>
              <View style={styles.voiceRow}>
                <TouchableOpacity
                  onPress={() => handleSelectVoice('female')}
                  style={[
                    styles.voiceBtn,
                    {
                      backgroundColor:
                        editVoiceGender === 'female' ? '#EC4899' : C.bgCard,
                      borderColor:
                        editVoiceGender === 'female' ? '#EC4899' : C.border,
                    },
                  ]}
                  activeOpacity={0.85}
                >
                  <Text style={{ fontSize: 20 }}>👩‍🏫</Text>
                  <Text
                    style={{
                      color:
                        editVoiceGender === 'female' ? '#FFFFFF' : C.text,
                      fontSize: 13,
                      fontWeight: '800',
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
                        editVoiceGender === 'male' ? '#007AFF' : C.bgCard,
                      borderColor:
                        editVoiceGender === 'male' ? '#007AFF' : C.border,
                    },
                  ]}
                  activeOpacity={0.85}
                >
                  <Text style={{ fontSize: 20 }}>👨‍🏫</Text>
                  <Text
                    style={{
                      color: editVoiceGender === 'male' ? '#FFFFFF' : C.text,
                      fontSize: 13,
                      fontWeight: '800',
                    }}
                  >
                    صوت معلم
                  </Text>
                </TouchableOpacity>
              </View>

              {/* مستويان للمحاكي الصوتي: فائق Pro (الأعلى جودة) وسريع Flash */}
              <Text
                style={[
                  styles.subLabel,
                  { color: C.textSecondary, marginTop: 4 },
                ]}
              >
                مستوى المحاكي الصوتي
              </Text>
              <View style={styles.voiceRow}>
                <TouchableOpacity
                  onPress={() => handleSelectVoiceQuality('flash')}
                  style={[
                    styles.qualityBtn,
                    {
                      backgroundColor:
                        editVoiceQuality === 'flash'
                          ? C.accentEmerald
                          : C.bgCard,
                      borderColor:
                        editVoiceQuality === 'flash'
                          ? C.accentEmerald
                          : C.border,
                    },
                  ]}
                  activeOpacity={0.85}
                >
                  <Text
                    style={{
                      color:
                        editVoiceQuality === 'flash' ? '#FFFFFF' : C.text,
                      fontSize: 12.5,
                      fontWeight: '800',
                    }}
                  >
                    ⚡ سريع (Flash)
                  </Text>
                  <Text
                    style={{
                      color:
                        editVoiceQuality === 'flash'
                          ? 'rgba(255,255,255,0.88)'
                          : C.textMuted,
                      fontSize: 10,
                      fontWeight: '600',
                    }}
                  >
                    استجابة فورية
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleSelectVoiceQuality('pro')}
                  style={[
                    styles.qualityBtn,
                    {
                      backgroundColor:
                        editVoiceQuality === 'pro' ? C.accentIndigo : C.bgCard,
                      borderColor:
                        editVoiceQuality === 'pro' ? C.accentIndigo : C.border,
                    },
                  ]}
                  activeOpacity={0.85}
                >
                  <Text
                    style={{
                      color: editVoiceQuality === 'pro' ? '#FFFFFF' : C.text,
                      fontSize: 12.5,
                      fontWeight: '800',
                    }}
                  >
                    ✨ فائق (Pro)
                  </Text>
                  <Text
                    style={{
                      color:
                        editVoiceQuality === 'pro'
                          ? 'rgba(255,255,255,0.88)'
                          : C.textMuted,
                      fontSize: 10,
                      fontWeight: '600',
                    }}
                  >
                    أعلى نقاء استوديو
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 2. تغيير حجم الخط + زر ارجاع + معاينة عبارة "هكذا سوف تظهر الكلمة" فقط */}
            <View
              style={[
                styles.boxSection,
                { backgroundColor: C.bgCardAlt },
              ]}
            >
              <View style={styles.fontHeaderRow}>
                <View
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                >
                  <TouchableOpacity
                    onPress={() => setDraftFontScale(DEFAULT_FONT_SCALE)}
                    style={[
                      styles.resetFontBtn,
                      { backgroundColor: C.badgeSkyBg },
                    ]}
                  >
                    <Text
                      style={{
                        color: C.badgeSkyText,
                        fontSize: 11.5,
                        fontWeight: '800',
                      }}
                    >
                      ارجاع
                    </Text>
                  </TouchableOpacity>
                  <Text
                    style={{
                      color: C.accentSky,
                      fontSize: 12.5,
                      fontWeight: '800',
                    }}
                  >
                    {draftFontScale}%
                  </Text>
                </View>

                <Text style={[styles.sectionLabel, { color: C.text }]}>
                  تغيير حجم الخط
                </Text>
              </View>

              <Slider
                minimumValue={MIN_FONT_SCALE}
                maximumValue={MAX_FONT_SCALE}
                step={1}
                value={draftFontScale}
                onValueChange={(v) => setDraftFontScale(Math.round(v))}
                minimumTrackTintColor={C.accentSky}
                maximumTrackTintColor={C.borderStrong}
                thumbTintColor={C.accentSky}
                style={{ width: '100%', height: 34 }}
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
                    fontWeight: '700',
                    textAlign: 'center',
                  }}
                >
                  هكذا سوف تظهر الكلمة
                </Text>
              </View>
            </View>

            {/* 3. الإيموجي والشخصيات النادرة */}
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
                        backgroundColor: selected ? C.accentSky : C.bgCardAlt,
                        borderColor: selected ? C.accentSky : C.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 20 }}>{em}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.sectionLabel, { color: C.accentAmber }]}>
              شخصيات الأبطال النادرة (1000 نقطة) • 💎 {student?.points || 0}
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
                        fontWeight: '800',
                      }}
                    >
                      {owned ? 'مفتوح ✓' : '1000 💎'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.sectionLabel, { color: C.accentPink }]}>
              الشخصيات الأسطورية (2000 نقطة)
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
                        fontWeight: '800',
                      }}
                    >
                      {owned ? 'مفتوح ✓' : '2000 💎'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 4. لون الملف الشخصي */}
            <View style={{ opacity: isRareSelected ? 0.4 : 1 }}>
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
                        borderColor: C.isLight ? '#1D1D1F' : '#FFFFFF',
                      },
                    ]}
                  />
                ))}
              </View>
            </View>

            {/* 5. الاسم وكلمة السر */}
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
                    borderColor: C.border,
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
                    borderColor: C.border,
                    color: C.text,
                  },
                ]}
              />
            </View>

            {/* حذف الحساب نهائياً (متطلب متجر Apple 5.1.1(v) و Google Play) */}
            {onDeleteAccount && (
              <TouchableOpacity
                onPress={() => {
                  Alert.alert(
                    'حذف الحساب نهائياً',
                    'هل أنت متأكد من حذف حسابك وجميع نقاطك وبياناتك نهائياً؟ لا يمكن التراجع عن هذا الإجراء.',
                    [
                      { text: 'إلغاء', style: 'cancel' },
                      {
                        text: 'نعم، حذف نهائي',
                        style: 'destructive',
                        onPress: () => {
                          onClose?.();
                          onDeleteAccount();
                        },
                      },
                    ]
                  );
                }}
                style={[
                  styles.deleteAccountBtn,
                  { backgroundColor: C.badgeRoseBg },
                ]}
              >
                <Ionicons name="trash-outline" size={16} color={C.accentRose} />
                <Text
                  style={{
                    color: C.badgeRoseText,
                    fontSize: 12.5,
                    fontWeight: '800',
                  }}
                >
                  حذف الحساب نهائياً
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>

          <View style={[styles.footerBar, { borderTopColor: C.border }]}>
            <TouchableOpacity
              onPress={handleSave}
              style={[styles.saveBtn, { backgroundColor: C.accentSky }]}
              activeOpacity={0.86}
            >
              <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>حفظ التغييرات</Text>
            </TouchableOpacity>
          </View>
        </View>

        {!!pendingPurchase && (
          <View style={styles.purchaseOverlay}>
            <View
              style={[
                styles.purchaseCard,
                { backgroundColor: C.bgCard, borderColor: C.border },
                APPLE_CARD_SHADOW,
              ]}
            >
              <RareAvatarSvg cfg={pendingPurchase.cfg} size={74} />
              <Text
                style={{
                  color: C.text,
                  fontSize: 15,
                  fontWeight: '800',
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
                  style={[styles.purchaseBtn, { backgroundColor: C.bgCardAlt }]}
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
                      color: '#FFFFFF',
                      fontSize: 13,
                      fontWeight: '800',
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
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 9,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 99,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 15.5,
    fontWeight: '800',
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
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 13,
  },
  noticeBox: {
    borderRadius: 13,
    padding: 10,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'right',
  },
  subLabel: {
    fontSize: 11.5,
    fontWeight: '700',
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
    borderRadius: 13,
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
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 3,
  },
  lockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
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
    borderRadius: 18,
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
    borderRadius: 14,
    borderWidth: 1,
  },
  qualityBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 13,
    borderWidth: 1,
    gap: 2,
  },
  fontHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resetFontBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 10,
  },
  fontPreviewBox: {
    borderWidth: 1,
    borderRadius: 13,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  input: {
    borderWidth: 1,
    borderRadius: 13,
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
    paddingVertical: 13,
    borderRadius: 15,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  deleteAccountBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    marginTop: 6,
  },
  purchaseOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  purchaseCard: {
    width: '100%',
    maxWidth: 310,
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  purchaseBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 13,
    alignItems: 'center',
  },
});
