import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { reverseGeocodeNominatim } from '../services/osm';
import { COLORS, FACILITY_OPTIONS, FONTS } from '../theme/tokens';
import { PriceType, ToiletStatus, ToiletWithDistance } from '../types';

interface Props {
  visible: boolean;
  reportToilet: ToiletWithDistance | null;
  onClose: () => void;
}

const REPORT_ISSUES: {
  id: string;
  label: string;
  emoji: string;
  status: ToiletStatus;
  statusText: string;
}[] = [
  {
    id: 'closed',
    label: 'Temporarily Closed',
    emoji: '🚫',
    status: 'closed',
    statusText: 'Reported temporarily closed',
  },
  {
    id: 'dirty',
    label: 'Dirty / Needs Cleaning',
    emoji: '🧹',
    status: 'caution',
    statusText: 'Reported needs cleaning',
  },
  {
    id: 'supplies',
    label: 'Out of Supplies',
    emoji: '🧻',
    status: 'caution',
    statusText: 'Reported low/out of supplies',
  },
  {
    id: 'hours',
    label: 'Wrong Hours / Price',
    emoji: '🕒',
    status: 'caution',
    statusText: 'Info update requested',
  },
];

export const AddToiletModal: React.FC<Props> = ({
  visible,
  reportToilet,
  onClose,
}) => {
  const {
    theme,
    userLocation,
    mapCenter,
    requestGpsLocation,
    addNewToilet,
    submitStatusReport,
    showToast,
  } = useApp();
  const insets = useSafeAreaInsets();

  const isReport = reportToilet !== null;

  // Add mode states
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [loadingAddr, setLoadingAddr] = useState(false);
  const [price, setPrice] = useState<PriceType>('Free');
  const [initialRating, setInitialRating] = useState(5);
  const [facilities, setFacilities] = useState<string[]>([
    'Wheelchair accessible',
  ]);
  const [photoUris, setPhotoUris] = useState<string[]>([]);

  // Report mode states
  const [selectedIssueId, setSelectedIssueId] = useState<string>('closed');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName('');
    setPhotoUris([]);
    setPrice('Free');
    setInitialRating(5);
    setFacilities(['Wheelchair accessible']);
    setSelectedIssueId('closed');

    if (!isReport) {
      const coords = userLocation ?? mapCenter;
      if (coords) {
        setLoadingAddr(true);
        reverseGeocodeNominatim(coords)
          .then((addr) => setAddress(addr))
          .finally(() => setLoadingAddr(false));
      } else {
        setAddress('');
      }
    }
  }, [visible, isReport, userLocation, mapCenter]);

  const toggleFacility = (fac: string) => {
    setFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
    );
  };

  const handlePickPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Photo library permission needed', '📷');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      if (!res.canceled && res.assets[0]?.uri) {
        setPhotoUris([res.assets[0].uri]);
        showToast('Photo attached!', '📸');
      }
    } catch {
      showToast('Could not open photo picker', '📷');
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);

    try {
      if (isReport && reportToilet) {
        const issue =
          REPORT_ISSUES.find((i) => i.id === selectedIssueId) ??
          REPORT_ISSUES[0];
        const pts = await submitStatusReport({
          toiletId: reportToilet.id,
          status: issue.status,
          reason: issue.statusText,
          photoUri: photoUris[0],
        });
        onClose();
        showToast(`Status report submitted! +${pts} pts`, '🎉');
        return;
      }

      if (!name.trim()) {
        showToast('Please enter a place name', '✏️');
        setSubmitting(false);
        return;
      }

      let coords = userLocation ?? mapCenter;
      if (!coords) {
        coords = await requestGpsLocation(false);
      }
      if (!coords) {
        showToast('GPS or map location needed to drop pin', '📍');
        setSubmitting(false);
        return;
      }

      const { pointsEarned } = await addNewToilet({
        name: name.trim(),
        address:
          address.trim() ||
          `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`,
        latitude: coords.latitude,
        longitude: coords.longitude,
        price,
        facilities,
        initialRating,
        photoUris,
      });
      onClose();
      showToast(`Restroom published! +${pointsEarned} pts`, '🎉');
    } finally {
      setSubmitting(false);
    }
  };

  const activeCoords = userLocation ?? mapCenter;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View
          style={[
            styles.header,
            {
              backgroundColor: theme.card,
              borderBottomColor: theme.border,
              paddingTop: Math.max(12, insets.top + 6),
            },
          ]}
        >
          <TouchableOpacity
            onPress={onClose}
            style={[styles.closeBtn, { backgroundColor: theme.cardMuted }]}
          >
            <Text style={{ color: theme.text, fontWeight: 'bold' }}>✕</Text>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            {isReport ? 'Report Status / Issue' : 'Add a New Toilet (+30 pts)'}
          </Text>
          <View style={{ width: 38 }} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollBody}
        >
          {isReport && reportToilet ? (
            <>
              <View style={styles.reportBanner}>
                <Text style={styles.reportBannerText}>
                  Reporting an issue for{' '}
                  <Text style={{ fontFamily: FONTS.sansBold }}>
                    {reportToilet.name}
                  </Text>{' '}
                  earns <Text style={{ fontFamily: FONTS.sansBold }}>+10 pts</Text>{' '}
                  and saves others a wasted trip.
                </Text>
              </View>

              <Text style={[styles.label, { color: theme.text }]}>
                What needs updating?
              </Text>
              <View style={styles.issueGrid}>
                {REPORT_ISSUES.map((issue) => {
                  const selected = selectedIssueId === issue.id;
                  return (
                    <TouchableOpacity
                      key={issue.id}
                      onPress={() => setSelectedIssueId(issue.id)}
                      style={[
                        styles.issueCard,
                        {
                          backgroundColor: theme.card,
                          borderColor: selected ? COLORS.brand : theme.border,
                          borderWidth: selected ? 2 : 1,
                        },
                      ]}
                    >
                      <Text style={styles.issueEmoji}>{issue.emoji}</Text>
                      <Text style={[styles.issueLabel, { color: theme.text }]}>
                        {issue.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              <View>
                <Text style={[styles.label, { color: theme.text }]}>
                  Place Name
                </Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g., City Library Public Restroom"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.card,
                      borderColor: theme.border,
                      color: theme.text,
                    },
                  ]}
                />
              </View>

              <View>
                <Text style={[styles.label, { color: theme.text }]}>
                  Address / Landmark
                </Text>
                <View style={{ position: 'relative' }}>
                  <TextInput
                    value={address}
                    onChangeText={setAddress}
                    placeholder="Auto-detected from GPS or type street..."
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.card,
                        borderColor: theme.border,
                        color: theme.text,
                      },
                    ]}
                  />
                  {loadingAddr && (
                    <ActivityIndicator
                      size="small"
                      color={COLORS.brand}
                      style={{ position: 'absolute', right: 12, top: 14 }}
                    />
                  )}
                </View>
              </View>

              <View
                style={[
                  styles.pinPreview,
                  { backgroundColor: theme.mapBg, borderColor: theme.border },
                ]}
              >
                <View style={styles.pinLockPill}>
                  <Text style={styles.pinLockText}>
                    {activeCoords
                      ? `📍 Pin Locked: ${activeCoords.latitude.toFixed(
                          4
                        )}, ${activeCoords.longitude.toFixed(4)}`
                      : '📍 Tap publish to use current GPS'}
                  </Text>
                </View>
              </View>

              <View>
                <Text style={[styles.label, { color: theme.text }]}>
                  Access Type
                </Text>
                <View style={styles.row3}>
                  {(['Free', 'Customers Only', 'Paid'] as PriceType[]).map(
                    (p) => {
                      const active = price === p;
                      return (
                        <TouchableOpacity
                          key={p}
                          onPress={() => setPrice(p)}
                          style={[
                            styles.choicePill,
                            {
                              backgroundColor: active
                                ? COLORS.brand
                                : theme.card,
                              borderColor: active ? COLORS.brand : theme.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.choiceText,
                              { color: active ? '#FFFFFF' : theme.text },
                            ]}
                          >
                            {p}
                          </Text>
                        </TouchableOpacity>
                      );
                    }
                  )}
                </View>
              </View>

              <View>
                <Text style={[styles.label, { color: theme.text }]}>
                  Initial Cleanliness
                </Text>
                <View style={styles.row3}>
                  {[
                    { score: 5, label: '5 ★ Spotless' },
                    { score: 4, label: '4 ★ Good' },
                    { score: 3, label: '3 ★ Okay' },
                  ].map((item) => {
                    const active = initialRating === item.score;
                    return (
                      <TouchableOpacity
                        key={item.score}
                        onPress={() => setInitialRating(item.score)}
                        style={[
                          styles.choicePill,
                          {
                            backgroundColor: active ? COLORS.brand : theme.card,
                            borderColor: active ? COLORS.brand : theme.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.choiceText,
                            { color: active ? '#FFFFFF' : theme.text },
                          ]}
                        >
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View>
                <Text style={[styles.label, { color: theme.text }]}>
                  Facilities
                </Text>
                <View style={styles.facWrap}>
                  {FACILITY_OPTIONS.map((fac) => {
                    const active = facilities.includes(fac);
                    return (
                      <TouchableOpacity
                        key={fac}
                        onPress={() => toggleFacility(fac)}
                        style={[
                          styles.facChip,
                          {
                            backgroundColor: active
                              ? 'rgba(14,165,164,0.14)'
                              : theme.card,
                            borderColor: active ? COLORS.brand : theme.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.facText,
                            { color: active ? COLORS.brand : theme.textSecondary },
                          ]}
                        >
                          {active ? '✓ ' : ''}
                          {fac}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </>
          )}

          {/* Photo Evidence */}
          <View>
            <Text style={[styles.label, { color: theme.text }]}>
              Add Photo Evidence {photoUris.length > 0 ? '(+15 bonus pts)' : ''}
            </Text>
            <TouchableOpacity
              onPress={handlePickPhoto}
              style={[
                styles.photoDropzone,
                { borderColor: theme.border, backgroundColor: theme.card },
              ]}
            >
              {photoUris[0] ? (
                <Image
                  source={{ uri: photoUris[0] }}
                  style={styles.uploadedPreview}
                />
              ) : (
                <>
                  <Text style={{ fontSize: 24, marginBottom: 4 }}>📷</Text>
                  <Text style={[styles.photoDropText, { color: theme.textMuted }]}>
                    Tap to upload entrance or sink photo
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>

        <View
          style={[
            styles.footer,
            {
              backgroundColor: theme.card,
              borderTopColor: theme.border,
              paddingBottom: Math.max(14, insets.bottom),
            },
          ]}
        >
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={submitting}
            style={styles.submitBtn}
          >
            <Text style={styles.submitBtnText}>
              {submitting
                ? 'Saving...'
                : isReport
                ? 'Submit Report (+10 pts)'
                : `Publish Toilet (+${photoUris.length > 0 ? 45 : 30} pts)`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 16,
  },
  scrollBody: {
    padding: 16,
    gap: 16,
    paddingBottom: 28,
  },
  reportBanner: {
    borderRadius: 16,
    padding: 14,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  reportBannerText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    color: '#B45309',
    lineHeight: 18,
  },
  label: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
    marginBottom: 6,
  },
  issueGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  issueCard: {
    width: '48%',
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  issueEmoji: {
    fontSize: 20,
  },
  issueLabel: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  input: {
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
  },
  pinPreview: {
    height: 76,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinLockPill: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  pinLockText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  row3: {
    flexDirection: 'row',
    gap: 8,
  },
  choicePill: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  facWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  facChip: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  facText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  photoDropzone: {
    height: 96,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoDropText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  uploadedPreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  submitBtn: {
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
});
