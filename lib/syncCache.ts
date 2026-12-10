import { normalizeDesignListResponse } from '@/lib/designs';
import {
  getCachedCategories,
  getCachedFavoriteDesigns,
  saveCachedCategories,
  saveCachedFavoriteDesigns,
  type CachedCategories,
} from '@/lib/localStorage';
import ApiService from '@/services/apiClient';
import type { Design } from '@/types';

/**
 * Fetch product and design categories from the backend and persist them in AsyncStorage.
 * Never embeds mock/hardcoded category lists.
 */
export async function syncCategoriesInBackground(): Promise<CachedCategories> {
  const [taxonomyResponse, designResponse] = await Promise.all([
    ApiService.getDesignTaxonomy().catch(() => null),
    ApiService.getDesigns({ page: 0, size: 100 }).catch(() => null),
  ]);

  const designs = normalizeDesignListResponse(designResponse);
  const taxonomyBody = taxonomyResponse?.responseBody || taxonomyResponse?.data || taxonomyResponse || {};

  const taxonomyProductCats = [
    taxonomyBody.productCategories,
    taxonomyBody.mockCategories,
    taxonomyBody.products,
  ]
    .flatMap((bucket: any) => (Array.isArray(bucket) ? bucket : []))
    .map((val: any) => (typeof val === 'string' ? val : val?.name || val?.category || val?.label))
    .map((v: any) => String(v || '').trim())
    .filter(Boolean);

  const designMockCats = designs
    .flatMap((design) => design.mocks.map((mock) => mock.category))
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  const taxonomyDesignCats = [
    taxonomyBody.categories,
    taxonomyBody.designCategories,
    taxonomyBody.interests,
  ]
    .flatMap((bucket: any) => (Array.isArray(bucket) ? bucket : []))
    .map((val: any) => (typeof val === 'string' ? val : val?.name || val?.category || val?.label))
    .map((v: any) => String(v || '').trim())
    .filter(Boolean);

  const designCats = designs
    .flatMap((design) => design.categories || [])
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  const productCategories = Array.from(new Set([...taxonomyProductCats, ...designMockCats])).sort((a, b) =>
    a.localeCompare(b),
  );
  const designCategories = Array.from(new Set([...taxonomyDesignCats, ...designCats])).sort((a, b) =>
    a.localeCompare(b),
  );

  if (productCategories.length > 0 || designCategories.length > 0) {
    const existing = await getCachedCategories();
    const merged: CachedCategories = {
      productCategories: productCategories.length > 0 ? productCategories : existing.productCategories,
      designCategories: designCategories.length > 0 ? designCategories : existing.designCategories,
    };
    await saveCachedCategories(merged);
    return merged;
  }

  return getCachedCategories();
}

/**
 * Fetch user's favorite designs from the backend and persist both designs and liked IDs in AsyncStorage.
 */
export async function syncFavoritesInBackground(): Promise<Design[]> {
  try {
    const favoriteRes = await ApiService.getFavoriteDesigns(100, 0);
    const favoriteDesigns = normalizeDesignListResponse(favoriteRes).map((design) => ({
      ...design,
      liked: true,
    }));
    await saveCachedFavoriteDesigns(favoriteDesigns);
    return favoriteDesigns;
  } catch {
    return getCachedFavoriteDesigns();
  }
}
