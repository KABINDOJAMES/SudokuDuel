import React from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { GameSettings, MistakesLimit } from '../types/sudoku';
import { saveSettings } from '../storage/wallet';

interface Props {
  settings: GameSettings;
  onSettingsUpdated: (s: GameSettings) => void;
  onOpenStats: () => void;
  onBack: () => void;
}

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.anotech.sudokuduel';
const PRIVACY_POLICY_URL = 'https://bk.anotechdigital.com/sudokuduel/privacy.html';
const TERMS_URL = 'https://bk.anotechdigital.com/sudokuduel/termsandservices.html';

export const SettingsScreen: React.FC<Props> = ({
  settings,
  onSettingsUpdated,
  onOpenStats,
  onBack,
}) => {
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const updateField = async <K extends keyof GameSettings>(
    key: K,
    value: GameSettings[K]
  ) => {
    const next = await saveSettings({ ...settings, [key]: value });
    onSettingsUpdated(next);
  };

  const handleOpenLink = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Unable to Open Link', `Could not open ${url}`);
      }
    } catch {
      Alert.alert('Connection Error', 'Please check your internet connection and try again.');
    }
  };

  const handleRateUs = async () => {
    try {
      const marketUrl = 'market://details?id=com.anotech.sudokuduel';
      const canOpen = await Linking.canOpenURL(marketUrl);
      await Linking.openURL(canOpen ? marketUrl : PLAY_STORE_URL);
    } catch {
      Alert.alert('Rate Sudoku Duel', 'Thank you for rating Sudoku Duel 2027!');
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Play Sudoku Duel 2027 offline & track your puzzle stats!\n${PLAY_STORE_URL}`,
      });
    } catch {
      // Cancelled
    }
  };

  return (
    <View style={styles.wrapper}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={18} color="#F8FAFC" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Settings</Text>
        <View style={{ width: 64 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Gameplay Preferences */}
        <Text style={styles.sectionHeader}>GAMEPLAY</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.rowTitle}>Vibrate on Wrong Number</Text>
              <Text style={styles.rowSub}>Haptic feedback on mistakes and puzzle events</Text>
            </View>
            <Switch
              value={settings.vibrate}
              onValueChange={(v) => updateField('vibrate', v)}
              trackColor={{ false: '#334155', true: '#00E676' }}
              thumbColor="#F8FAFC"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.rowTitle}>Show Timer</Text>
              <Text style={styles.rowSub}>Display elapsed clock while solving</Text>
            </View>
            <Switch
              value={settings.showTimer}
              onValueChange={(v) => updateField('showTimer', v)}
              trackColor={{ false: '#334155', true: '#00E676' }}
              thumbColor="#F8FAFC"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.rowTitle}>Auto Complete</Text>
              <Text style={styles.rowSub}>
                Auto-fill the last empty cell in a completed row, column, or 3×3 box
              </Text>
            </View>
            <Switch
              value={settings.autoComplete}
              onValueChange={(v) => updateField('autoComplete', v)}
              trackColor={{ false: '#334155', true: '#00E676' }}
              thumbColor="#F8FAFC"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.rowTitle}>Highlight Notes</Text>
              <Text style={styles.rowSub}>Highlight matching pencil marks for selected digit</Text>
            </View>
            <Switch
              value={settings.highlightNotes}
              onValueChange={(v) => updateField('highlightNotes', v)}
              trackColor={{ false: '#334155', true: '#00E676' }}
              thumbColor="#F8FAFC"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Mistakes Limit</Text>
              <Text style={styles.rowSub}>Allowed mistakes before Game Over</Text>
            </View>
            <View style={styles.segmentGroup}>
              {([3, 5, 10] as MistakesLimit[]).map((limit) => {
                const active = settings.mistakesLimit === limit;
                return (
                  <Pressable
                    key={limit}
                    onPress={() => updateField('mistakesLimit', limit)}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {limit}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Records & History */}
        <Text style={styles.sectionHeader}>RECORDS</Text>
        <View style={styles.card}>
          <Pressable onPress={onOpenStats} style={styles.linkRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="stats-chart" size={19} color="#D4AF37" />
              <Text style={styles.rowTitle}>Statistics & Match History</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </Pressable>
        </View>

        {/* Support & Legal Links */}
        <Text style={styles.sectionHeader}>SUPPORT & LEGAL</Text>
        <View style={styles.card}>
          <Pressable onPress={handleRateUs} style={styles.linkRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="star" size={19} color="#FACC15" />
              <Text style={styles.rowTitle}>Rate Us</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </Pressable>

          <View style={styles.divider} />

          <Pressable onPress={handleShare} style={styles.linkRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="share-social-outline" size={19} color="#38BDF8" />
              <Text style={styles.rowTitle}>Share App</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </Pressable>

          <View style={styles.divider} />

          <Pressable onPress={() => handleOpenLink(PRIVACY_POLICY_URL)} style={styles.linkRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="shield-checkmark-outline" size={19} color="#00E676" />
              <Text style={styles.rowTitle}>Privacy Policy</Text>
            </View>
            <Ionicons name="open-outline" size={17} color="#94A3B8" />
          </Pressable>

          <View style={styles.divider} />

          <Pressable onPress={() => handleOpenLink(TERMS_URL)} style={styles.linkRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="document-text-outline" size={19} color="#CBD5E1" />
              <Text style={styles.rowTitle}>Terms & Conditions</Text>
            </View>
            <Ionicons name="open-outline" size={17} color="#94A3B8" />
          </Pressable>
        </View>

        {/* About Developer Card */}
        <Text style={styles.sectionHeader}>About Developer - Kabindo4</Text>
        <View style={styles.aboutCard}>
          <Text style={styles.aboutText}>Anotech Digital Solutions</Text>

          <TouchableOpacity onPress={() => handleOpenLink('https://anotechdigital.com/pricing')}>
            <Text style={[styles.aboutSubText, { textDecorationLine: 'underline' }]}>
              anotechdigital.com
            </Text>
          </TouchableOpacity>

          <View style={styles.versionRow}>
            <Text style={styles.versionText}>Version {appVersion}</Text>
            <Text style={styles.buildText}>Ecosystem Build</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: '#0B0F17',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#131A29',
    borderRadius: 8,
  },
  backText: {
    color: '#F8FAFC',
    fontWeight: '700',
    fontSize: 13,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '900',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionHeader: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 8,
  },
  card: {
    backgroundColor: '#131A29',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  rowTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  rowSub: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#1E293B',
  },
  segmentGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  segmentBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#1E293B',
  },
  segmentBtnActive: {
    backgroundColor: '#D4AF37',
  },
  segmentText: {
    color: '#CBD5E1',
    fontWeight: '800',
    fontSize: 13,
  },
  segmentTextActive: {
    color: '#0B0F17',
  },
  aboutCard: {
    backgroundColor: '#131A29',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#D4AF37',
    marginBottom: 20,
  },
  aboutText: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
  },
  aboutSubText: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  versionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  versionText: {
    color: '#00E676',
    fontWeight: '800',
    fontSize: 12,
  },
  buildText: {
    color: '#D4AF37',
    fontWeight: '700',
    fontSize: 12,
  },
});