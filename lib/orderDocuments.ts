import { Share } from "react-native";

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

export function buildAutographHtml(order: any, message?: string) {
  const request = order?.orderRequest || {};
  const orderId = `ORD-WQ${pad(order?.id, 8)}PTH`;
  const verifyCode = `DA${pad(order?.id, 6)}`;
  const verifyUrl = `https://berrystamp.com/verify/${verifyCode}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=132x132&data=${encodeURIComponent(verifyUrl)}`;
  const productName = request?.printRequest?.mockName || order?.title || "Custom Product";
  const buyerName = request?.customerProfile?.name || "@buyer";
  const influencerName = request?.providerProfile?.name || "Creator";
  const note =
    message ||
    request?.message ||
    "Thank you for supporting my collection. Every purchase means the world to me. I truly appreciate your support!";
  const row = (label: string, value: string) =>
    `<div class="row"><div class="label">${esc(label)}</div><div class="value">${esc(value)}</div></div>`;

  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:Arial,Helvetica,sans-serif;background:#e2d4f7;color:#25156e}
.page{width:592px;min-height:1000px;padding:48px;background:#e2d4f7}
.brand{text-align:center;font-size:22px;font-weight:800;color:#2c1978;margin-bottom:28px;letter-spacing:0.5px}
.title{text-align:center;font-size:30px;font-weight:800;color:#21106f;margin-bottom:8px}
.subtitle{text-align:center;font-size:14px;color:#4b3a9a;margin-bottom:28px}
.card{background:#ffffff;border-radius:20px;padding:28px}
.row{padding:12px 0;border-bottom:1px solid #ece6fb}
.label{font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#7a6cc4;margin-bottom:4px}
.value{font-size:16px;font-weight:700;color:#21106f}
.note{margin-top:24px;padding:20px;border-radius:16px;background:#f4eefe;font-size:15px;line-height:1.5;font-style:italic}
.from{margin-top:12px;text-align:right;font-weight:700;font-style:normal;font-size:14px}
.qr-wrap{margin-top:24px;text-align:center}
.qr-wrap img{width:116px;height:116px;border-radius:10px;border:4px solid #ffffff;background:#ffffff}
.qr-label{margin-top:8px;font-size:11px;color:#4b3a9a;font-weight:700;letter-spacing:0.6px;text-transform:uppercase}
.foot{margin-top:18px;text-align:center;font-size:12px;color:#4b3a9a;line-height:1.5}
</style></head><body><div class="page">
<div class="brand">Berrystamp</div>
<div class="title">Digital Autograph</div>
<div class="subtitle">Your digital proof of purchase</div>
<div class="card">
${row("Order ID", orderId)}
${row("Product", productName)}
${row("Purchased by", buyerName)}
${row("Purchase date", formatDay(order?.createdDate))}
<div class="note">${esc(note)}<div class="from">- ${esc(influencerName)}</div></div>
</div>
<div class="qr-wrap">
<img src="${esc(qrUrl)}" alt="Verification QR" />
<div class="qr-label">Scan to verify authenticity</div>
</div>
<div class="foot">Design ownership is issued to the customer. No artist can sell this design to another customer, securing your brand identity and exclusivity of your design.<br/>Verify at ${esc(verifyUrl)}</div>
</div></body></html>`;
}

export function buildDeliveryNoteHtml(order: any) {
  const request = order?.orderRequest || {};
  const printRequest = request?.printRequest || {};
  const printer = request?.providerProfile || {};
  const customer = request?.customerProfile || {};
  const ref = pad(order?.id, 6);
  const trackingId = String(order?.trackingId || order?.trackingCode || `BS-ORD-${ref}`);
  const trackingUrl = `https://berrystamp.com/tracking/${trackingId}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(trackingUrl)}`;
  const address =
    typeof printRequest?.deliveryAddress === "string"
      ? printRequest.deliveryAddress
      : printRequest?.deliveryAddress?.address || printRequest?.deliveryAddress?.name || "";
  const variant = [printRequest?.size, printRequest?.colour].filter(Boolean).join(" / ") || "-";
  const sku = printRequest?.sku || (printRequest?.mockId ? `BS-SKU-${pad(printRequest.mockId, 4)}` : `BS-SKU-${ref}`);
  const box = (title: string, body: string) =>
    `<div class="box"><div class="tag">${esc(title)}</div>${body}</div>`;

  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:Arial,Helvetica,sans-serif;color:#000;padding:28px}
.wrap{border:2px solid #000;border-radius:10px;padding:24px}
.head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #000;padding-bottom:16px;margin-bottom:16px}
.h1{font-size:24px;font-weight:900;text-transform:uppercase}
.dn{font-size:13px;font-weight:800;margin-top:4px}
.meta{text-align:right}
.grid{display:flex;gap:14px;margin-top:14px}
.col{flex:1}
.box{border:2px solid #000;border-radius:10px;padding:14px;margin-top:14px}
.tag{display:inline-block;background:#000;color:#fff;border-radius:6px;padding:6px 10px;font-size:11px;font-weight:900;text-transform:uppercase;margin-bottom:10px}
p{font-size:13px;line-height:1.5}
.b{font-weight:900}
table{width:100%;border-collapse:collapse;margin-top:6px}
th,td{border:1px solid #000;padding:8px;font-size:13px;text-align:left}
th{background:#f2f2f2;text-transform:uppercase;font-size:11px}
.track{display:flex;align-items:center;justify-content:space-between;gap:14px}
.qr{width:96px;height:96px;border:1px solid #000;padding:4px;background:#fff}
.support{margin-top:14px;text-align:center;font-size:12px;color:#333}
</style></head><body><div class="wrap">
<div class="head">
  <div>
    <div class="h1">Delivery Note</div>
    <div class="dn">DN: BS-DN-${esc(ref)}</div>
    <p>Date: ${esc(formatDay(order?.createdDate || order?.createdAt))}</p>
  </div>
  <div class="meta">
    <p class="b">ORDER NO.</p>
    <p class="b">BS-ORD-${esc(ref)}</p>
  </div>
</div>
${box("Sender (Printer)", `<p class="b">${esc(printer.name)}</p><p>${esc(printer.businessAddress || "")}</p><p>${esc([printer.city, printer.state].filter(Boolean).join(", "))}</p><p>${esc(printer.userPhone || "")}</p><p>${esc(printer.userEmail || "")}</p>`)}
${box("Deliver To", `<p class="b">${esc(customer.name)}</p><p>${esc(customer.userPhone || "")}</p><p>${esc(address)}</p><p>${esc(printRequest.landmark || "")}</p>`)}
${box("Scan To Track Your Order", `<div class="track"><div><p class="b">Tracking ID: ${esc(trackingId)}</p><p>${esc(trackingUrl)}</p></div><img class="qr" src="${esc(qrUrl)}" alt="Tracking QR" /></div>`)}
${box("Product Details", `<table><tr><th>Qty</th><th>Product Name</th><th>Variant / Size / Color</th><th>SKU</th></tr><tr><td>${esc(printRequest.quantity ?? "-")}</td><td>${esc(printRequest.mockName || order?.title || "")}</td><td>${esc(variant)}</td><td>${esc(sku)}</td></tr></table>`)}
${box("Notes to Courier", `<p>Please handle with care. Do not leave the package in an unsafe location.<br/>If unable to deliver, please contact the recipient.</p>`)}
${box("Please Inspect Before Sign", `<p>Inspect the package in the presence of the courier before signing to confirm delivery.</p>`)}
<div class="support">Need help? Contact Berrystamp Support: support@berrystamp.com | berrystamp.com</div>
</div></body></html>`;
}
