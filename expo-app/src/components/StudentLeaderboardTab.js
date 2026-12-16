import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Path,
  Circle,
} from 'react-native-svg';
import { AvatarBadge } from './RareAvatars';
import { COLOR_THEMES, getThemePalette, sf, DEFAULT_FONT_SCALE } from '../theme';

export default function StudentLeaderboardTab({
  student,
  classmates = [],
  theme = 'dark',
  fontScale = DEFAULT_FONT_SCALE,
}) {
  const C = getThemePalette(theme);
  const [selectedStudentId, setSelectedStudentId] = useState(student?.id);

  const sortedBoard = [...classmates].sort(
    (a, b) => (b.points || 0) - (a.points || 0)
  );
  const inspected =
    sortedBoard.find((s) => s.id === selectedStudentId) || student;

  const history =
    Array.isArray(inspected?.performanceHistory) &&
    inspected.performanceHistory.length >= 6
      ? inspected.performanceHistory.slice(-6)
      : [42, 48, 45, 54, 50, 62];

  const lastVal = history[history.length - 1];
  const prevVal = history[history.length - 2];
  const isRising = lastVal >= prevVal && lastVal >= 62;
  const isLow = lastVal < 46;

  const statusBadge = isRising
    ? {
        text: 'مستوى مثالي 🚀',
        color: C.accentEmerald,
        stroke: '#10b981',
        tip: '🌟 أداء رائع ومستمر! استمر بالمراجعة السريعة وتحدي الأصدقاء للحفاظ على الصدارة.',
      }
    : isLow
    ? {
        text: 'مستوى منخفض',
        color: C.accentRose,
        stroke: '#f43f5e',
        tip: '💪 لا تقلق من انخفاض المستوى! راجع ملخص الدرس الذكي وادخل التحدي القادم ليرتفع مؤشرك فوراً.',
      }
    : {
        text: 'مستوى متذبذب ⚡',
        color: C.accentAmber,
        stroke: '#f59e0b',
        tip: '⚡ مستواك جيد ويتحسن! حلّ اختباراً سريعاً آخر لتقفز إلى المستوى المثالي.',
      };

  const currentLevel =
    typeof inspected?.level === 'number'
      ? inspected.level
      : Math.max(1, Math.round(lastVal / 16));

  const waveX = [25, 79, 133, 187, 241, 295];
  const waveHeights = history.map((v) => {
    const clamped = Math.max(10, Math.min(96, Number(v) || 50));
    return Math.round(84 - (clamped / 100) * 68);
  });

  const lineD = `M ${waveX[0]} ${waveHeights[0]} C 52 ${waveHeights[0]}, 55 ${waveHeights[1]}, ${waveX[1]} ${waveHeights[1]} C 105 ${waveHeights[1]}, 110 ${waveHeights[2]}, ${waveX[2]} ${waveHeights[2]} C 160 ${waveHeights[2]}, 165 ${waveHeights[3]}, ${waveX[3]} ${waveHeights[3]} C 215 ${waveHeights[3]}, 220 ${waveHeights[4]}, ${waveX[4]} ${waveHeights[4]} C 270 ${waveHeights[4]}, 275 ${waveHeights[5]}, ${waveX[5]} ${waveHeights[5]}`;
  const areaD = `${lineD} L 295 90 L 25 90 Z`;

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* بطاقة الطالب المحدد + المستوى */}
      {inspected && (
        <View
          style={[
            styles.card,
            { backgroundColor: C.bgCard, borderColor: C.border },
          ]}
        >
          <View style={styles.topProfileRow}>
            <View
              style={[
                styles.levelBadge,
                {
                  backgroundColor: isLow ? C.badgeRoseBg : C.badgeSkyBg,
                  borderColor: isLow ? C.accentRose : C.accentSky,
                },
              ]}
            >
              <Text
                style={{
                  color: isLow ? C.badgeRoseText : C.badgeSkyText,
                  fontSize: sf(10.5, fontScale),
                  fontWeight: '800',
                }}
              >
                المستوى
              </Text>
              <Text
                style={{
                  color: isLow ? C.badgeRoseText : C.badgeSkyText,
                  fontSize: sf(18, fontScale),
                  fontWeight: '900',
                }}
              >
                {currentLevel}
              </Text>
            </View>

            <View style={styles.profileRight}>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text
                  style={{
                    color: C.text,
                    fontSize: sf(14.5, fontScale),
                    fontWeight: '900',
                  }}
                  numberOfLines={1}
                >
                  {inspected.name}{' '}
                  {inspected.id === student?.id ? '(مستواك)' : ''}
                </Text>
                <Text
                  style={{
                    color: C.textMuted,
                    fontSize: sf(11.5, fontScale),
                    fontWeight: '700',
                    marginTop: 2,
                  }}
                >
                  💎 {inspected.points || 0}  •  🏆 {inspected.wins || 0}  •  🎯{' '}
                  {inspected.quizzesCompleted || 0}
                </Text>
              </View>
              <AvatarBadge
                avatar={inspected.avatar}
                size={46}
                bgColor={
                  COLOR_THEMES[inspected.profileColor]?.primary ||
                  C.accentIndigo
                }
              />
            </View>
          </View>
        </View>
      )}

      {/* مؤشر الأداء البياني (SVG Native Wave) */}
      <View
        style={[
          styles.card,
          { backgroundColor: C.bgCard, borderColor: C.border },
        ]}
      >
        <View style={styles.waveHeader}>
          <Text
            style={{
              color: statusBadge.color,
              fontSize: sf(12.5, fontScale),
              fontWeight: '900',
            }}
          >
            {statusBadge.text}
          </Text>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 5 }}>
            <Ionicons name="trending-up" size={16} color={C.accentSky} />
            <Text
              style={{
                color: C.accentSky,
                fontSize: sf(12.5, fontScale),
                fontWeight: '900',
              }}
            >
              مؤشر الأداء
            </Text>
          </View>
        </View>

        <Svg width="100%" height={98} viewBox="0 0 320 95">
          <Defs>
            <LinearGradient id="perfWaveGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop
                offset="0%"
                stopColor={statusBadge.stroke}
                stopOpacity="0.34"
              />
              <Stop
                offset="100%"
                stopColor={statusBadge.stroke}
                stopOpacity="0.0"
              />
            </LinearGradient>
          </Defs>
          <Path d={areaD} fill="url(#perfWaveGrad)" />
          <Path
            d={lineD}
            fill="none"
            stroke={statusBadge.stroke}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {waveX.map((cx, i) => {
            const steppedUp = i === 0 || history[i] >= history[i - 1];
            const isLast = i === waveX.length - 1;
            const dotColor = isLast
              ? '#fbbf24'
              : steppedUp
              ? '#10b981'
              : '#f43f5e';
            return (
              <Circle
                key={i}
                cx={cx}
                cy={waveHeights[i]}
                r={isLast ? 5.5 : 4}
                fill={dotColor}
                stroke={C.isLight ? '#0f172a' : '#ffffff'}
                strokeWidth={1.6}
              />
            );
          })}
        </Svg>
      </View>

      {/* رسالة تحفيزية */}
      <View
        style={[
          styles.tipBox,
          { backgroundColor: C.bgCard, borderColor: C.border },
        ]}
      >
        <Text
          style={{
            color: C.textSecondary,
            fontSize: sf(12.5, fontScale),
            fontWeight: '700',
            textAlign: 'right',
            lineHeight: sf(20, fontScale),
          }}
        >
          {statusBadge.tip}
        </Text>
      </View>

      {/* قائمة ترتيب المتصدرين */}
      <View style={styles.boardHeader}>
        <Text
          style={{
            color: C.textMuted,
            fontSize: sf(11, fontScale),
            fontWeight: '700',
          }}
        >
          اضغط على أي طالب لعرض مؤشر مستواه
        </Text>
        <Text
          style={{
            color: C.accentAmber,
            fontSize: sf(14, fontScale),
            fontWeight: '900',
          }}
        >
          🏆 ترتيب المتصدرين
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        {sortedBoard.map((item, idx) => {
          const isMe = item.id === student?.id;
          const isSelected = item.id === inspected?.id;
          const medal =
            idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => setSelectedStudentId(item.id)}
              activeOpacity={0.85}
              style={[
                styles.rankRow,
                {
                  // لون رمادي فاتح داكن قليلاً (#dce3ec) في الوضع الصباحي كما طلب المستخدم
                  backgroundColor: isMe
                    ? C.highlightCardBg
                    : C.bgCard,
                  borderColor: isSelected
                    ? C.accentIndigo
                    : isMe
                    ? C.highlightCardBorder
                    : C.border,
                  borderWidth: isSelected || isMe ? 1.5 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.ptsPill,
                  { backgroundColor: C.badgeAmberBg },
                ]}
              >
                <Text
                  style={{
                    color: C.badgeAmberText,
                    fontSize: sf(12, fontScale),
                    fontWeight: '900',
                  }}
                >
                  💎 {item.points || 0}
                </Text>
              </View>

              <View style={styles.rankRight}>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text
                    style={{
                      color: C.text,
                      fontSize: sf(13.5, fontScale),
                      fontWeight: '900',
                    }}
                    numberOfLines={1}
                  >
                    {item.name} {isMe ? '(أنت)' : ''}
                  </Text>
                  <Text
                    style={{
                      color: C.textMuted,
                      fontSize: sf(11, fontScale),
                      fontWeight: '700',
                    }}
                  >
                    الانتصارات: {item.wins || 0} 🏆  •  الاختبارات:{' '}
                    {item.quizzesCompleted || 0}
                  </Text>
                </View>

                <AvatarBadge
                  avatar={item.avatar}
                  size={38}
                  bgColor={
                    COLOR_THEMES[item.profileColor]?.primary || C.accentIndigo
                  }
                />

                <Text
                  style={{
                    fontSize: idx < 3 ? 20 : sf(13, fontScale),
                    fontWeight: '900',
                    color: C.textSecondary,
                    minWidth: 26,
                    textAlign: 'center',
                  }}
                >
                  {medal}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 12,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  topProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  levelBadge: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
  },
  profileRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
  },
  waveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tipBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  boardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 8,
  },
  ptsPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 11,
  },
  rankRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 9,
  },
});
