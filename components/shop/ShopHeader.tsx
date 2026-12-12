import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';

import type { ShopProfile } from './types';
import { toCountLabel } from './utils';

export function ShopHeader({
  profile,
  textColor,
  mutedColor,
  primaryColor,
  borderColor,
  onBack,
  onEdit,
  onMessage,
  onFollow,
  onOpenReviews,
  onOpenFollowers,
  onOpenFollowing,
  readOnly = false,
  followLoading = false,
}: {
  profile: ShopProfile;
  textColor: string;
  mutedColor: string;
  primaryColor: string;
  borderColor: string;
  onBack: () => void;
  onEdit: () => void;
  onMessage?: () => void;
  onFollow?: () => void;
  onOpenReviews: () => void;
  onOpenFollowers: () => void;
  onOpenFollowing: () => void;
  readOnly?: boolean;
  followLoading?: boolean;
}) {
  const isPrinterShop = String(profile.profileType || '').toUpperCase() === 'PRINTER';
  const displayName = String(profile.fullName || profile.username || '').trim();
  const initials =
    displayName
      .replace(/[^A-Za-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'B';
  return (
    <>
      <View style={{ height: 200, position: 'relative' }}>
        {profile.cover ? (
          <Image source={{ uri: profile.cover }} style={{ width: '100%', height: '100%' }} />
        ) : (
          <LinearGradient
            colors={['#2E2178', '#4A34A7', '#7C66E6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
          >
            <View style={{ position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.06)', top: -70, right: -50 }} />
            <View style={{ position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.05)', bottom: -60, left: -30 }} />
            <Ionicons
              name={isPrinterShop ? 'print-outline' : 'color-palette-outline'}
              size={64}
              color="rgba(255,255,255,0.35)"
            />
          </LinearGradient>
        )}
        <View style={{ position: 'absolute', top: 52, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
          <TouchableOpacity onPress={onBack} style={iconBtn}>
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </TouchableOpacity>
          {readOnly ? (
            <View style={{ width: 36, height: 36 }} />
          ) : (
            <TouchableOpacity onPress={onEdit} style={iconBtn}>
              <Ionicons name="create-outline" size={20} color="#fff" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {profile.avatar ? (
        <Image source={{ uri: profile.avatar }} style={{ width: 72, height: 72, borderRadius: 36, marginTop: -34, borderWidth: 3, borderColor: '#fff' }} />
      ) : (
        <View style={{ width: 72, height: 72, borderRadius: 36, marginTop: -34, borderWidth: 3, borderColor: '#fff', backgroundColor: primaryColor, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 26, fontWeight: '700' }}>{initials}</Text>
        </View>
      )}

      <View style={{ marginTop: 10, paddingHorizontal: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: textColor, fontSize: 24, fontWeight: '700', flex: 1 }}>{profile.username}</Text>
        {readOnly ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 12 }}>
            <TouchableOpacity
              onPress={onMessage}
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                borderWidth: 1,
                borderColor,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 10,
              }}>
              <Ionicons name="mail-outline" size={16} color={primaryColor} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onFollow}
              disabled={followLoading}
              style={{
                minWidth: 86,
                paddingHorizontal: 18,
                height: 34,
                borderRadius: 17,
                backgroundColor: profile.isFollowing ? '#FFFFFF' : primaryColor,
                borderWidth: 1,
                borderColor: primaryColor,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: followLoading ? 0.7 : 1,
              }}>
              <Text style={{ color: profile.isFollowing ? primaryColor : '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                {followLoading ? '...' : profile.isFollowing ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity onPress={onOpenReviews}>
            <Text style={{ color: primaryColor, fontSize: 14 }}>{toCountLabel(profile.reviews, 'review')}</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ marginTop: 8, paddingHorizontal:10, flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ color: textColor, fontSize: 14 }}>{toCountLabel(profile.uploads, 'design')}</Text>
        <Text style={{ color: primaryColor, marginHorizontal: 6 }}>|</Text>
        <TouchableOpacity onPress={onOpenFollowers}>
          <Text style={{ color: primaryColor, fontSize: 14 }}>{toCountLabel(profile.followers, 'follower')}</Text>
        </TouchableOpacity>
        <Text style={{ color: primaryColor, marginHorizontal: 6 }}>|</Text>
        <TouchableOpacity onPress={onOpenFollowing}>
          <Text style={{ color: primaryColor, fontSize: 14 }}>{toCountLabel(profile.following, 'following')}</Text>
        </TouchableOpacity>
      </View>

      <Text style={{ marginTop: 10, paddingHorizontal: 10, color: mutedColor, fontSize: 14, lineHeight: 20 }} numberOfLines={2}>
        {profile.bio || 'Tell people what your shop creates and the kind of projects you are open to.'}
      </Text>

      <View style={{ marginTop: 10, paddingHorizontal: 5, flexDirection: 'row', flexWrap: 'wrap' }}>
        {profile.categories.slice(0, 6).map((item) => (
          <View key={item} style={{ borderWidth: 1, borderColor, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, marginRight: 8, marginBottom: 8 }}>
            <Text style={{ color: mutedColor, fontSize: 12 }}>{item}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

const iconBtn = {
  width: 36,
  height: 36,
  borderRadius: 18,
  backgroundColor: 'rgba(0,0,0,0.35)',
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};
