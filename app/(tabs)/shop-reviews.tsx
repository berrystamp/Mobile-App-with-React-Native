import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from 'react-native';

import { useAppAlert } from '@/components/common/AppAlert';
import ApiService from '@/services/apiClient';
import { FALLBACK_AVATAR, toAbsoluteImage, toDisplayName, unwrapList } from '@/components/shop/utils';

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

function StarPicker({
  label,
  value,
  onChange,
  textColor,
  mutedColor,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  textColor: string;
  mutedColor: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ color: textColor, fontSize: 14, fontWeight: '600' }}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {STAR_VALUES.map((star) => (
          <TouchableOpacity key={star} onPress={() => onChange(star)} hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}>
            <Ionicons
              name={star <= value ? 'star' : 'star-outline'}
              size={22}
              color={star <= value ? '#F5A623' : mutedColor}
            />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

export default function ShopReviewsScreen() {
  const router = useRouter();
  const { profileId, canRate, providerName } = useLocalSearchParams<{
    profileId?: string;
    canRate?: string;
    providerName?: string;
  }>();
  const isDark = useColorScheme() === 'dark';
  const { show: showAlert, element: alertElement } = useAppAlert();
  const [loading, setLoading] = useState(true);
  const [reviews, setReviews] = useState<any[]>([]);
  const [rateModalOpen, setRateModalOpen] = useState(canRate === '1' && Boolean(profileId));
  const [submitting, setSubmitting] = useState(false);
  const [service, setService] = useState(5);
  const [deliveryTime, setDeliveryTime] = useState(5);
  const [communication, setCommunication] = useState(5);
  const [recommendation, setRecommendation] = useState(5);
  const [comment, setComment] = useState('');

  const theme = {
    background: isDark ? '#111113' : '#F6F6F8',
    surface: isDark ? '#1A1A1E' : '#FFFFFF',
    text: isDark ? '#F3F3F5' : '#282433',
    muted: isDark ? '#A9A9B1' : '#7A7687',
    border: isDark ? '#2B2B31' : '#E9E6F3',
    input: isDark ? '#232329' : '#F2F0F8',
    primary: '#4732A1',
  };

  const load = useCallback(async () => {
    setLoading(true);
    const response = await ApiService.getShopReviews(profileId, 0, 60).catch(() => ({ responseBody: { content: [] } }));
    setReviews(unwrapList(response));
    setLoading(false);
  }, [profileId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleSubmitRating = async () => {
    const targetId = Number(profileId);
    if (!targetId || Number.isNaN(targetId)) {
      showAlert({ type: 'error', title: 'Unable to submit', message: 'Missing provider profile ID.' });
      return;
    }
    if (!comment.trim()) {
      showAlert({ type: 'warning', title: 'Review required', message: 'Please write a short comment about your experience.' });
      return;
    }

    setSubmitting(true);
    try {
      await ApiService.rateProfile({
        profileId: targetId,
        comment: comment.trim(),
        service,
        deliveryTime,
        recommendation,
        communication,
      });
      setRateModalOpen(false);
      setComment('');
      showAlert({ type: 'success', title: 'Review submitted', message: 'Thank you for rating!' });
      await load();
    } catch (error: any) {
      showAlert({
        type: 'error',
        title: 'Rating failed',
        message: error?.response?.data?.responseMessage || error?.message || 'Could not submit your review. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      {alertElement}
      <View style={{ paddingTop: 52, paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Ionicons name="arrow-back" size={20} color={theme.text} onPress={() => router.back()} />
        <Text style={{ color: theme.text, fontSize: 18, fontWeight: '600' }}>Review</Text>
        {profileId ? (
          <TouchableOpacity onPress={() => setRateModalOpen(true)}>
            <Text style={{ color: theme.primary, fontSize: 14, fontWeight: '700' }}>Rate</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 32 }} />
        )}
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="large" color={theme.primary} /></View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16 }}>
          {reviews.map((item: any, index) => {
            const reviewer =
              item?.ratingUser ||
              item?.reviewer ||
              item?.customer ||
              item?.fromProfile ||
              item?.profile ||
              item?.user ||
              item?.author ||
              {};
            const author = toDisplayName(reviewer);
            const reviewText = String(item?.comment || item?.review || item?.message || '');
            const avgCriteria =
              item?.service || item?.deliveryTime || item?.communication || item?.recommendation
                ? [item?.service, item?.deliveryTime, item?.communication, item?.recommendation]
                    .map((n) => Number(n))
                    .filter((n) => Number.isFinite(n) && n > 0)
                : [];
            const computedAvg =
              avgCriteria.length > 0
                ? avgCriteria.reduce((sum, n) => sum + n, 0) / avgCriteria.length
                : 0;
            const stars = Number(item?.stars || item?.rating || item?.rate || item?.avgRating || computedAvg || 0);
            const avatar = toAbsoluteImage(
              reviewer?.profileImage?.url ||
                reviewer?.profilePic ||
                reviewer?.profilePicturePath ||
                item?.avatar,
            );

            return (
              <View key={`${item?.id || index}`} style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface }}>
                <Image source={avatar ? { uri: avatar } : FALLBACK_AVATAR} style={{ width: 42, height: 42, borderRadius: 21 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontSize: 16, fontWeight: '600' }}>{author}</Text>
                  <Text style={{ color: '#F5A623', fontSize: 13, marginTop: 2 }}>{'★'.repeat(Math.max(0, Math.min(5, Math.round(stars))))}</Text>
                  <Text style={{ color: theme.text, fontSize: 15, lineHeight: 22, marginTop: 8 }}>{reviewText || 'No comment provided.'}</Text>
                </View>
              </View>
            );
          })}
          {!reviews.length ? <Text style={{ color: theme.muted, textAlign: 'center', marginTop: 24 }}>No reviews yet.</Text> : null}
        </ScrollView>
      )}

      <Modal visible={rateModalOpen} transparent animationType="slide" onRequestClose={() => setRateModalOpen(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}
        >
          <View style={{ backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 34, maxHeight: '88%' }}>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <Text style={{ color: theme.text, fontSize: 18, fontWeight: '700' }}>
                  Rate {providerName || 'Provider'}
                </Text>
                <TouchableOpacity onPress={() => setRateModalOpen(false)}>
                  <Ionicons name="close" size={22} color={theme.muted} />
                </TouchableOpacity>
              </View>

              <StarPicker label="Service quality" value={service} onChange={setService} textColor={theme.text} mutedColor={theme.muted} />
              <StarPicker label="Delivery time" value={deliveryTime} onChange={setDeliveryTime} textColor={theme.text} mutedColor={theme.muted} />
              <StarPicker label="Communication" value={communication} onChange={setCommunication} textColor={theme.text} mutedColor={theme.muted} />
              <StarPicker label="Recommendation" value={recommendation} onChange={setRecommendation} textColor={theme.text} mutedColor={theme.muted} />

              <TextInput
                value={comment}
                onChangeText={setComment}
                placeholder="Write your review..."
                placeholderTextColor={theme.muted}
                multiline
                style={{
                  backgroundColor: theme.input,
                  color: theme.text,
                  borderRadius: 12,
                  padding: 12,
                  height: 96,
                  textAlignVertical: 'top',
                  marginTop: 12,
                  marginBottom: 16,
                }}
              />

              <TouchableOpacity
                onPress={handleSubmitRating}
                disabled={submitting}
                style={{
                  backgroundColor: theme.primary,
                  borderRadius: 24,
                  paddingVertical: 14,
                  alignItems: 'center',
                  opacity: submitting ? 0.7 : 1,
                }}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>Submit Review</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
