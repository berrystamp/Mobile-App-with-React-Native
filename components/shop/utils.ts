import { normalizeDesignListResponse } from "@/lib/designs";
import {
  mergeUserAndProfile,
  normalizePaymentDetails,
  normalizeProfileResponse,
} from "@/lib/profile";
import ApiService from "@/services/apiClient";
import type { User } from "@/types";
import type { CollectionItem, GalleryItem, ReviewItem, ShopData } from "./types";

const API_ORIGIN = "https://berrystamp-backend-production.up.railway.app";
export const FALLBACK_COVER = require("@/assets/splash-dark.png");
export const FALLBACK_AVATAR = require("@/assets/logo01.png");

export const toAbsoluteImage = (path?: string) => {
  if (!path || path === "string") return "";
  if (path.startsWith("http") || path.startsWith("file:")) return path;
  return `${API_ORIGIN}/${path.replace(/^\/+/, "")}`;
};

export const unwrapList = (response: any): any[] => {
  const body = response?.responseBody || response?.data || response || {};
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.content)) return body.content;
  if (Array.isArray(body?.ratings)) return body.ratings;
  if (Array.isArray(body?.reviews)) return body.reviews;
  if (Array.isArray(body?.ratingList)) return body.ratingList;
  if (Array.isArray(body?.items)) return body.items;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.results)) return body.results;
  if (Array.isArray(body?.list)) return body.list;
  if (body && typeof body === "object") {
    const firstArray = Object.values(body).find((val) => Array.isArray(val));
    if (Array.isArray(firstArray)) return firstArray;
  }
  return [];
};

export const toDisplayName = (person: any) => {
  const direct = String(person?.name || "").trim();
  if (direct) return direct;
  const built = `${person?.firstName || ""} ${person?.lastName || ""}`.trim();
  return built || person?.username || person?.userName || "User";
};

export const toCountLabel = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

export async function fetchShopData(
  activeRole: "CUSTOMER" | "DESIGNER" | "PRINTER",
  targetProfileId?: number,
): Promise<ShopData> {
  const myProfileResponse = targetProfileId
    ? await ApiService.getUserProfile(targetProfileId).catch(() =>
      ApiService.getMyProfile(),
    )
    : await ApiService.getMyProfile();

  const normalized = normalizeProfileResponse(myProfileResponse);
  const merged = mergeUserAndProfile(normalized);

  // Keep for legacy compatibility if some fields still hide in here
  const roleProfile =
    activeRole === "DESIGNER"
      ? merged.designerProfile
      : activeRole === "PRINTER"
        ? merged.printerProfile
        : merged.customerProfile;

  const insight = roleProfile?.insight || myProfileResponse?.responseBody?.insight || {};

  // The ID is now directly at the root in the flat payload.
  // When viewing as owner (no targetProfileId), prefer the nested role profile's id
  // since merged.id may be the user ID rather than the profile ID used by the API.
  const profileId =
    roleProfile?.profileId ||
    roleProfile?.id ||
    merged.id ||
    targetProfileId;

  // Use the resolved profileId for collections (owner case had undefined here before)
  const collectionsId = targetProfileId ?? profileId;

  const resolvedProfileType = (
    String(
      roleProfile?.profileType ||
        merged.role ||
        myProfileResponse?.responseBody?.profileType ||
        (!targetProfileId ? activeRole : ""),
    ).toUpperCase() || "DESIGNER"
  ) as "CUSTOMER" | "DESIGNER" | "PRINTER";

  const isPrinterShop = resolvedProfileType === "PRINTER";
  const currentUser = (await ApiService.getCurrentUser()) as User | null;
  const isOwnerDesigner = !targetProfileId && activeRole === "DESIGNER";
  const [designsResponse, collectionsResponse, paymentResponse] =
    await Promise.all([
      isPrinterShop
        ? Promise.resolve([])
        : isOwnerDesigner
          ? ApiService.getDesignerDesigns(0, 40).catch(() =>
              ApiService.getDesigns({ page: 0, size: 40, designer: profileId || undefined }),
            )
          : ApiService.getDesigns({ page: 0, size: 40, designer: profileId || undefined }),
      isPrinterShop
        ? Promise.resolve({ content: [] })
        : (targetProfileId
            ? ApiService.getCollections(targetProfileId, 0, 40)
            : ApiService.getMyCollections(0, 40)
          ).catch(() => ({
            content: [],
          })),
      ApiService.getPaymentDetails().catch(() => null),
    ]);

  const [followerResponse, followingResponse, reviewResponse, connectionResponse, galleryResponse] =
    await Promise.all([
      ApiService.getFollowers(profileId || undefined, 0, 100).catch(() => []),
      ApiService.getFollowing(profileId || undefined, 0, 100).catch(() => []),
      ApiService.getShopReviews(profileId || undefined, 0, 50).catch(() => ({
        content: [],
      })),
      targetProfileId
        ? ApiService.getFollowConnection(targetProfileId).catch(() => null)
        : Promise.resolve(null),
      isPrinterShop
        ? ApiService.getProfileGallery(profileId || undefined).catch(() => [])
        : Promise.resolve([]),
    ]);

  const gallery = unwrapList(galleryResponse)
    .map(
      (item: any, index: number): GalleryItem => ({
        id: item?.id ?? `gallery-${index}`,
        imageUrl: toAbsoluteImage(
          item?.image?.url ||
            item?.url ||
            item?.image?.originalUrl ||
            item?.image?.path ||
            "",
        ),
      }),
    )
    .filter((item: GalleryItem) => Boolean(item.imageUrl));

  const designs = normalizeDesignListResponse(designsResponse);
  const collections = unwrapList(collectionsResponse).map(
    (item: any): CollectionItem => ({
      id: item?.id || String(Math.random()),
      name: String(item?.name || item?.title || "Untitled collection"),
      imagePath: toAbsoluteImage(
        item?.coverImage?.url ||
          item?.coverImage?.originalUrl ||
          item?.picture ||
          item?.imagePath ||
          item?.coverPath ||
          item?.designs?.[0]?.imageUrlFront ||
          item?.designs?.[0]?.coverImage?.url ||
          "",
      ),
      description: item.description,
      designCount: Number(
        Array.isArray(item?.designs)
          ? item.designs.length
          : item?.designCount || item?.designsCount || 0,
      ),
    }),
  );

  const reviews = unwrapList(reviewResponse)
    .map(
      (item: any, index: number): ReviewItem => ({
        id: item?.id || `review-${index}`,
        author: toDisplayName(
          item?.ratingUser || item?.profile || item?.user || item?.author || {},
        ),
        avatar: toAbsoluteImage(
          item?.ratingUser?.profileImage?.url ||
          item?.ratingUser?.profilePic ||
          item?.profile?.profilePicturePath ||
          item?.user?.profilePicturePath ||
          item?.avatar,
        ),
        comment: String(item?.comment || item?.review || item?.message || ""),
        stars: Number(item?.stars || item?.rating || item?.rate || 0),
        createdAt: item?.createdAt || item?.date,
      }),
    )
    .filter((item: ReviewItem) => item.comment);

  const followers = unwrapList(followerResponse);
  const following = unwrapList(followingResponse);
  const payment = normalizePaymentDetails(paymentResponse || {});
  const connectionBody = connectionResponse?.responseBody || connectionResponse;
  const isFollowing = Boolean(
    targetProfileId &&
    (typeof connectionBody?.following === "boolean"
      ? connectionBody.following
      : followers.some((item: any) => item?.userId === currentUser?.id)),
  );

  const shopName =
    roleProfile?.name ||
    merged.fullName ||
    "My Shop";

  const resolvedLocation = String(
    merged.address ||
      [merged.city, merged.state].filter(Boolean).join(", ") ||
      roleProfile?.location ||
      roleProfile?.address?.address ||
      [roleProfile?.address?.city, roleProfile?.address?.state].filter(Boolean).join(", ") ||
      "",
  ).trim();

  return {
    profile: {
      profileId,
      profileType: resolvedProfileType,
      fullName: shopName,
      username: merged.username || merged.fullName || "shop",

      // Pull bio and categories from the merged root, fallback to roleProfile
      bio: merged.bio || roleProfile?.bio || "",
      location: resolvedLocation,
      categories: Array.isArray(merged.categories) && merged.categories.length > 0
        ? merged.categories
        : Array.isArray(roleProfile?.categories)
          ? roleProfile.categories
          : [],

      cover: toAbsoluteImage(
        merged.cover ||
        roleProfile?.coverPic ||
        roleProfile?.coverPhotoPath
      ),

      avatar: toAbsoluteImage(
        merged.avatar ||
        roleProfile?.profilePic
      ),

      // Look at the new root properties first, fallback to insight/arrays
      followers: Number(merged.followersCount || insight.totalFollowers || followers.length || 0),
      following: Number(merged.followingCount || insight.totalFollowing || following.length || 0),
      reviews: Number(insight.totalReviews || reviews.length || 0),
      uploads: Number(
        isPrinterShop
          ? gallery.length || insight.totalUploads || 0
          : insight.totalUploads || designs.length || 0,
      ),
      rating: Number(insight?.rating?.avgStars ?? insight?.rating ?? 0) || 0,
      jobSuccess: Number(insight?.jobSuccessPercentage ?? 0) || 0,

      isFollowing,
    },
    designs,
    collections,
    gallery,
    reviews,
    followers,
    following,
    shouldPromptPayment: !Boolean(
      payment.bankName && payment.accountName && payment.accountNumber,
    ),
  };
}
