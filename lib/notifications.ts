export type NotificationTarget =
  | { pathname: '/order/[id]'; params: { id: string } }
  | { pathname: '/products'; params: { designId: string } }
  | { pathname: '/messages' }
  | { pathname: '/profile' };

export const extractNotificationList = (response: any): any[] => {
  const body = response?.responseBody ?? response?.data?.responseBody ?? response?.data ?? response;
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.content)) return body.content;
  return [];
};

export const notificationCategory = (item: any): string =>
  String(item?.category || item?.type || 'GENERAL').toUpperCase();

export const notificationDate = (item: any): string | undefined =>
  item?.createdDate || item?.createdAt || item?.updatedAt || item?.readDateTime || undefined;

export const isNotificationRead = (item: any): boolean => Boolean(item?.read ?? item?.isRead ?? false);

export const getNotificationTarget = (category: string, objectId?: string | number | null): NotificationTarget | null => {
  const id = objectId === undefined || objectId === null ? '' : String(objectId).trim();
  const cat = String(category || '').toUpperCase();
  if (cat.includes('ORDER') && id) return { pathname: '/order/[id]', params: { id } };
  if (cat.includes('DESIGN') && id) return { pathname: '/products', params: { designId: id } };
  if (cat.includes('CONVERSATION') || cat.includes('DIRECT') || cat.includes('MESSAGE') || cat.includes('CHAT')) {
    return { pathname: '/messages' };
  }
  if (cat.includes('PROFILE')) return { pathname: '/profile' };
  return null;
};
