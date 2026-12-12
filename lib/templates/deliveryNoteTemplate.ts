const esc = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const pad = (value: unknown, size: number) => String(value ?? "").padStart(size, "0");

const BRAND = "<path d=\"M0 0 C2.84 2.66 4.88 5.19 6.78 8.58 C7.28 9.48 7.79 10.38 8.31 11.31 C9.12 12.76 9.12 12.76 9.94 14.25 C10.79 15.78 10.79 15.78 11.66 17.34 C12.85 19.49 14.04 21.64 15.23 23.79 C16.9 26.83 18.59 29.85 20.29 32.87 C60.55 105.35 83.8 187.34 90.19 307.62 C90.19 308.55 90.19 309.48 90.19 310.44 C90.08 373.51 80.35 435.96 61 496 C60.64 497.11 60.29 498.21 59.92 499.36 C36.9 569.94 -0.12 636.51 -48.4 692.93 C-50.73 695.66 -52.96 698.45 -55.19 701.25 C-65.44 713.79 -77.07 725.17 -88.5 736.62 C-89.01 737.14 -89.52 737.66 -90.05 738.19 C-95.86 744.01 -101.74 749.66 -108 755 C-109.61 756.45 -111.21 757.91 -112.81 759.38 C-118.06 764.11 -123.48 768.59 -129 773 C-129.51 773.41 -130.02 773.82 -130.54 774.24 C-208.3 836.55 -300.03 878.79 -469 906 C-470.35 906.09 -470.35 906.09 -471.73 906.18 C-544.4 910.59 -635.41 909.37 -692.79 858.81 C-733.82 821.77 -753.01 759.74 -756 706 C-758.58 652.96 -739.84 600.35 -707 559 C-706.32 558.13 -705.64 557.25 -704.94 556.36 C-690.68 538.45 -674.25 522.76 -656 509 C-655.42 508.55 -654.83 508.11 -654.23 507.65 C-597.53 464.41 -528.81 442.8 -461.81 421.34 C-419.89 407.91 -378.73 393.06 -339 374 C-337.68 373.37 -337.68 373.37 -336.33 372.73 C-322.1 365.94 -308.5 358.15 -295 350 C-294.14 349.48 -293.28 348.96 -292.39 348.43 C-271.22 335.58 -251.42 320.55 -233 304 C-240.87 305.45 -248.57 307.38 -256.3 309.42 C-257.59 309.76 -258.89 310.1 -260.18 310.44 C-262.94 311.16 -265.69 311.89 -268.44 312.62 C-272.81 313.77 -277.19 314.91 -281.56 316.06 C-292.87 319.02 -304.19 321.99 -315.5 324.98 C-339.68 331.36 -363.89 337.58 -388.25 343.25 C-389.66 343.58 -389.66 343.58 -391.1 343.92 C-435.62 354.34 -480.75 362.15 -525.75 370.17 C-551.36 374.74 -576.91 379.47 -602.38 384.76 C-603.45 384.98 -604.52 385.2 -605.62 385.43 C-650.14 394.66 -694.89 405.06 -736 425 C-737.02 425.49 -738.04 425.98 -739.09 426.49 C-774.93 443.89 -809.31 468.4 -834 500 C-834.79 500.97 -835.58 501.94 -836.39 502.95 C-843.45 511.8 -849.35 521.2 -855 531 C-855.41 531.7 -855.81 532.4 -856.23 533.13 C-870.3 557.7 -878.09 585.08 -882 613 C-882.1 613.75 -882.21 614.49 -882.32 615.26 C-885.03 637.95 -884.05 662.58 -880 685 C-879.82 686.04 -879.65 687.07 -879.46 688.14 C-875.07 713.15 -866.88 737.43 -857.32 760.92 C-849 781.71 -849 781.71 -849 791 C-853.38 789.5 -856.91 787.15 -860.62 784.44 C-861.55 783.77 -861.55 783.77 -862.49 783.09 C-871.82 776.28 -880.47 768.78 -889 761 C-890.71 759.48 -892.42 757.96 -894.12 756.44 C-901.23 750.03 -907.84 743.32 -914 736 C-914.44 735.48 -914.89 734.96 -915.35 734.42 C-939.51 706.05 -957.61 673.45 -969 638 C-969.26 637.2 -969.53 636.39 -969.8 635.56 C-977.83 610.82 -981.23 584.82 -981.25 558.88 C-981.25 558.08 -981.25 557.29 -981.25 556.47 C-981.16 486.02 -951.89 422.83 -903 373 C-900.43 370.54 -897.75 368.26 -895 366 C-893.64 364.81 -893.64 364.81 -892.26 363.6 C-877.37 350.59 -861.15 339.79 -844 330 C-843.14 329.51 -842.28 329.01 -841.39 328.5 C-761.99 283.27 -671.09 268.59 -484.67 241.15 C-398.7 229.52 -311.71 215.74 -201 169 C-199.67 168.35 -199.67 168.35 -198.32 167.68 C-172.93 155.05 -149.45 139.23 -127 122 C-126.09 121.3 -126.09 121.3 -125.16 120.59 C-113.13 111.34 -101.64 101.5 -90.46 91.24 C-88.27 89.25 -86.05 87.3 -83.81 85.38 C-80.46 82.47 -77.33 79.38 -74.25 76.19 C-72.38 74.37 -70.48 72.69 -68.5 71 C-63.28 66.46 -58.41 61.56 -53.53 56.66 C-51.94 55.07 -50.35 53.48 -48.76 51.89 C-43.83 46.97 -39.01 42 -34.48 36.7 C-31.47 33.24 -28.13 30.11 -24.84 26.91 C-22.04 24.1 -19.46 21.12 -16.86 18.12 C-13.68 14.5 -10.37 11.01 -7.06 7.5 C-6.04 6.41 -6.04 6.41 -4.99 5.3 C-3.33 3.53 -1.66 1.76 0 0 Z \" fill=\"currentColor\" transform=\"translate(1100,283)\"/><path d=\"M0 0 C1.29 0 2.59 0 3.92 0 C22.99 0.03 41.88 0.32 60.88 2.19 C62.26 2.32 63.64 2.45 65.03 2.58 C140.57 9.76 140.57 9.76 171.88 25.19 C172.87 25.67 173.86 26.15 174.88 26.65 C182.13 30.38 188.51 35.1 194.88 40.19 C196.05 41.11 196.05 41.11 197.25 42.05 C217.67 59.05 229.94 86.11 232.88 112.19 C234.68 133.82 228.24 154.51 214.52 171.28 C203.67 183.87 191.41 194.59 177.88 204.19 C177.2 204.67 176.52 205.16 175.82 205.66 C119.01 246.18 51.73 264.81 -14.93 282.09 C-15.76 282.3 -16.59 282.52 -17.45 282.74 C-25.89 284.93 -34.33 287.11 -42.78 289.27 C-84.75 300.03 -126.23 311.33 -165.25 330.56 C-166.07 330.97 -166.9 331.37 -167.75 331.79 C-168.51 332.18 -169.28 332.56 -170.07 332.96 C-170.74 333.3 -171.4 333.63 -172.09 333.97 C-174.63 335.49 -176.85 337.3 -179.12 339.19 C-178.14 339.04 -177.16 338.89 -176.15 338.73 C-125.34 331.04 -74.2 327.07 -23.01 322.98 C66.8 315.82 157.06 308.27 326.88 233.19 C327.76 232.34 328.65 231.49 329.57 230.62 C340.79 219.1 348.9 204.41 353.88 189.19 C354.1 188.51 354.32 187.83 354.55 187.13 C361.11 166.69 362.46 145.49 363.88 124.19 C391.3 134.78 417.6 163.11 429.31 189.5 C436.31 206.03 436.41 226.5 429.88 243.19 C425.73 253.01 420.6 261.89 413.88 270.19 C413.45 270.72 413.03 271.24 412.6 271.79 C395.72 292.73 374.52 308.88 351.88 323.19 C351.31 323.54 350.75 323.9 350.17 324.27 C321.45 342.29 290.83 356.02 258.88 367.19 C257.36 367.73 257.36 367.73 255.8 368.28 C166.26 399.95 68.35 409.3 -25.43 421.14 C-86.91 428.76 -86.91 428.76 -148.12 438.19 C-149.05 438.35 -149.98 438.5 -150.93 438.67 C-221.61 450.8 -290.76 468.92 -355.12 501.19 C-355.98 501.61 -356.83 502.04 -357.71 502.48 C-399.11 523.24 -441.04 553.05 -470.06 589.63 C-471.92 591.93 -473.86 594.09 -475.88 596.25 C-520.42 646.08 -542.93 713.16 -557.12 777.19 C-557.78 777.19 -558.45 777.19 -559.12 777.19 C-572.45 726.59 -581.55 675.42 -585.12 623.19 C-585.2 622.22 -585.27 621.26 -585.34 620.27 C-590.67 545.74 -580.76 468.81 -526.12 329.19 C-525.68 328.3 -525.24 327.41 -524.78 326.49 C-514.44 305.87 -502.24 286.16 -489.12 267.19 C-488.37 266.1 -488.37 266.1 -487.61 264.99 C-481.43 256.07 -475.08 247.32 -468.38 238.79 C-467.07 237.12 -465.78 235.44 -464.48 233.77 C-455.81 222.58 -446.63 211.87 -437.12 201.39 C-435.36 199.45 -433.65 197.48 -431.94 195.5 C-422.93 185.2 -413.41 175.38 -403.75 165.69 C-402.92 164.85 -402.09 164.01 -401.23 163.15 C-396.92 158.86 -392.54 154.71 -387.93 150.75 C-385.33 148.5 -382.83 146.16 -380.31 143.81 C-375.72 139.57 -371.01 135.53 -366.14 131.61 C-363.93 129.83 -361.73 128.04 -359.55 126.23 C-313.37 88.1 -260.91 57.84 -205.12 36.19 C-204.11 35.79 -203.1 35.4 -202.06 34.99 C-151.98 15.7 -98.55 5.15 -45.12 1.19 C-43.31 1.05 -43.31 1.05 -41.45 0.9 C-27.65 -0.06 -13.83 -0.01 0 0 Z \" fill=\"currentColor\" transform=\"translate(586.125,-0.1875)\"/>";
const ICON = {"store": "<svg viewBox=\"0 0 64 64\" style=\"width:48px;height:56px\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"3\"><path d=\"M12 27v25h40V27M8 27h48l-5-15H13L8 27Z\"/><path d=\"M15 27v-1c0 5 8 5 8 0 0 5 9 5 9 0 0 5 9 5 9 0 0 5 8 5 8 0M25 52V37h14v15\"/></svg>", "person": "<svg viewBox=\"0 0 64 64\" style=\"width:48px;height:56px\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"3\"><circle cx=\"32\" cy=\"21\" r=\"10\"/><path d=\"M13 55c1-13 8-21 19-21s18 8 19 21\"/></svg>", "pin": "<svg viewBox=\"0 0 64 64\" style=\"width:44px;height:48px\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"3\"><path d=\"M32 55S16 40 16 25a16 16 0 1 1 32 0c0 15-16 30-16 30Z\"/><circle cx=\"32\" cy=\"25\" r=\"5\"/></svg>", "clip": "<svg viewBox=\"0 0 64 64\" style=\"width:44px;height:44px\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"3\"><rect x=\"15\" y=\"11\" width=\"34\" height=\"45\" rx=\"4\"/><path d=\"M25 11V7h14v8H25v-4ZM23 28l4 4 8-9M23 43h18M23 49h13\"/></svg>", "head": "<svg viewBox=\"0 0 64 64\" style=\"width:40px;height:40px\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"4\"><path d=\"M13 36V29a19 19 0 0 1 38 0v7M13 35h8v15h-5a3 3 0 0 1-3-3V35Zm38 0h-8v15h5a3 3 0 0 0 3-3V35ZM43 50c-2 5-7 7-13 7\"/></svg>", "badge": "<svg viewBox=\"0 0 64 64\" style=\"width:44px;height:44px\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"3\"><path d=\"m32 6 7 5 9-1 3 9 7 6-4 8 1 9-9 3-5 8-9-3-9 3-5-8-9-3 1-9-4-8 7-6 3-9 9 1 7-5Z\"/><path d=\"m23 31 6 6 13-14\"/></svg>"} as Record<string, string>;
const SOCIAL = "<svg viewBox=\"0 0 24 24\" style=\"width:14px;height:14px\" fill=\"currentColor\"><path d=\"M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z\"/></svg><svg viewBox=\"0 0 24 24\" style=\"width:14px;height:14px\" fill=\"currentColor\"><path d=\"M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z\"/></svg><svg viewBox=\"0 0 24 24\" style=\"width:14px;height:14px\" fill=\"currentColor\"><path d=\"M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z\"/></svg>";

const label = (text: string) => `<span class="label">${esc(text)}</span>`;
const round = (iconKey: string) => `<div class="round">${ICON[iconKey]}</div>`;

export const generateDeliveryNoteHTML = (order: any): string => {
  const printRequest = order?.orderRequest?.printRequest || {};
  const printer = order?.orderRequest?.providerProfile || {};
  const customer = order?.orderRequest?.customerProfile || {};
  const orderRef = pad(order?.id, 6);
  const today = new Date()
    .toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    .toUpperCase();
  const deliveryAddress =
    typeof printRequest?.deliveryAddress === "string"
      ? printRequest.deliveryAddress
      : printRequest?.deliveryAddress?.address || printRequest?.deliveryAddress?.name || "";
  const qr = encodeURIComponent(`https://berrystamp.com/track/BS-ORD-${orderRef}`);

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:system-ui,-apple-system,Arial,sans-serif;color:#000;background:#fff;padding:24px}
.doc{border:2px solid #000;border-radius:10px;padding:32px 28px}
.head{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #000;padding-bottom:24px}
.brand{display:flex;align-items:center;gap:16px}
.brand h1{font-size:30px;font-weight:900;text-transform:uppercase;line-height:1}
.brand p{margin-top:8px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.3em}
.dn h2{font-size:30px;font-weight:900;text-transform:uppercase}
.dn .grid{margin-top:14px;display:grid;grid-template-columns:58px 1fr;row-gap:6px;font-size:14px}
.cols{display:flex;gap:16px;margin-top:20px}
.box{border:2px solid #000;border-radius:10px;padding:0 16px 18px}
.cols .box{flex:1}
.label{display:inline-block;background:#000;color:#fff;border-radius:6px;padding:8px 12px;font-size:11px;font-weight:900;text-transform:uppercase;line-height:1;transform:translateY(-1px)}
.row{display:flex;gap:16px;margin-top:18px;align-items:flex-start}
.round{width:68px;height:68px;flex-shrink:0;border:2px solid #000;border-radius:50%;display:flex;align-items:center;justify-content:center}
.round svg{max-width:70%;max-height:70%}
.txt{font-size:14px;line-height:1.6}
.b{font-weight:900}
.qrbox{display:inline-block;background:#fff;padding:8px;border-radius:4px}
.table-box{margin-top:16px;border:2px solid #000;border-radius:10px;overflow:hidden}
.table-box .lab{height:0}
table{width:100%;border-collapse:collapse;margin-top:34px}
th,td{border:1px solid #000;padding:10px;font-size:13px;text-align:center}
th{text-transform:uppercase;font-size:11px;background:#f5f5f5}
.total{padding:12px 16px;font-size:14px;font-weight:900;text-transform:uppercase}
.notes{margin-top:16px;border:2px solid #000;border-radius:10px;padding:0 16px 16px}
.notes p{margin-top:10px;font-size:14px;line-height:1.6}
.inspect{margin-top:16px;display:flex;gap:16px;align-items:center;border:2px solid #000;border-radius:10px;padding:14px}
.foot{margin-top:16px;display:flex;gap:16px}
.foot>div{flex:1;display:flex;gap:14px;align-items:center}
.social{margin-top:16px;padding-top:14px;border-top:2px solid #000;display:flex;justify-content:space-between;align-items:center;font-size:13px}
.social .icons{display:flex;gap:12px;align-items:center}
</style></head><body><div class="doc">
<div class="head">
  <div class="brand">
    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 1190 1190">${BRAND}</svg>
    <div><h1>Berrystamp</h1><p>Print on demand</p></div>
  </div>
  <div class="dn"><h2>Delivery Note</h2>
    <div class="grid"><span class="b">DN:</span><span>BS-DN-${orderRef}</span><span class="b">DATE:</span><span>${esc(today)}</span></div>
  </div>
</div>

<div class="cols">
  <div class="box">
    ${label("SENDER (PRINTER)")}
    <div class="row">${round("store")}
      <div class="txt"><p class="b">${esc(printer.name)}</p>
        <p>${esc(printer.businessAddress || "45 Industrial Avenue")}<br/>${esc(printer.city || "Lagos")}, ${esc(printer.state || "Nigeria")}.</p>
        <p style="margin-top:10px">${esc(printer.userPhone)}<br/>${esc(printer.userEmail)}</p></div>
    </div>
    <div class="row" style="align-items:center">
      <div class="qrbox"><img width="80" height="80" src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=0&ecc=H&data=${qr}" /></div>
      <div class="txt"><p class="b" style="text-transform:uppercase;line-height:1.2">Scan to track<br/>your order</p>
        <div style="margin-top:14px">${label("Order No.")}</div>
        <p style="margin-top:8px">BS-ORD-${orderRef}</p></div>
    </div>
  </div>
  <div class="box">
    ${label("Deliver To")}
    <div class="row">${round("person")}
      <div class="txt"><p class="b">${esc(customer.name)}</p>
        <p style="margin-top:6px">${esc(customer.userPhone)}</p>
        <p style="margin-top:10px">${esc(deliveryAddress)}</p></div>
    </div>
    <div class="row" style="align-items:center">${round("pin")}
      <div class="txt"><p class="b" style="text-transform:uppercase">Landmark</p>
        <p style="margin-top:6px">${esc(printRequest.landmark || "Near delivery location")}</p></div>
    </div>
  </div>
</div>

<div class="table-box">
  <div class="lab">${label("Product Details")}</div>
  <table>
    <thead><tr><th>Qty</th><th>Product Name</th><th>Variant / Size / Color</th><th>SKU</th></tr></thead>
    <tbody><tr>
      <td>${esc(printRequest.quantity)}</td>
      <td>${esc(printRequest.mockName)}</td>
      <td>${esc(printRequest.size)} / ${esc(printRequest.colour)}</td>
      <td>BST-${orderRef}-${esc(String(printRequest.size || "").substring(0, 1))}</td>
    </tr></tbody>
  </table>
  <p class="total">Total Items: 1</p>
</div>

<div class="notes">
  ${label("Notes to Courier")}
  <p>Please handle with care. Do not leave the package in an unsafe location.<br/>If unable to deliver, please contact the recipient.</p>
</div>

<div class="inspect">${round("clip")}
  <div><p class="b" style="font-size:14px;text-transform:uppercase">Please Inspect Before Sign</p>
  <p style="margin-top:4px;font-size:13px;line-height:1.6">Please inspect your package before signing. If there are any issues with your order or delivery, please contact our support immediately.</p></div>
</div>

<div class="foot">
  <div>${round("head")}<div class="txt"><p class="b" style="text-transform:uppercase">Need Help?</p>
    <p style="font-size:13px">support@berrystamp.com<br/>+234 810 123 4567<br/>Mon - Fri, 9:00 AM - 6:00 PM (WAT)</p></div></div>
  <div>${round("badge")}<div class="txt"><p class="b" style="text-transform:uppercase">Thank You!</p>
    <p style="font-size:13px">Thank you for shopping with Berrystamp.<br/>We appreciate your support.</p></div></div>
</div>

<div class="social">
  <div class="icons">${SOCIAL}<span>@berrystamp</span></div>
  <span>www.berrystamp.com</span>
</div>
</div></body></html>`;
};
