import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  ScrollView,
  Modal,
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
import { AppDialogCard } from './AppDialogModal';
import {
  COLOR_THEMES,
  getThemePalette,
  DEFAULT_FONT_SCALE,
  MIN_FONT_SCALE,
  MAX_FONT_SCALE,
  sf,
  APPLE_CARD_SHADOW,
  useTabletLayout,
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
  const { isTablet } = useTabletLayout();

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
  const [deleteStep, setDeleteStep] = useState(0); // 0 = مغلق، 1 = التأكيد الأول، 2 = التأكيد النهائي
  const [innerDialog, setInnerDialog] = useState(null);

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
      setDeleteStep(0);
      setInnerDialog(null);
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
        setInnerDialog({
          title: 'صلاحية الصور',
          subtitle: 'يرجى السماح بالوصول لمعرض الصور.',
          icon: 'images-outline',
          iconColor: C.accentAmber,
          iconBg: C.badgeAmberBg,
        });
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
      setInnerDialog({
        title: 'تعذر اختيار الصورة',
        subtitle: 'حدث خطأ أثناء فتح معرض الصور، يرجى المحاولة مجدداً.',
        icon: 'alert-circle-outline',
        iconColor: C.accentRose,
        iconBg: C.badgeRoseBg,
      });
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
        {/* الضغط خارج مربع الإعدادات يغلق النافذة بسلاسة دون التأثير على التمرير أو الشريط */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        {/* مستطيل قصير قابل للتمرير للأعلى بتصميم Apple Sheet النظيف */}
        <View
          style={[
            styles.sheet,
            isTablet && styles.sheetTablet,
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
            {/* الصورة الشخصية في المنتصف وأسفلها الألوان مباشرة */}
            <View style={styles.avatarHeroSection}>
              <AvatarBadge
                avatar={editAvatar}
                size={isTablet ? 82 : 72}
                bgColor={COLOR_THEMES[editColor]?.primary || C.accentIndigo}
                borderRadius={isTablet ? 25 : 22}
              />

              <View
                style={[styles.colorsWrap, { opacity: isRareSelected ? 0.4 : 1 }]}
              >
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

              <TouchableOpacity
                onPress={handlePickPhoto}
                style={[styles.photoBtn, { backgroundColor: C.badgeSkyBg }]}
                activeOpacity={0.82}
              >
                <Ionicons
                  name="image-outline"
                  size={15}
                  color={C.badgeSkyText}
                />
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
            <View style={styles.emojiRowsWrap}>
              {[
                REGULAR_AVATAR_OPTIONS.slice(0, 7),
                REGULAR_AVATAR_OPTIONS.slice(7, 14),
              ].map((row, rowIdx) => (
                <View key={rowIdx} style={styles.emojiRow}>
                  {row.map((em) => {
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
              ))}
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

            {/* 4. الاسم وكلمة السر */}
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

            {/* حذف الحساب نهائياً (بتأكيد على خطوتين وبنفس تصميم التطبيق) */}
            {onDeleteAccount && (
              <TouchableOpacity
                onPress={() => setDeleteStep(1)}
                style={[
                  styles.deleteAccountBtn,
                  { backgroundColor: C.badgeRoseBg },
                ]}
                activeOpacity={0.84}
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

        {deleteStep === 1 && (
          <View style={styles.purchaseOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setDeleteStep(0)}
            />
            <View style={{ width: '100%', maxWidth: 336 }}>
              <AppDialogCard
                title="هل تريد حقاً حذف حسابك نهائياً؟"
                subtitle="لا يمكنك استرداد حسابك مرة أخرى"
                subtitleThin
                icon="trash-outline"
                iconColor={C.accentRose}
                iconBg={C.badgeRoseBg}
                theme={theme}
                fontScale={currentFontScale}
                buttons={[
                  {
                    text: 'حذف',
                    variant: 'danger',
                    onPress: () => setDeleteStep(2),
                  },
                  {
                    text: 'إلغاء',
                    variant: 'secondary',
                    onPress: () => setDeleteStep(0),
                  },
                ]}
              />
            </View>
          </View>
        )}

        {deleteStep === 2 && (
          <View style={styles.purchaseOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setDeleteStep(0)}
            />
            <View style={{ width: '100%', maxWidth: 336 }}>
              <AppDialogCard
                title="هل تريد حقاً حذف حسابك؟"
                subtitle="لا يمكنك استرداد حسابك مرة أخرى"
                subtitleThin
                icon="warning-outline"
                iconColor={C.accentRose}
                iconBg={C.badgeRoseBg}
                theme={theme}
                fontScale={currentFontScale}
                buttons={[
                  {
                    text: 'حذف',
                    variant: 'danger',
                    onPress: () => {
                      setDeleteStep(0);
                      onClose?.();
                      onDeleteAccount?.();
                    },
                  },
                  {
                    text: 'إلغاء',
                    variant: 'secondary',
                    onPress: () => setDeleteStep(0),
                  },
                ]}
              />
            </View>
          </View>
        )}

        {!!innerDialog && (
          <View style={styles.purchaseOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setInnerDialog(null)}
            />
            <View style={{ width: '100%', maxWidth: 336 }}>
              <AppDialogCard
                title={innerDialog.title}
                subtitle={innerDialog.subtitle}
                icon={innerDialog.icon}
                iconColor={innerDialog.iconColor}
                iconBg={innerDialog.iconBg}
                theme={theme}
                fontScale={currentFontScale}
                buttons={[
                  {
                    text: 'حسناً',
                    variant: 'primary',
                    onPress: () => setInnerDialog(null),
                  },
                ]}
              />
            </View>
          </View>
        )}

        {!!pendingPurchase && (
          <View style={styles.purchaseOverlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setPendingPurchase(null)}
            />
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
  sheetTablet: {
    maxWidth: 500,
    maxHeight: '78%',
    borderRadius: 30,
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
  avatarHeroSection: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  colorsWrap: {
    alignItems: 'center',
    gap: 4,
  },
  photoBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 12,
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
  emojiRowsWrap: {
    gap: 8,
  },
  emojiRow: {
    flexDirection: 'row-reverse',
    gap: 7,
  },
  emojiBtn: {
    flex: 1,
    height: 44,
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
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 10,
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
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    elevation: 20,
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
