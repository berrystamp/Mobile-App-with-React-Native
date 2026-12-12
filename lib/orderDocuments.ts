import { Share } from "react-native";

import { generateDigitalAutographHTML } from "@/lib/templates/autographTemplate";
import { generateDeliveryNoteHTML } from "@/lib/templates/deliveryNoteTemplate";

const esc = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const pad = (value: unknown, size: number) => String(value ?? "").padStart(size, "0");

const formatDay = (value?: string) => {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return `${pad(date.getDate(), 2)} / ${pad(date.getMonth() + 1, 2)} / ${date.getFullYear()}`;
};

export async function shareHtmlAsPdf(
  html: string,
  fileName: string,
  width = 595,
  height = 842,
) {
  let Print: typeof import("expo-print") | null = null;
  let Sharing: typeof import("expo-sharing") | null = null;
  try {
    Print = require("expo-print");
    Sharing = require("expo-sharing");
  } catch {
    Print = null;
    Sharing = null;
  }

  if (Print?.printToFileAsync && Sharing?.shareAsync) {
    try {
      const { uri } = await Print.printToFileAsync({ html, width, height });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          UTI: "com.adobe.pdf",
          dialogTitle: fileName,
        });
        return;
      }
    } catch {
      // Fall through to plain text share if native PDF modules are unavailable on this binary
    }
  }

  const plainSummary = html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  await Share.share({
    title: fileName,
    message: `${fileName}\n\n${plainSummary}`,
  });
}

export const buildAutographHtml = (order: any, message?: string) =>
  generateDigitalAutographHTML(order, message);

export const buildDeliveryNoteHtml = (order: any) => generateDeliveryNoteHTML(order);

export const AUTOGRAPH_PAGE = { width: 592, height: 1280 };
export const DELIVERY_NOTE_PAGE = { width: 794, height: 1180 };
