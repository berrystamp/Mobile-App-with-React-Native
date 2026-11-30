import type { Design } from "@/types";

export interface DraftMock {
  id: number;
  name: string;
  imagePath: string;
  price: number;
}

export interface CustomDesignDraft {
  designFor: string;
  designTheme: string;
  items: string[];
  sourceDesignId?: number;
  sourceDesignTitle?: string;
  sourceDesignImage?: string;
  designerId?: number;
  designerName?: string;
  /** Mocks available on the source product — used to let the user pick one */
  availableMocks?: DraftMock[];
  /** The mock id the user selected (from availableMocks) */
  selectedMockId?: number;
}

export interface CustomDesignRecord {
  id: string;
  title: string;
  designerName: string;
  price: number;
  createdAt: string;
  imagePath: string;
  designId: number;
}

export const DEFAULT_DESIGN_CATEGORIES = [
  "Birthday Ceremony",
  "Matriculation Ceremony",
  "Personal Item",
  "Fashion Show",
  "Business Promotion",
  "Retreat",
  "Workshop",
  "Game/Sports",
  "Graduation Ceremony",
  "Wedding Ceremony",
  "Naming Ceremony",
  "Induction Ceremony",
  "Commercial Merchandise",
  "Branding and logo",
  "Burial Ceremony",
  "Seminar/Career Events",
  "Pagentry",
  "Gala & Award Ceremony",
  "Dedication Ceremony",
  "Baby Shower",
  "Festival/Carnival",
  "Education Events",
  "Entertainment Events",
  "Political Events",
  "Book Cover & Magazines",
  "Exhibtion",
  "Agricultural events",
  "Conference & Expo",
  "Tourism",
  "Fair",
  "Others",
] as const;

export const DEFAULT_DESIGN_THEMES = [
  "Fun",
  "Minimal",
  "Typographic",
  "Masculine",
  "Kiddies",
  "Conceptual",
  "Abstract",
  "Feminine",
  "Nature",
] as const;

export const DEFAULT_PRINT_ITEMS = [
  "Flier",
  "Sweat shirt",
  "Hoodie",
  "Cap",
  "Tshirt",
  "Flask",
  "Umbrella",
  "Water bottle",
  "Socks",
  "Pen",
  "Books",
  "Keyholder",
  "Bag",
  "Sticker",
  "Short pant",
  "Phone case",
  "Pillow",
  "Picture frame",
  "Banner",
  "Card",
  "Equipment",
  "Others",
] as const;

const absoluteImage = (path?: string) => {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `https://berrystamp-backend-production.up.railway.app/${path.replace(/^\/+/, "")}`;
};

export const toCustomDesignRecord = (design: Design): CustomDesignRecord => {
  const createdDate =
    design.createdAt || design.updatedAt || new Date().toISOString();
  const mockPrice = design.mocks
    .map((m) => m.price)
    .filter((price) => price > 0);
  const price = mockPrice.length ? Math.min(...mockPrice) : design.amount || 0;

  return {
    id: String(design.id),
    title: design.title,
    designerName:
      design.designerName ||
      `${design.profile.firstName} ${design.profile.lastName}`.trim() ||
      design.profile.username,
    price,
    createdAt: createdDate,
    imagePath: absoluteImage(design.imagePath),
    designId: design.id,
  };
};

export const encodeDraft = (draft: CustomDesignDraft) =>
  encodeURIComponent(JSON.stringify(draft));

export const decodeDraft = (value?: string): CustomDesignDraft | null => {
  if (!value) return null;

  try {
    const parsed = JSON.parse(decodeURIComponent(value));
    if (!parsed || typeof parsed !== "object") return null;

    const availableMocks: DraftMock[] | undefined = Array.isArray(parsed.availableMocks)
      ? parsed.availableMocks
        .filter((m: unknown) => m && typeof m === "object")
        .map((m: any) => ({
          id: Number(m.id),
          name: typeof m.name === "string" ? m.name : "",
          imagePath: typeof m.imagePath === "string" ? m.imagePath : "",
          price: Number(m.price) || 0,
        }))
      : undefined;

    return {
      designFor: typeof parsed.designFor === "string" ? parsed.designFor : "",
      designTheme:
        typeof parsed.designTheme === "string" ? parsed.designTheme : "",
      items: Array.isArray(parsed.items)
        ? parsed.items.filter(
          (item: unknown): item is string => typeof item === "string",
        )
        : [],
      sourceDesignId: Number.isFinite(Number(parsed.sourceDesignId))
        ? Number(parsed.sourceDesignId)
        : undefined,
      sourceDesignTitle:
        typeof parsed.sourceDesignTitle === "string"
          ? parsed.sourceDesignTitle
          : undefined,
      sourceDesignImage:
        typeof parsed.sourceDesignImage === "string"
          ? parsed.sourceDesignImage
          : undefined,
      designerId: Number.isFinite(Number(parsed.designerId))
        ? Number(parsed.designerId)
        : undefined,
      designerName:
        typeof parsed.designerName === "string" ? parsed.designerName : undefined,
      availableMocks: availableMocks?.length ? availableMocks : undefined,
      selectedMockId: Number.isFinite(Number(parsed.selectedMockId))
        ? Number(parsed.selectedMockId)
        : undefined,
    };
  } catch {
    return null;
  }
};
