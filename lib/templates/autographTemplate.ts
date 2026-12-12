const pad = (value: unknown, size: number) => String(value ?? "").padStart(size, "0");

const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const formatDate = (dateString?: string) => {
  const date = dateString ? new Date(dateString) : new Date();
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  return `${pad(safe.getDate(), 2)} / ${pad(safe.getMonth() + 1, 2)} / ${safe.getFullYear()}`;
};

export const generateDigitalAutographHTML = (order: any, autographMessage?: string): string => {
  const purchaseDate = escapeHtml(formatDate(order?.createdDate));
  const orderId = escapeHtml(`ORD-WQ${pad(order?.id, 8)}PTH`);
  const productName = escapeHtml(order?.orderRequest?.printRequest?.mockName || order?.title || "Custom Product");
  const buyerName = escapeHtml(order?.orderRequest?.customerProfile?.name || "@buyer");
  const message = escapeHtml(
    autographMessage ||
      order?.orderRequest?.message ||
      "Thank you for supporting my collection. Every purchase means the world to me. I truly appreciate your support!",
  );
  const verifyUrl = encodeURIComponent(`https://berrystamp.com/verify/DA${pad(order?.id, 6)}`);

  return `<!DOCTYPE html>  
<html lang="en">  
<head>  
  <meta charset="UTF-8">  
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap" rel="stylesheet">
  <meta  
    name="viewport"  
    content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"  
  >  
  
  <title>BerryStamp Digital Autograph</title>  
  
  <style>  
    * {  
      margin: 0;  
      padding: 0;  
      box-sizing: border-box;  
    }  
  
    html,  
    body {  
      width: 100%;  
      min-height: 100%;  
    }  
  
    body {  
      margin: 0;  
      background: #ffffff;  
      font-family: Arial, Helvetica, sans-serif;  
      color: #25156e;  
    }  
  
    /*  
    =========================================================  
    MAIN MOBILE DESIGN  
    =========================================================  
    */  
  
    .autograph-page {  
      position: relative;  
  
      width: 100%;  
      max-width: 592px;  
  
      min-height: 1280px;  
  
      margin: 0 auto;  
  
      overflow: hidden;  
  
      background: #e2d4f7;  
    }  
  
  
    /*  
    =========================================================  
    SVG BACKGROUND LAYER  
    =========================================================  
    */  
  
    .background-svg {  
      position: absolute;  
  
      inset: 0;  
  
      width: 100%;  
      height: 100%;  
  
      z-index: 0;  
  
      display: block;  
  
      pointer-events: none;  
    }  
  
  
    /*  
    =========================================================  
    CONTENT LAYER  
    =========================================================  
    */  
  
    .content {  
      position: relative;  
  
      z-index: 2;  
  
      width: 100%;  
  
      min-height: 1280px;  
  
      padding: 42px 48px 75px;  
    }  
  
  
    /*  
    =========================================================  
    LOGO  
    =========================================================  
    */  
  
    .logo {  
      display: flex;  
  
      align-items: center;  
      justify-content: center;  
  
      gap: 9px;  
  
      margin-bottom: 47px;  
    }  
  
    .logo-icon {  
      width: 37px;  
      height: 37px;  
  
      border-radius: 50%;  
  
      display: flex;  
      align-items: center;  
      justify-content: center;  
  
      overflow: hidden;
      
      flex-shrink: 0;
    }  
  
    .logo-icon img {  
      width: 100%;  
      height: 100%;  
      object-fit: cover;
      display: block;
    }  
  
    .logo-text {  
      color: #2c1978;  
  
      font-size: 20px;  
  
      font-weight: 800;  
  
      letter-spacing: -0.5px;  
    }  
  
  
    /*  
    =========================================================  
    DIGITAL AUTOGRAPH TITLE  
    =========================================================  
    */  
  
    .title {  
      text-align: center;  
  
      color: #21106f;  
  
      margin-bottom: 27px;  
    }  
  
    .title-main {  
      font-size: 47px;  
  
      line-height: 0.95;  
  
      font-weight: 900;  
  
      letter-spacing: -2px;  
    }  
  
    .title-script {  
      font-family:  
        "Brush Script MT",  
        "Segoe Script",  
        cursive;  
  
      font-size: 68px;  
  
      line-height: 0.9;  
  
      font-weight: 500;  
  
      font-style: italic;  
  
      margin-top: 6px;  
  
      transform: rotate(-3deg);  
  
      white-space: nowrap;  
    }  
  
    .title-line {  
      width: 74%;  
  
      height: 5px;  
  
      margin: 20px auto 0;  
  
      background: #3215a0;  
  
      border-radius: 50%;  
  
      transform: rotate(-5deg);  
    }  
  
  
    /*  
    =========================================================  
    OFFICIAL DIGITAL COLLECTIBLE  
    =========================================================  
    */  
  
    .badge {  
      width: 92%;  
  
      height: 40px;  
  
      margin: 25px auto 28px;  

  
      border-radius: 25px;  
  
      background:  
        linear-gradient(  
          90deg,  
          #4820bc,  
          #2c118e  
        );  
  
      box-shadow:  
        0 8px 18px rgba(55, 22, 150, 0.30);  
  
      color: #fff;  
  
      display: flex;  
  
      align-items: center;  
      justify-content: center;  
  
      gap: 10px;  
  
      font-size: 13px;  
  
      font-weight: 700;  
  
      letter-spacing: 2px;  
    }  
  
    .verified {  
      width: 20px;  
      height: 20px;  
  
      border-radius: 50%;  
  
      background: #fff;  
  
      color: #3c1ba5;  
  
      display: flex;  
  
      align-items: center;  
      justify-content: center;  
  
      font-size: 12px;  
  
      font-weight: 900;  
    }  
  
  
    /*  
    =========================================================  
    SECTION TITLE  
    =========================================================  
    */  
  
    .section-title {  
      width: 100%;  
  
      display: flex;  
  
      align-items: center;  
  
      gap: 10px;  
  
      margin: 18px 0;  
  
      color: #281477;  
  
      font-size: 14px;  
  
      font-weight: 800;  
  
      text-align: center;  
  
      white-space: nowrap;  
    }  
  
    .section-title::before,  
    .section-title::after {  
      content: "";  
  
      height: 1px;  
  
      background: #38209b;  
  
      flex: 1;  
  
      opacity: 0.8;  
    }  
  
  
    /*  
    =========================================================  
    MESSAGE CARD  
    =========================================================  
    */  
  
    .message-card {  
      position: relative;  
  
      border: 1px solid rgba(255, 255, 255, 0.9);  
  
      border-radius: 20px;  
  
      background: rgba(255, 255, 255, 0.28);  
  
      box-shadow:  
        0 10px 25px rgba(68, 34, 150, 0.18),  
        inset 0 1px 5px rgba(255, 255, 255, 0.5);  
  
      padding: 29px 27px 30px;  
  
      margin-bottom: 27px;  
  
      backdrop-filter: blur(3px);  
    }  
  
    .quote {  
      position: absolute;  
  
      color: #3b1ca1;  
  
      font-size: 42px;  
  
      font-weight: 900;  
  
      line-height: 1;  
    }  
  
    .quote.left {  
      top: 12px;  
      left: 17px;  
    }  
  
    .quote.right {  
      right: 17px;  
      bottom: 4px;  
    }  
  
    .message {  
      padding: 3px 10px;  
  
      text-align: center;  
  
      color: #261577;  
      background-color:transparent;
  
      font-size: 16px;  
  
      line-height: 1.55;  
    }  
  
  
    /*  
    =========================================================  
    PURCHASE DETAILS  
    =========================================================  
    */  
  
    .purchase-grid {  
      display: grid;  
  
      grid-template-columns: 1fr 1fr;  
  
      gap: 12px;  
    }  
  
    .info-card {  
      min-height: 88px;  
  
      border-radius: 17px;  
  
      background: rgba(255, 255, 255, 0.48);  
  
      border: 1px solid rgba(255, 255, 255, 0.8);  
  
      box-shadow:  
        0 8px 17px rgba(65, 31, 148, 0.14);  
  
      display: flex;  
  
      align-items: center;  
  
      gap: 12px;  
  
      padding: 13px;  
  
      backdrop-filter: blur(3px);  
    }  
  
    .info-icon {  
      flex: 0 0 45px;  
  
      width: 45px;  
      height: 45px;  
  
      border-radius: 50%;  
  
      background:  
        linear-gradient(  
          145deg,  
          #5c30db,  
          #251076  
        );  
  
      color: #fff;  
  
      display: flex;  
  
      align-items: center;  
      justify-content: center;  
  
      font-size: 24px;
      
      line-height: 1;  
  
      box-shadow:  
        0 5px 10px rgba(48, 18, 137, 0.3);  
    }  
  
    .info-label {  
      margin-bottom: 6px;  
  
      color: #281477;  
  
      font-size: 11px;  
  
      font-weight: 800;  
    }  
  
    .info-value {  
      color: #25156e;  
  
      font-size: 11px;  
  
      word-break: break-word;  
    }  
  
  
    /*  
    =========================================================  
    QR VERIFICATION  
    =========================================================  
    */  
  
    .qr-section {  
      width: 100%;  
  
      min-height: 195px;  
  
      margin-top: 17px;  
  
      border-radius: 22px;  
  
      overflow: hidden;  
  
      background:  
        linear-gradient(  
          110deg,  
          #3d16ae,  
          #251078  
        );  
  
      box-shadow:  
        0 10px 20px rgba(46, 18, 130, 0.25);  
  
      display: flex;  
  
      align-items: center;  
    }  
  
    .qr-box {  
      width: 49%;  
  
      height: 145px;  
  
      display: flex;  
  
      align-items: center;  
      justify-content: center;  
  
      position: relative;  
  
      border-right:  
        1px solid rgba(255, 255, 255, 0.35);  
    }  
  
    .qr-frame {  
      width: 130px;  
      height: 130px;  
  
      padding: 10px;  
  
      border:  
        2px solid #b8a4ff;  
  
      border-radius: 12px;  
  
      background: #fff;  
  
      box-shadow:  
        0 0 20px rgba(163, 131, 255, 0.7);  
    }  
  
    /*  
    Temporary QR placeholder  
    */  
  
    .qr {  
      width: 100%;  
      height: 100%;  
  
      position: relative;  
  
      overflow: hidden;  
  
      background:  
        repeating-linear-gradient(  
          90deg,  
          #111 0px,  
          #111 3px,  
          #fff 3px,  
          #fff 6px  
        ),  
        repeating-linear-gradient(  
          0deg,  
          transparent 0px,  
          transparent 4px,  
          #111 4px,  
          #111 7px  
        );  
    }  
  
  
  
    /*  
    =========================================================  
    QR INFORMATION  
    =========================================================  
    */  
  
    .qr-info {  
      flex: 1;  
  
      padding: 15px;  
  
      color: #fff;  
    }  
  
    .shield {  
      font-size: 38px;  
  
      margin-bottom: 5px;  
    }  
  
    .qr-title {  
      margin-bottom: 8px;  
  
      font-size: 18px;  
  
      font-weight: 800;  
    }  
  
    .qr-text {  
      font-size: 11px;  
  
      line-height: 1.45;  
  
      opacity: 0.9;  
    }  
  
  
    /*  
    =========================================================  
    VERIFIED SECTION  
    =========================================================  
    */  
  
    .verified-section {  
      margin-top: 20px;  
  
      text-align: center;  
  
      color: #291579;  
    }  
  
    .verified-heading {  
      display: flex;  
  
      align-items: center;  
  
      justify-content: center;  
  
      gap: 10px;  
  
      font-size: 13px;  
  
      font-weight: 800;  
    }  
  
    .verified-heading::before,  
    .verified-heading::after {  
      content: "";  
  
      width: 55px;  
  
      height: 1px;  
  
      background: #38209b;  
    }  
  
    .check {  
      width: 31px;  
      height: 31px;  
  
      border-radius: 50%;  
  
      background: #291579;  
  
      color: #fff;  
  
      display: inline-flex;  
  
      align-items: center;  
      justify-content: center;  
  
      font-size: 17px;  
    }  
  
    .official {  
      margin-top: 12px;  
  
      font-size: 9px;  
  
      letter-spacing: 1px;  
  
      font-weight: 600;  
    }  
  
  
    /*  
    =========================================================  
    FOOTER  
    =========================================================  
    */  
  
    .footer {  
      position: absolute;  
  
      left: 0;  
      right: 0;  
  
      bottom: 0;  
  
      height: 65px;  
  
      display: flex; 
      border-radius:65px 65px 0px 0px; 
  
      align-items: center;  
      justify-content: center;  
  
      background:  
        linear-gradient(  
          90deg,  
          #2d117c,  
          #16084d  
        );  
  
      color: #fff;  
    }  
  
    .footer-logo {  
      display: flex;  
  
      align-items: center;  
  
      gap: 8px;  
  
      font-size: 16px;  
  
      font-weight: 800;  
    }  
  
    .footer-icon {  
      width: 24px;  
      height: 24px;  
      display: flex;  
      align-items: center;  
      justify-content: center;  
      overflow: hidden;  
      border-radius: 50%;  
      background: #fff;  
      padding: 4px;  
    }  
  
    .footer-icon img {  
      width: 100%;  
      height: 100%;  
      object-fit: cover;
      display: block;
    }  
  
  
    /*  
    =========================================================  
    MOBILE RESPONSIVE SCALING  
    =========================================================  
    */  
  
    @media (max-width: 430px) {  
  
      .autograph-page {  
        min-height: 100vh;  
  
        aspect-ratio: 592 / 1280;  
  
        height: auto;  
      }  
  
      .content {  
        min-height: 100%;  
  
        padding:  
          7.1% 8.1% 0;  
      }  
  
      .logo {  
        margin-bottom: 7.9%;  
      }  
  
      .logo-icon {  
        width: 6.25vw;  
        height: 6.25vw;  
  
        overflow: hidden;  
      }  
  
      .logo-icon img {  
        width: 100%;  
        height: 100%;  
        object-fit: cover;  
      }  
  
      .logo-text {  
        font-size: 3.4vw;  
      }  
  
      .title {  
        margin-bottom: 4.5%;  
      }  
  
      .title-main {  
        font-size: 7.9vw;  
      }  
  
      .title-script {  
        font-size: 11.5vw;  
      }  
  
      .title-line {  
        height: 0.8vw;  
      }  
  
    
  
      .verified {  
        width: 3.4vw;  
        height: 3.4vw;  
  
        font-size: 2vw;  
      }  
  
      .section-title {  
        gap: 1.7vw;  
  
        margin: 3% 0;  
  
        font-size: 2.35vw;  
      }  
  
      .message-card {  
        border-radius: 3.4vw;  
  
        padding:  
          4.9vw 4.5vw 5vw;  
  
        margin-bottom: 4.5vw;  
      }  
  
      .quote {  
        font-size: 7vw;  
      }  
  
      .quote.left {  
        top: 2vw;  
        left: 2.8vw;  
      }  
  
      .quote.right {  
        right: 2.8vw;  
        bottom: 0.7vw;  
      }  
  
      .message {  
        padding: 0 1.7vw;  
  
        font-size: 2.7vw;  
  
        line-height: 1.55;  
      }  
  
      .purchase-grid {  
        gap: 2vw;  
      }  
  
      .info-card {  
        min-height: 14.9vw;  
  
        border-radius: 2.9vw;  
  
        gap: 2vw;  
  
        padding: 2.2vw;  
      }  
  
      .info-icon {  
        width: 7.6vw;  
        height: 7.6vw;  
  
        flex-basis: 7.6vw;  
  
        font-size: 4vw;
        
        line-height: 1;
      }  
  
      .info-label {  
        margin-bottom: 1vw;  
  
        font-size: 1.85vw;  
      }  
  
      .info-value {  
        font-size: 1.85vw;  
      }  
  
      .qr-section {  
        min-height: 33vw;  
  
        margin-top: 2.9vw;  
  
        border-radius: 3.7vw;  
      }  
  
      .qr-box {  
        height: 24.5vw;  
      }  
  
      .qr-frame {  
        width: 22vw;  
        height: 22vw;  
  
        padding: 1.7vw;  
  
        border-radius: 2vw;  
      }  
  
      .qr-info {  
        padding: 2.5vw;  
      }  
  
      .shield {  
        font-size: 6vw;  
  
        margin-bottom: 0.8vw;  
      }  
  
      .qr-title {  
        margin-bottom: 1.2vw;  
  
        font-size: 3vw;  
      }  
  
      .qr-text {  
        font-size: 1.85vw;  
  
        line-height: 1.45;  
      }  
  
      .verified-section {  
        margin-top: 3.3vw;  
      }  
  
      .verified-heading {  
        gap: 1.7vw;  
  
        font-size: 2.2vw;  
      }  
  
      .verified-heading::before,  
      .verified-heading::after {  
        width: 9.3vw;  
      }  
  
      .check {  
        width: 5.2vw;  
        height: 5.2vw;  
  
        font-size: 2.8vw;  
      }  
  
      .official {  
        margin-top: 2vw;  
  
        font-size: 1.5vw;  
  
        letter-spacing: 0.15vw;  
      }  
  
      .footer {  
        height: 10.6vw;  
      }  
  
      .footer-logo {  
        gap: 1.3vw;  
  
        font-size: 2.7vw;  
      }  
  
      .footer-icon {  
        width: 4vw;  
        height: 4vw;  
        padding: 0.7vw;  
      }  
  
      .footer-icon img {  
        width: 100%;  
        height: 100%;  
        object-fit: cover;  
      }  
    }  
  </style>  
</head>  
  
<body>  
  
  <div class="autograph-page">  
  
    <!-- =====================================================  
         SVG BACKGROUND  
         ===================================================== -->  
  
    <svg  
      class="background-svg"  
      xmlns="http://www.w3.org/2000/svg"  
      viewBox="0 0 500 1000"  
      preserveAspectRatio="none"  
      aria-hidden="true"  
    >  
  
      <defs>  
  
        <!-- Base Background -->  
        <linearGradient  
          id="baseBg"  
          x1="0%"  
          y1="0%"  
          x2="0%"  
          y2="100%"  
        >  
          <stop offset="0%" stop-color="#E2D4F7" />  
          <stop offset="40%" stop-color="#EBE3FC" />  
          <stop offset="70%" stop-color="#DCD0F5" />  
          <stop offset="100%" stop-color="#C5B1ED" />  
        </linearGradient>  
  
  
        <!-- Top Left Outer Wave -->  
        <linearGradient  
          id="topLeftOuter"  
          x1="0%"  
          y1="0%"  
          x2="100%"  
          y2="100%"  
        >  
          <stop offset="0%" stop-color="#3C1A7D" />  
          <stop offset="60%" stop-color="#5B33A8" />  
          <stop offset="100%" stop-color="#7B52C7" stop-opacity="0" />  
        </linearGradient>  
  
  
        <!-- Top Left Mid Wave -->  
        <linearGradient  
          id="topLeftMid"  
          x1="0%"  
          y1="0%"  
          x2="100%"  
          y2="100%"  
        >  
          <stop  
            offset="0%"  
            stop-color="#552B9E"  
            stop-opacity="0.8"  
          />  
  
          <stop  
            offset="100%"  
            stop-color="#9C7CE6"  
            stop-opacity="0"  
          />  
        </linearGradient>  
  
  
        <!-- Bottom Dark -->  
        <linearGradient  
          id="bottomDark"  
          x1="0%"  
          y1="100%"  
          x2="100%"  
          y2="0%"  
        >  
          <stop offset="0%" stop-color="#280C54" />  
          <stop offset="50%" stop-color="#461E87" />  
          <stop offset="100%" stop-color="#6F42B5" />  
        </linearGradient>  
  
  
        <!-- Bottom Mid -->  
        <linearGradient  
          id="bottomMid"  
          x1="0%"  
          y1="100%"  
          x2="100%"  
          y2="0%"  
        >  
          <stop  
            offset="0%"  
            stop-color="#5A31A6"  
            stop-opacity="0.7"  
          />  
  
          <stop  
            offset="100%"  
            stop-color="#A585FA"  
            stop-opacity="0"  
          />  
        </linearGradient>  
  
  
        <!-- Dot Grid -->  
        <pattern  
          id="dotGrid"  
          x="0"  
          y="0"  
          width="12"  
          height="12"  
          patternUnits="userSpaceOnUse"  
        >  
          <circle  
            cx="2"  
            cy="2"  
            r="1.2"  
            fill="#FFFFFF"  
            opacity="0.25"  
          />  
        </pattern>  
  
  
        <!-- Grid Masks -->  
  
        <radialGradient  
          id="gridMaskLeft"  
          cx="10%"  
          cy="90%"  
          r="40%"  
        >  
          <stop  
            offset="0%"  
            stop-color="white"  
            stop-opacity="1"  
          />  
  
          <stop  
            offset="100%"  
            stop-color="white"  
            stop-opacity="0"  
          />  
        </radialGradient>  
  
  
        <radialGradient  
          id="gridMaskRight"  
          cx="90%"  
          cy="90%"  
          r="40%"  
        >  
          <stop  
            offset="0%"  
            stop-color="white"  
            stop-opacity="1"  
          />  
  
          <stop  
            offset="100%"  
            stop-color="white"  
            stop-opacity="0"  
          />  
        </radialGradient>  
  
  
        <mask id="fadeGridLeft">  
          <rect  
            width="500"  
            height="1000"  
            fill="url(#gridMaskLeft)"  
          />  
        </mask>  
  
  
        <mask id="fadeGridRight">  
          <rect  
            width="500"  
            height="1000"  
            fill="url(#gridMaskRight)"  
          />  
        </mask>  
  
  
        <!-- Smooth Glow Filters -->  
  
        <filter  
          id="blur60"  
          x="-30%"  
          y="-30%"  
          width="160%"  
          height="160%"  
        >  
          <feGaussianBlur stdDeviation="60" />  
        </filter>  
  
  
        <filter  
          id="blur50"  
          x="-30%"  
          y="-30%"  
          width="160%"  
          height="160%"  
        >  
          <feGaussianBlur stdDeviation="50" />  
        </filter>  
  
      </defs>  
  
  
      <!-- ===================================================  
           BASE  
           =================================================== -->  
  
      <rect  
        width="500"  
        height="1000"  
        fill="url(#baseBg)"  
      />  
  
  
      <!-- ===================================================  
           AMBIENT GLOWS  
           =================================================== -->  
  
      <circle  
        cx="250"  
        cy="500"  
        r="400"  
        fill="#FFFFFF"  
        opacity="0.35"  
        filter="url(#blur60)"  
      />  
  
      <circle  
        cx="450"  
        cy="250"  
        r="250"  
        fill="#C2A8F9"  
        opacity="0.4"  
        filter="url(#blur50)"  
      />  
  
  
      <!-- ===================================================  
           TOP LEFT FLUID SHAPES  
           =================================================== -->  
  
      <path  
        d="  
          M 0,0  
          L 180,0  
          C 140,80 70,120 0,160,0,80 70  
          Z  
        "  
        fill="url(#topLeftOuter)"  
      />  
  
  
      <path  
        d="  
          M 0,0  
          L 240,0  
          C 180,110 90,150 0,220  
          Z  
        "  
        fill="url(#topLeftMid)"  
      />  
  
  
      <path  
        d="  
          M 0,0  
          L 130,0  
          C 90,50 40,80 0,105  
          Z  
        "  
        fill="#FFFFFF"  
        opacity="0.15"  
      />  
  
  
      <!-- ===================================================  
           WAVY SILK LINES  
           =================================================== -->  
  
      <path  
        d="M-50,300 Q 150,200 250,350 T 550,250"  
        fill="none"  
        stroke="#FFFFFF"  
        stroke-width="1.5"  
        opacity="0.25"  
      />  
  
      <path  
        d="M-50,350 Q 120,270 280,420 T 550,310"  
        fill="none"  
        stroke="#9C7CE6"  
        stroke-width="1"  
        opacity="0.2"  
      />  
  
      <path  
        d="M-50,680 Q 180,550 320,700 T 550,600"  
        fill="none"  
        stroke="#FFFFFF"  
        stroke-width="1.5"  
        opacity="0.2"  
      />  
  
  
      <!-- ===================================================  
           BOTTOM FLUID LAYERS  
           =================================================== -->  
  
      <path  
        d="  
          M 0,820  
          Q 130,780 260,860  
          T 500,800  
          L 500,1000  
          L 0,1000  
          Z  
        "  
        fill="url(#bottomMid)"  
      />  
  
  
      <path  
        d="  
          M 0,880  
          Q 110,830 240,910  
          T 500,850  
          L 500,1000  
          L 0,1000  
          Z  
        "  
        fill="url(#bottomDark)"  
      />  
  
  
      <path  
        d="  
          M 0,875  
          Q 110,825 240,905  
          T 500,845  
        "  
        fill="none"  
        stroke="#A987FA"  
        stroke-width="3"  
        opacity="0.4"  
      />  
  
  
      <!-- ===================================================  
           DOT GRID  
           =================================================== -->  
  
      <rect  
        x="0"  
        y="700"  
        width="250"  
        height="300"  
        fill="url(#dotGrid)"  
        mask="url(#fadeGridLeft)"  
      />  
  
      <rect  
        x="250"  
        y="700"  
        width="250"  
        height="300"  
        fill="url(#dotGrid)"  
        mask="url(#fadeGridRight)"  
      />  
  
  
      <!-- ===================================================  
           SPARKLES  
           =================================================== -->  
  
      <g  
        transform="translate(60,270) scale(0.7)"  
        opacity="0.6"  
      >  
        <path  
          d="  
            M 0,-15  
            Q 0,0 15,0  
            Q 0,0 0,15  
            Q 0,0 -15,0  
            Q 0,0 0,-15  
            Z  
          "  
          fill="#6B3FA0"  
        />  
      </g>  
  
  
      <g  
        transform="translate(45,290) scale(0.4)"  
        opacity="0.5"  
      >  
        <path  
          d="  
            M 0,-15  
            Q 0,0 15,0  
            Q 0,0 0,15  
            Q 0,0 -15,0  
            Q 0,0 0,-15  
            Z  
          "  
          fill="#6B3FA0"  
        />  
      </g>  
  
  
      <g  
        transform="translate(440,250) scale(0.8)"  
        opacity="0.6"  
      >  
        <path  
          d="  
            M 0,-15  
            Q 0,0 15,0  
            Q 0,0 0,15  
            Q 0,0 -15,0  
            Q 0,0 0,-15  
            Z  
          "  
          fill="#6B3FA0"  
        />  
      </g>  
  
  
      <g  
        transform="translate(425,230) scale(0.4)"  
        opacity="0.5"  
      >  
        <path  
          d="  
            M 0,-15  
            Q 0,0 15,0  
            Q 0,0 0,15  
            Q 0,0 -15,0  
            Q 0,0 0,-15  
            Z  
          "  
          fill="#6B3FA0"  
        />  
      </g>  
  
    </svg>  
  
  
    <!-- =====================================================  
         CONTENT  
         ===================================================== -->  
  
    <main class="content">  
  
  
      <!-- LOGO -->  
  
      <div class="logo">  
  
        <div class="logo-icon">  
          <svg version="1.1" xmlns="http://www.w3.org/2000/svg" width="37" height="37" viewBox="0 0 1190 1190">  
            <path d="M0 0 C2.84 2.66 4.88 5.19 6.78 8.58 C7.28 9.48 7.79 10.38 8.31 11.31 C9.12 12.76 9.12 12.76 9.94 14.25 C10.79 15.78 10.79 15.78 11.66 17.34 C12.85 19.49 14.04 21.64 15.23 23.79 C16.9 26.83 18.59 29.85 20.29 32.87 C60.55 105.35 83.8 187.34 90.19 307.62 C90.19 308.55 90.19 309.48 90.19 310.44 C90.08 373.51 80.35 435.96 61 496 C60.64 497.11 60.29 498.21 59.92 499.36 C36.9 569.94 -0.12 636.51 -48.4 692.93 C-50.73 695.66 -52.96 698.45 -55.19 701.25 C-65.44 713.79 -77.07 725.17 -88.5 736.62 C-89.01 737.14 -89.52 737.66 -90.05 738.19 C-95.86 744.01 -101.74 749.66 -108 755 C-109.61 756.45 -111.21 757.91 -112.81 759.38 C-118.06 764.11 -123.48 768.59 -129 773 C-129.51 773.41 -130.02 773.82 -130.54 774.24 C-208.3 836.55 -300.03 878.79 -469 906 C-470.35 906.09 -470.35 906.09 -471.73 906.18 C-544.4 910.59 -635.41 909.37 -692.79 858.81 C-733.82 821.77 -753.01 759.74 -756 706 C-758.58 652.96 -739.84 600.35 -707 559 C-706.32 558.13 -705.64 557.25 -704.94 556.36 C-690.68 538.45 -674.25 522.76 -656 509 C-655.42 508.55 -654.83 508.11 -654.23 507.65 C-597.53 464.41 -528.81 442.8 -461.81 421.34 C-419.89 407.91 -378.73 393.06 -339 374 C-337.68 373.37 -337.68 373.37 -336.33 372.73 C-322.1 365.94 -308.5 358.15 -295 350 C-294.14 349.48 -293.28 348.96 -292.39 348.43 C-271.22 335.58 -251.42 320.55 -233 304 C-240.87 305.45 -248.57 307.38 -256.3 309.42 C-257.59 309.76 -258.89 310.1 -260.18 310.44 C-262.94 311.16 -265.69 311.89 -268.44 312.62 C-272.81 313.77 -277.19 314.91 -281.56 316.06 C-292.87 319.02 -304.19 321.99 -315.5 324.98 C-339.68 331.36 -363.89 337.58 -388.25 343.25 C-389.66 343.58 -389.66 343.58 -391.1 343.92 C-435.62 354.34 -480.75 362.15 -525.75 370.17 C-551.36 374.74 -576.91 379.47 -602.38 384.76 C-603.45 384.98 -604.52 385.2 -605.62 385.43 C-650.14 394.66 -694.89 405.06 -736 425 C-737.02 425.49 -738.04 425.98 -739.09 426.49 C-774.93 443.89 -809.31 468.4 -834 500 C-834.79 500.97 -835.58 501.94 -836.39 502.95 C-843.45 511.8 -849.35 521.2 -855 531 C-855.41 531.7 -855.81 532.4 -856.23 533.13 C-870.3 557.7 -878.09 585.08 -882 613 C-882.1 613.75 -882.21 614.49 -882.32 615.26 C-885.03 637.95 -884.05 662.58 -880 685 C-879.82 686.04 -879.65 687.07 -879.46 688.14 C-875.07 713.15 -866.88 737.43 -857.32 760.92 C-849 781.71 -849 781.71 -849 791 C-853.38 789.5 -856.91 787.15 -860.62 784.44 C-861.55 783.77 -861.55 783.77 -862.49 783.09 C-871.82 776.28 -880.47 768.78 -889 761 C-890.71 759.48 -892.42 757.96 -894.12 756.44 C-901.23 750.03 -907.84 743.32 -914 736 C-914.44 735.48 -914.89 734.96 -915.35 734.42 C-939.51 706.05 -957.61 673.45 -969 638 C-969.26 637.2 -969.53 636.39 -969.8 635.56 C-977.83 610.82 -981.23 584.82 -981.25 558.88 C-981.25 558.08 -981.25 557.29 -981.25 556.47 C-981.16 486.02 -951.89 422.83 -903 373 C-900.43 370.54 -897.75 368.26 -895 366 C-893.64 364.81 -893.64 364.81 -892.26 363.6 C-877.37 350.59 -861.15 339.79 -844 330 C-843.14 329.51 -842.28 329.01 -841.39 328.5 C-761.99 283.27 -671.09 268.59 -484.67 241.15 C-398.7 229.52 -311.71 215.74 -201 169 C-199.67 168.35 -199.67 168.35 -198.32 167.68 C-172.93 155.05 -149.45 139.23 -127 122 C-126.09 121.3 -126.09 121.3 -125.16 120.59 C-113.13 111.34 -101.64 101.5 -90.46 91.24 C-88.27 89.25 -86.05 87.3 -83.81 85.38 C-80.46 82.47 -77.33 79.38 -74.25 76.19 C-72.38 74.37 -70.48 72.69 -68.5 71 C-63.28 66.46 -58.41 61.56 -53.53 56.66 C-51.94 55.07 -50.35 53.48 -48.76 51.89 C-43.83 46.97 -39.01 42 -34.48 36.7 C-31.47 33.24 -28.13 30.11 -24.84 26.91 C-22.04 24.1 -19.46 21.12 -16.86 18.12 C-13.68 14.5 -10.37 11.01 -7.06 7.5 C-6.04 6.41 -6.04 6.41 -4.99 5.3 C-3.33 3.53 -1.66 1.76 0 0 Z " fill="#291F5C" transform="translate(1100,283)"/>  
            <path d="M0 0 C1.29 0 2.59 0 3.92 0 C22.99 0.03 41.88 0.32 60.88 2.19 C62.26 2.32 63.64 2.45 65.03 2.58 C140.57 9.76 140.57 9.76 171.88 25.19 C172.87 25.67 173.86 26.15 174.88 26.65 C182.13 30.38 188.51 35.1 194.88 40.19 C196.05 41.11 196.05 41.11 197.25 42.05 C217.67 59.05 229.94 86.11 232.88 112.19 C234.68 133.82 228.24 154.51 214.52 171.28 C203.67 183.87 191.41 194.59 177.88 204.19 C177.2 204.67 176.52 205.16 175.82 205.66 C119.01 246.18 51.73 264.81 -14.93 282.09 C-15.76 282.3 -16.59 282.52 -17.45 282.74 C-25.89 284.93 -34.33 287.11 -42.78 289.27 C-84.75 300.03 -126.23 311.33 -165.25 330.56 C-166.07 330.97 -166.9 331.37 -167.75 331.79 C-168.51 332.18 -169.28 332.56 -170.07 332.96 C-170.74 333.3 -171.4 333.63 -172.09 333.97 C-174.63 335.49 -176.85 337.3 -179.12 339.19 C-178.14 339.04 -177.16 338.89 -176.15 338.73 C-125.34 331.04 -74.2 327.07 -23.01 322.98 C66.8 315.82 157.06 308.27 326.88 233.19 C327.76 232.34 328.65 231.49 329.57 230.62 C340.79 219.1 348.9 204.41 353.88 189.19 C354.1 188.51 354.32 187.83 354.55 187.13 C361.11 166.69 362.46 145.49 363.88 124.19 C391.3 134.78 417.6 163.11 429.31 189.5 C436.31 206.03 436.41 226.5 429.88 243.19 C425.73 253.01 420.6 261.89 413.88 270.19 C413.45 270.72 413.03 271.24 412.6 271.79 C395.72 292.73 374.52 308.88 351.88 323.19 C351.31 323.54 350.75 323.9 350.17 324.27 C321.45 342.29 290.83 356.02 258.88 367.19 C257.36 367.73 257.36 367.73 255.8 368.28 C166.26 399.95 68.35 409.3 -25.43 421.14 C-86.91 428.76 -86.91 428.76 -148.12 438.19 C-149.05 438.35 -149.98 438.5 -150.93 438.67 C-221.61 450.8 -290.76 468.92 -355.12 501.19 C-355.98 501.61 -356.83 502.04 -357.71 502.48 C-399.11 523.24 -441.04 553.05 -470.06 589.63 C-471.92 591.93 -473.86 594.09 -475.88 596.25 C-520.42 646.08 -542.93 713.16 -557.12 777.19 C-557.78 777.19 -558.45 777.19 -559.12 777.19 C-572.45 726.59 -581.55 675.42 -585.12 623.19 C-585.2 622.22 -585.27 621.26 -585.34 620.27 C-590.67 545.74 -580.76 468.81 -526.12 329.19 C-525.68 328.3 -525.24 327.41 -524.78 326.49 C-514.44 305.87 -502.24 286.16 -489.12 267.19 C-488.37 266.1 -488.37 266.1 -487.61 264.99 C-481.43 256.07 -475.08 247.32 -468.38 238.79 C-467.07 237.12 -465.78 235.44 -464.48 233.77 C-455.81 222.58 -446.63 211.87 -437.12 201.39 C-435.36 199.45 -433.65 197.48 -431.94 195.5 C-422.93 185.2 -413.41 175.38 -403.75 165.69 C-402.92 164.85 -402.09 164.01 -401.23 163.15 C-396.92 158.86 -392.54 154.71 -387.93 150.75 C-385.33 148.5 -382.83 146.16 -380.31 143.81 C-375.72 139.57 -371.01 135.53 -366.14 131.61 C-363.93 129.83 -361.73 128.04 -359.55 126.23 C-313.37 88.1 -260.91 57.84 -205.12 36.19 C-204.11 35.79 -203.1 35.4 -202.06 34.99 C-151.98 15.7 -98.55 5.15 -45.12 1.19 C-43.31 1.05 -43.31 1.05 -41.45 0.9 C-27.65 -0.06 -13.83 -0.01 0 0 Z " fill="#291F5C" transform="translate(586.125,-0.1875)"/>  
          </svg>  
        </div>  
  
        <div class="logo-text">  
          BERRYSTAMP  
        </div>  
  
      </div>  
  
  
      <!-- TITLE -->  
  
      <div class="title">  
  
        <div class="title-main">  
          DIGITAL  
        </div>  
  
        <div class="title-script">  
          Autograph  
        </div>  
  
        <div class="title-line"></div>  
  
      </div>  
  
  
      <!-- BADGE -->  
  
      <div class="badge">  
  
        OFFICIAL DIGITAL COLLECTIBLE  
  
        <span class="verified">  
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M10 3L4.5 8.5L2 6" stroke="#3c1ba5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>  
  
      </div>  
  
  
      <!-- MESSAGE -->  
  
      <div class="section-title">  
        MESSAGE FROM THE INFLUENCER  
      </div>  
  
  
      <div class="message-card">  
  
        <span class="quote left">  
          "  
        </span>  
  
        <p class="message">  
         ${message}
        </p>  
  
        <span class="quote right">  
          "  
        </span>  
  
      </div>  
  
  
      <!-- PURCHASE DETAILS -->  
  
      <div class="section-title">  
        PURCHASE DETAILS  
      </div>  
  
  
      <div class="purchase-grid">  
  
  
        <div class="info-card">  
  
          <div class="info-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FEFEFE" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="8" y1="13" x2="16" y2="13"/>
            <line x1="8" y1="17" x2="16" y2="17"/>
            <polyline points="10 9 9 9 8 9"/>
          </svg>
          </div>  
  
          <div>  
  
            <div class="info-label">  
              ORDER ID  
            </div>  
  
            <div class="info-value">  
              ${orderId}
            </div>  
  
          </div>  
  
        </div>  
  
  
        <div class="info-card">  
  
          <div class="info-icon">  
          <svg xmlns="http://www.w3.org/2000/svg" xml:space="preserve" width="24" height="24" version="1.1" style="shape-rendering:geometricPrecision; text-rendering:geometricPrecision; image-rendering:optimizeQuality; fill-rule:evenodd; clip-rule:evenodd"
          viewBox="0 0 6.38 5.73"
          xmlns:xlink="http://www.w3.org/1999/xlink"
          xmlns:xodm="http://www.corel.com/coreldraw/odm/2003">
          <defs>
            <style type="text/css">
            <![CDATA[
              .str0 {stroke:#FEFEFE;stroke-width:0.39;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:2.61313}
              .fil0 {fill:none}
            ]]>
            </style>
          </defs>
          <g id="Layer_x0020_1">
            <metadata id="CorelCorpID_0Corel-Layer"/>
            <path class="fil0 str0" d="M1.53 0.51c0.41,-0.33 0.58,-0.45 0.86,-0.12l0.33 0.52 0.79 0 0.44 -0.48c0.3,-0.3 0.52,-0.32 0.84,0.02l1.41 1.34c-0.12,0.54 -0.45,0.77 -0.93,0.76l-0.4 -0.34 -0.07 2.92c-0.01,0.26 -0.16,0.38 -0.4,0.42l-2.42 -0.01c-0.26,-0.02 -0.43,-0.15 -0.47,-0.43l-0.04 -3.02 -0.52 0.57c-0.49,-0.14 -0.74,-0.44 -0.75,-0.91l1.34 -1.22z"/>
          </g>
          </svg>
          </div>  
  
          <div>  
  
            <div class="info-label">  
              PRODUCT  
            </div>  
  
            <div class="info-value">  
              ${productName}
            </div>  
  
          </div>  
  
        </div>  
  
  
        <div class="info-card">  
  
          <div class="info-icon">  
          <svg xmlns="http://www.w3.org/2000/svg" xml:space="preserve" width="24" height="24" version="1.1" style="shape-rendering:geometricPrecision; text-rendering:geometricPrecision; image-rendering:optimizeQuality; fill-rule:evenodd; clip-rule:evenodd"
          viewBox="0 0 3.27 3.77"
          xmlns:xlink="http://www.w3.org/1999/xlink"
          xmlns:xodm="http://www.corel.com/coreldraw/odm/2003">
          <defs>
            <style type="text/css">
            <![CDATA[
              .str0 {stroke:#FEFEFE;stroke-width:0.32;stroke-miterlimit:2.61313}
              .fil0 {fill:none}
            ]]>
            </style>
          </defs>
          <g id="Layer_x0020_1">
            <metadata id="CorelCorpID_0Corel-Layer"/>
            <g id="_2914404159472">
            <path class="fil0 str0" d="M3.08 3.61l-2.89 0c-0.36,-2.01 3.28,-1.89 2.89,0z"/>
            <ellipse class="fil0 str0" cx="1.62" cy="0.93" rx="0.79" ry="0.77"/>
            </g>
          </g>
          </svg>
          </div>  
  
          <div>  
  
            <div class="info-label">  
              BUYER  
            </div>  
  
            <div class="info-value">  
              ${buyerName}
            </div>  
  
          </div>  
  
        </div>  
  
  
        <div class="info-card">  
  
          <div class="info-icon">  
            <svg xmlns="http://www.w3.org/2000/svg" xml:space="preserve" width="24" height="24" version="1.1" style="shape-rendering:geometricPrecision; text-rendering:geometricPrecision; image-rendering:optimizeQuality; fill-rule:evenodd; clip-rule:evenodd"
            viewBox="0 0 6.85 6.4"
            xmlns:xlink="http://www.w3.org/1999/xlink"
            xmlns:xodm="http://www.corel.com/coreldraw/odm/2003">
            <defs>
              <style type="text/css">
              <![CDATA[
                .fil0 {fill:#FEFEFE}
              ]]>
              </style>
            </defs>
            <g id="Layer_x0020_1">
              <metadata id="CorelCorpID_0Corel-Layer"/>
              <g id="_2914310080864">
              <path class="fil0" d="M0.58 0.55l0.94 0 0.01 -0.45c0,-0.02 0.02,-0.04 0.04,-0.04l0.29 0c0.02,0 0.04,0.02 0.03,0.04l-0.01 0.45 3.1 0 0.01 -0.51c0,-0.02 0.02,-0.04 0.04,-0.04l0.29 0c0.02,0 0.04,0.02 0.03,0.04l-0.01 0.51 0.94 0c0.32,0 0.58,0.26 0.58,0.58l0 4.69c0,0.32 -0.26,0.58 -0.58,0.58l-5.7 0c-0.32,0 -0.58,-0.26 -0.58,-0.58l0 -3.11 0 -0.58 0 -1.01c0,-0.32 0.26,-0.58 0.58,-0.58zm4.39 0.88l0.01 -0.48 -3.1 0 -0.01 0.54c-0,0.02 -0.02,0.04 -0.04,0.04l-0.29 -0c-0.02,-0 -0.04,-0.02 -0.03,-0.04l0.01 -0.54 -0.53 0c-0.27,0 -0.5,0.22 -0.5,0.5l0 0.61 5.9 0 0 -0.61c0,-0.27 -0.22,-0.5 -0.5,-0.5l-0.55 0 -0.01 0.48c-0,0.02 -0.02,0.04 -0.04,0.04l-0.29 -0c-0.02,-0 -0.04,-0.02 -0.03,-0.04zm1.41 1.35l-5.9 0 0 2.71c0,0.27 0.22,0.5 0.5,0.5l4.91 0c0.27,0 0.5,-0.22 0.5,-0.5l0 -2.71z"/>
              <circle class="fil0" cx="1.68" cy="3.81" r="0.38"/>
              <circle class="fil0" cx="3.52" cy="3.81" r="0.38"/>
              <circle class="fil0" cx="5.35" cy="3.81" r="0.38"/>
              <circle class="fil0" cx="1.68" cy="5.24" r="0.38"/>
              <circle class="fil0" cx="3.52" cy="5.24" r="0.38"/>
              <circle class="fil0" cx="5.35" cy="5.24" r="0.38"/>
              </g>
            </g>
            </svg>
          </div>  
  
          <div>  
  
            <div class="info-label">  
              PURCHASE DATE  
            </div>  
  
            <div class="info-value">  
              ${purchaseDate}
            </div>  
  
          </div>  
  
        </div>  
  
      </div>  
  
  
      <!-- QR -->  
  
      <div class="qr-section">  
  
        <div class="qr-box">  
  
          <div class="qr-frame">  
  
            <img class="qr-img" width="100" height="100" src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=0&data=${verifyUrl}" />  
  
          </div>  
  
        </div>  
  
  
        <div class="qr-info">  
  
          <div class="shield">  
          <svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            <path d="m9 12 2 2 4-4"/>
          </svg>
          </div>  
  
          <div class="qr-title">  
            SCAN TO VERIFY  
          </div>  
  
          <p class="qr-text">  
            Scan this QR code to verify  
            the authenticity of this  
            digital autograph.  
          </p>  
  
        </div>  
  
      </div>  
  
  
      <!-- VERIFIED -->  
  
      <div class="verified-section">  
  
        <div class="verified-heading">  
  
          <span class="check">  
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M13.3 4L6 11.3L2.7 8" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>  
  
          VERIFIED &amp; AUTHENTIC  
  
        </div>  
  
  
        <p class="official">  
          THIS IS AN OFFICIAL BERRYSTAMP DIGITAL COLLECTIBLE  
        </p>  
  
      </div>  
  
    </main>  
  
  
    <!-- FOOTER -->  
  
    <footer class="footer">  
  
      <div class="footer-logo">  
  
        <span class="footer-icon">  
          <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1190 1190" style="width: 100%; height: 100%;">  
            <path d="M0 0 C2.84 2.66 4.88 5.19 6.78 8.58 C7.28 9.48 7.79 10.38 8.31 11.31 C9.12 12.76 9.12 12.76 9.94 14.25 C10.79 15.78 10.79 15.78 11.66 17.34 C12.85 19.49 14.04 21.64 15.23 23.79 C16.9 26.83 18.59 29.85 20.29 32.87 C60.55 105.35 83.8 187.34 90.19 307.62 C90.19 308.55 90.19 309.48 90.19 310.44 C90.08 373.51 80.35 435.96 61 496 C60.64 497.11 60.29 498.21 59.92 499.36 C36.9 569.94 -0.12 636.51 -48.4 692.93 C-50.73 695.66 -52.96 698.45 -55.19 701.25 C-65.44 713.79 -77.07 725.17 -88.5 736.62 C-89.01 737.14 -89.52 737.66 -90.05 738.19 C-95.86 744.01 -101.74 749.66 -108 755 C-109.61 756.45 -111.21 757.91 -112.81 759.38 C-118.06 764.11 -123.48 768.59 -129 773 C-129.51 773.41 -130.02 773.82 -130.54 774.24 C-208.3 836.55 -300.03 878.79 -469 906 C-470.35 906.09 -470.35 906.09 -471.73 906.18 C-544.4 910.59 -635.41 909.37 -692.79 858.81 C-733.82 821.77 -753.01 759.74 -756 706 C-758.58 652.96 -739.84 600.35 -707 559 C-706.32 558.13 -705.64 557.25 -704.94 556.36 C-690.68 538.45 -674.25 522.76 -656 509 C-655.42 508.55 -654.83 508.11 -654.23 507.65 C-597.53 464.41 -528.81 442.8 -461.81 421.34 C-419.89 407.91 -378.73 393.06 -339 374 C-337.68 373.37 -337.68 373.37 -336.33 372.73 C-322.1 365.94 -308.5 358.15 -295 350 C-294.14 349.48 -293.28 348.96 -292.39 348.43 C-271.22 335.58 -251.42 320.55 -233 304 C-240.87 305.45 -248.57 307.38 -256.3 309.42 C-257.59 309.76 -258.89 310.1 -260.18 310.44 C-262.94 311.16 -265.69 311.89 -268.44 312.62 C-272.81 313.77 -277.19 314.91 -281.56 316.06 C-292.87 319.02 -304.19 321.99 -315.5 324.98 C-339.68 331.36 -363.89 337.58 -388.25 343.25 C-389.66 343.58 -389.66 343.58 -391.1 343.92 C-435.62 354.34 -480.75 362.15 -525.75 370.17 C-551.36 374.74 -576.91 379.47 -602.38 384.76 C-603.45 384.98 -604.52 385.2 -605.62 385.43 C-650.14 394.66 -694.89 405.06 -736 425 C-737.02 425.49 -738.04 425.98 -739.09 426.49 C-774.93 443.89 -809.31 468.4 -834 500 C-834.79 500.97 -835.58 501.94 -836.39 502.95 C-843.45 511.8 -849.35 521.2 -855 531 C-855.41 531.7 -855.81 532.4 -856.23 533.13 C-870.3 557.7 -878.09 585.08 -882 613 C-882.1 613.75 -882.21 614.49 -882.32 615.26 C-885.03 637.95 -884.05 662.58 -880 685 C-879.82 686.04 -879.65 687.07 -879.46 688.14 C-875.07 713.15 -866.88 737.43 -857.32 760.92 C-849 781.71 -849 781.71 -849 791 C-853.38 789.5 -856.91 787.15 -860.62 784.44 C-861.55 783.77 -861.55 783.77 -862.49 783.09 C-871.82 776.28 -880.47 768.78 -889 761 C-890.71 759.48 -892.42 757.96 -894.12 756.44 C-901.23 750.03 -907.84 743.32 -914 736 C-914.44 735.48 -914.89 734.96 -915.35 734.42 C-939.51 706.05 -957.61 673.45 -969 638 C-969.26 637.2 -969.53 636.39 -969.8 635.56 C-977.83 610.82 -981.23 584.82 -981.25 558.88 C-981.25 558.08 -981.25 557.29 -981.25 556.47 C-981.16 486.02 -951.89 422.83 -903 373 C-900.43 370.54 -897.75 368.26 -895 366 C-893.64 364.81 -893.64 364.81 -892.26 363.6 C-877.37 350.59 -861.15 339.79 -844 330 C-843.14 329.51 -842.28 329.01 -841.39 328.5 C-761.99 283.27 -671.09 268.59 -484.67 241.15 C-398.7 229.52 -311.71 215.74 -201 169 C-199.67 168.35 -199.67 168.35 -198.32 167.68 C-172.93 155.05 -149.45 139.23 -127 122 C-126.09 121.3 -126.09 121.3 -125.16 120.59 C-113.13 111.34 -101.64 101.5 -90.46 91.24 C-88.27 89.25 -86.05 87.3 -83.81 85.38 C-80.46 82.47 -77.33 79.38 -74.25 76.19 C-72.38 74.37 -70.48 72.69 -68.5 71 C-63.28 66.46 -58.41 61.56 -53.53 56.66 C-51.94 55.07 -50.35 53.48 -48.76 51.89 C-43.83 46.97 -39.01 42 -34.48 36.7 C-31.47 33.24 -28.13 30.11 -24.84 26.91 C-22.04 24.1 -19.46 21.12 -16.86 18.12 C-13.68 14.5 -10.37 11.01 -7.06 7.5 C-6.04 6.41 -6.04 6.41 -4.99 5.3 C-3.33 3.53 -1.66 1.76 0 0 Z " fill="#291F5C" transform="translate(1100,283)"/>  
            <path d="M0 0 C1.29 0 2.59 0 3.92 0 C22.99 0.03 41.88 0.32 60.88 2.19 C62.26 2.32 63.64 2.45 65.03 2.58 C140.57 9.76 140.57 9.76 171.88 25.19 C172.87 25.67 173.86 26.15 174.88 26.65 C182.13 30.38 188.51 35.1 194.88 40.19 C196.05 41.11 196.05 41.11 197.25 42.05 C217.67 59.05 229.94 86.11 232.88 112.19 C234.68 133.82 228.24 154.51 214.52 171.28 C203.67 183.87 191.41 194.59 177.88 204.19 C177.2 204.67 176.52 205.16 175.82 205.66 C119.01 246.18 51.73 264.81 -14.93 282.09 C-15.76 282.3 -16.59 282.52 -17.45 282.74 C-25.89 284.93 -34.33 287.11 -42.78 289.27 C-84.75 300.03 -126.23 311.33 -165.25 330.56 C-166.07 330.97 -166.9 331.37 -167.75 331.79 C-168.51 332.18 -169.28 332.56 -170.07 332.96 C-170.74 333.3 -171.4 333.63 -172.09 333.97 C-174.63 335.49 -176.85 337.3 -179.12 339.19 C-178.14 339.04 -177.16 338.89 -176.15 338.73 C-125.34 331.04 -74.2 327.07 -23.01 322.98 C66.8 315.82 157.06 308.27 326.88 233.19 C327.76 232.34 328.65 231.49 329.57 230.62 C340.79 219.1 348.9 204.41 353.88 189.19 C354.1 188.51 354.32 187.83 354.55 187.13 C361.11 166.69 362.46 145.49 363.88 124.19 C391.3 134.78 417.6 163.11 429.31 189.5 C436.31 206.03 436.41 226.5 429.88 243.19 C425.73 253.01 420.6 261.89 413.88 270.19 C413.45 270.72 413.03 271.24 412.6 271.79 C395.72 292.73 374.52 308.88 351.88 323.19 C351.31 323.54 350.75 323.9 350.17 324.27 C321.45 342.29 290.83 356.02 258.88 367.19 C257.36 367.73 257.36 367.73 255.8 368.28 C166.26 399.95 68.35 409.3 -25.43 421.14 C-86.91 428.76 -86.91 428.76 -148.12 438.19 C-149.05 438.35 -149.98 438.5 -150.93 438.67 C-221.61 450.8 -290.76 468.92 -355.12 501.19 C-355.98 501.61 -356.83 502.04 -357.71 502.48 C-399.11 523.24 -441.04 553.05 -470.06 589.63 C-471.92 591.93 -473.86 594.09 -475.88 596.25 C-520.42 646.08 -542.93 713.16 -557.12 777.19 C-557.78 777.19 -558.45 777.19 -559.12 777.19 C-572.45 726.59 -581.55 675.42 -585.12 623.19 C-585.2 622.22 -585.27 621.26 -585.34 620.27 C-590.67 545.74 -580.76 468.81 -526.12 329.19 C-525.68 328.3 -525.24 327.41 -524.78 326.49 C-514.44 305.87 -502.24 286.16 -489.12 267.19 C-488.37 266.1 -488.37 266.1 -487.61 264.99 C-481.43 256.07 -475.08 247.32 -468.38 238.79 C-467.07 237.12 -465.78 235.44 -464.48 233.77 C-455.81 222.58 -446.63 211.87 -437.12 201.39 C-435.36 199.45 -433.65 197.48 -431.94 195.5 C-422.93 185.2 -413.41 175.38 -403.75 165.69 C-402.92 164.85 -402.09 164.01 -401.23 163.15 C-396.92 158.86 -392.54 154.71 -387.93 150.75 C-385.33 148.5 -382.83 146.16 -380.31 143.81 C-375.72 139.57 -371.01 135.53 -366.14 131.61 C-363.93 129.83 -361.73 128.04 -359.55 126.23 C-313.37 88.1 -260.91 57.84 -205.12 36.19 C-204.11 35.79 -203.1 35.4 -202.06 34.99 C-151.98 15.7 -98.55 5.15 -45.12 1.19 C-43.31 1.05 -43.31 1.05 -41.45 0.9 C-27.65 -0.06 -13.83 -0.01 0 0 Z " fill="#291F5C" transform="translate(586.125,-0.1875)"/>  
          </svg>  
        </span>  
  
        BERRYSTAMP  
  
      </div>  
  
    </footer>  
  
  </div>
</body>
</html>`;
};
