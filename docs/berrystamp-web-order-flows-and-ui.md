# BerryStamp Web Application (`berrystamp.com`) — Order Flows, Profiles & UI Documentation

> Observed directly on `https://berrystamp.com/` (live authenticated session across Customer, Designer, and Printer profiles) and verified against the deployed SPA UI modules and `https://berrystamp-backend-production.up.railway.app/api/v1/*` network traffic.

---

## 1. Multi-Profile Account Architecture & Role Switching

A single BerryStamp user account (`GET /api/v1/user`) can hold up to three active profiles simultaneously:

| Profile Type | Role Identifier | Profile Header (`profileType`) | Sample Profile Observed |
| :--- | :--- | :--- | :--- |
| **Customer** | `ROLE_CUSTOMER` | `CUSTOMER` | `Farinde Tosin` (`id: 3`) |
| **Designer** | `ROLE_DESIGNER` | `DESIGNER` | `Berrystamp Designer` (`id: 4`) |
| **Printer** | `ROLE_PRINTER` | `PRINTER` | `Berrystamp Print` (`id: 6`) |

### Switching Profiles (`My Account` Dropdown)
- Clicking **`My Account`** in the top-right header opens a menu with:
  - Active user summary (`Farinde Tosin`, email)
  - `Accounts You Follow`
  - Role switchers for the other two profiles: e.g., `Switch to Designer` / `Switch to Printer` (when on Customer), `Switch to Customer` / `Switch to Printer` (when on Designer), or `Switch to Customer` / `Switch to Designer` (when on Printer)
  - `Refer a Friend` (`/referral`)
  - `Settings` (`/settings/:tab` — *Edit profile*, *My account*, *Billing and payment*, *Change password*, *Email*, *Help*)
- Switching updates the active role and redirects to the role's landing view (`/` for Customer, `/designer/:profileId/dashboard` for Designer, `/printer/:profileId/dashboard` for Printer).
- Subsequent API requests send `profileType: CUSTOMER | DESIGNER | PRINTER` (and `profileId` where applicable, such as `GET /api/v1/gallery?profileId=6`).

---

## 2. UI & Navigation Across All Three Profile Types

### Shared Top Header Bar
Across all roles, the top bar displays:
- **Promo banner** (top strip)
- **BerryStamp logo**, global **Search** input, **Notifications** bell (with unread badge count), **Cart** icon (with item count), **Favorites** heart (with count), **`My Account v`** dropdown, and **`Logout`**.

### Secondary Navigation Bar by Profile

| Profile | Navigation Tabs | Landing Route |
| :--- | :--- | :--- |
| **Customer** | `Home`, `Market Place`, `Custom design`, `Orders`, `Message`, `Sell your design`, `On-demand printer` | `/` |
| **Designer** | `Dashboard Overview`, `My Shop`, `Orders`, `Message`, `Wallet`, `Walk-Through` | `/designer/:profileId/dashboard` |
| **Printer** | `Dashboard Overview`, `My Shop`, `Orders`, `Message`, `Wallet`, `Walk-Through` | `/printer/:profileId/dashboard` |

### Role-Specific Workspace UI

#### A. Customer UI
- **Home (`/`)**: Hero banner (`Start Shopping`), *How we operate* (Buy/Customize a design -> Find printer -> Pickup/Delivery), *Explore recent designs*, *Featured designs*, *Our promise to you* (100% Safe payment, Escrow Policy, Reliability), testimonials.
- **Market Place (`/market-place`)**: Left filter sidebar (*Product Category*: Clothing/Apparel, Facemask, Sticker, Phone Case, Home/Living, Tote, Kids, Wall arts/Frames, Accessory/Mugs; *Design Category*: Abstract, Minimalist, Conceptual, Fun and Casual, Typographic, Feminine, Masculine, Nature, Kiddies; *Price(₦)* slider/range; *Discount Percent* & sort tags: Most Recent, Best Seller, Most popular, Best deals; `Apply Now` / `Clear filters`). Product cards show heart/favorite toggle, printer-lock icon when bound to a printer, and gold crown icon when `influencerDesign` is true.
- **Custom design (`/custom-design`)**: Lists completed/approved custom designs ready to print, plus **`New custom design`** CTA (`/new-custom-design`).
- **On-demand printer (`/printer` & `/sellers/printers`)**: Onboarding landing page (`Let's go` / `Get Started`) and browseable directory of verified Designers and Printers (`/sellers/:profiletype`) with `View profile` and `Message` buttons.

#### B. Designer UI (`Berrystamp Designer`)
- **Dashboard Overview (`/designer/:id/dashboard`)**:
  - *Designer's statistics*: Business Performance % (`92.0%`), *Insights and analytics* (`Accounts following you`, `Accounts you follow`), Verified profile summary card (Earnings, Rating, Followers).
  - KPI tiles: `Completed order`, `Overall Earning`, `Overall ratings`, `Job success`, `Cancelled order`.
  - Charts: *Overall Payment Status* donut chart (`Paid`, `Pending`, `Cancelled`) + `Wallet History` button; *Account Overview* bar chart (`Monthly` selector, SVG/PNG/CSV export).
- **My Shop (`/designer/:id/shop`)**:
  - Banner, avatar, star rating, reviews/followers/following counts, bio & specializations, `Edit Shop Profile`, `Share Profile`, **`Create Collection`**, and **`Upload Design`** (`/designer/:id/upload-product`).
  - Two tabs: `Design` (showing `Approved` status chips, influencer crown badges, and `...` context menu) and `Collection`.
- **Upload New Product (`/designer/:id/upload-product`)**:
  - **`Enable Influencer Merch`** toggle (*"Customers will purchase directly without negotiation or messaging"*).
  - Product name, Product description, Art Images (`1200px by 1200px`), Cover Image (`1200px by 1200px`, auto-watermarked), Mockup Image(s) (each mockup pops up **`Input Mockup details`**: Mockup Category, Mockup name, `Limit Quantity` + quantity stepper, Select colors), Design Category checkboxes, Selling Price (*"Berrystamp fee of 20% will be deduct"*), `Do you want to assign this design to a particular printer` (`Yes` / `No`), `Can customers request customization this design` (`Yes` / `No`), Add tags.
- **Wallet (`/wallet`)**: Main Balance card with `Withdraw` action + `Transactions` table (`CREDIT` / `DEBIT`, Transaction ID, Date, Amount) with date-range and search filters.
- **Walk-Through (`/designer/walk-through`)**: Built-in visual onboarding guide covering registration, shop setup, product upload, chat offers, order delivery, 5-review limit, termination, and wallet withdrawal.

#### C. Printer UI (`Berrystamp Print`)
- **Dashboard Overview (`/printer/:id/dashboard`)**: Same analytics layout as Designer (`Printer's statistics`, Business Performance %, Earnings, Rating, Followers, Payment Status donut, Monthly Account Overview bar chart).
- **My Shop (`/printer/:id/shop`)**:
  - Banner, avatar, rating (`6 Reviews`), followers/following, bio & specializations, `Edit Shop Profile`, `Share Profile`.
  - Printer-specific header buttons: **`Change Store Location`** (rendered as `Cheange Store Location`) and **`Upload work`**.
  - **`Work Gallery`** grid showing past print jobs (`GET /api/v1/gallery?profileId=:id`).
- **Orders (`/orders` & `/orders/printers/grouped/:designId`)**: Displays both individual `PRINT REQUEST` rows and grouped `👑 Influencer` design rows (see Section 6).
- **Wallet (`/wallet`)**: Main Balance + `Withdraw` + `Transactions` table (escrow releases 48h after customer delivery confirmation).
- **Walk-Through (`/printer/walk-through`)**: Built-in visual guide covering printer setup, work gallery, offer creation, `Contact Logistics`, `Download Design`, `Item Review`, `Chat Room`, `Terminate Order`, and wallet withdrawal.

---

## 3. End-to-End Order Creation Flows (Making an Order)

BerryStamp supports **six distinct order creation paths** depending on the design type (`regular`, `printer-locked`, `influencerMerch`), entry point (`Design Detail`, `Cart`, `Custom Design`), and item source (`From Customer` vs `From Printer`).

```mermaid
flowchart TD
    A["Browse Marketplace (/market-place)"] --> B["Design Detail (/design/:id)"]
    B --> C{"Select Mockup, Colour, Size, Qty"}
    C --> D["Add to Cart -> /cart"]
    C --> E["Print Now"]
    B -->|"If openForCustomization"| F["Request customization -> /new-custom-design?designId=..."]

    D --> D1["Open Printing Tab"]
    D --> D2["Locked Printing Tab"]
    D1 --> E
    D2 --> E

    E -->|"influencerMerch == true"| G["Confirm Order Modal (Instant Checkout)"]
    G -->|"printerLocked + fixedPrice"| G1["POST /orders-request/print -> POST /orders -> POST /orders/:id"]
    G -->|"open / multi-item influencer"| G2["POST /orders/instant"]
    G1 --> PAY["Redirect to Paystack paymentUrl"]
    G2 --> PAY

    E -->|"influencerMerch == false"| H["Printing Preferences Modal"]
    H -->|"Has assigned printer.id"| I["POST /api/v1/orders-request/print"]
    H -->|"No assigned printer"| J["/printers/list/:orderId (Radius 0-100km)"]
    J --> K["Click Message on Printer -> POST /orders-request/print/multi"]
    I --> CHAT["/message/:conversationId"]
    K --> CHAT

    F --> CHAT
    CD["Custom Design (/custom-design -> /new-custom-design)"] --> CD2["Select Designers (/designers/list/:orderId)"]
    CD2 -->|"POST /orders-request/design"| CHAT
```

### Flow 1: Regular Marketplace Design -> `Print Now` (Open Printing)
1. **Design Detail (`/design/:id`)**:
   - Customer views design cover, designer shop link, collection link, price (`₦...`), and **`Select Mockup`** thumbnails.
   - Selecting a mockup reveals **Colour** swatches, **Sizes** (`XXS`, `XS`, `S`, `M`, `L`, `XL`, `XXL`), and **Quantity** (`-` / `+`, capped at `availableQty` when `limitedStatus` is true).
   - Clicking **`Print Now`** (without `influencerMerch`) opens the **`Printing Preferences`** modal.
2. **`Printing Preferences` Modal**:
   - `Estimated Amount(₦)` (optional budget estimate)
   - `Preferred delivery date` (date picker, required)
   - `Delivery Address` (Maptiler Nigeria geocoding autocomplete: `api.maptiler.com/geocoding/{query}.json?country=NG`, required)
   - `Do you have you own item?`:
     - **`From Customer`**: *"Yes, I have my items and I would like a pickup and delivery service"* -> reveals **`Pickup Address`** (Maptiler autocomplete, required).
     - **`From Printer`**: *"No, Get Item from the printer's inventory with delivery service"*.
   - Clicking **`Continue`** requests browser geolocation (`navigator.geolocation.getCurrentPosition`), stores the draft in local storage under a UUID, and navigates to `/printers/list/:orderId`.
3. **On-Demand Printers Selection (`/printers/list/:orderId`)**:
   - Queries nearby printers within a configurable radius (`Printers Distance` modal slider: `0Km–100Km`, default `50Km`).
   - Clicking **`Message`** on a printer card submits `POST /api/v1/orders-request/print/multi` (`{ printRequestDtoList: [...] }`) and navigates directly to `/message/:conversationId`.

### Flow 2: Printer-Locked Design (Non-Influencer)
- When `design.printer?.id` is present on `/design/:id`, a lock banner displays: *"This design can only be printed by `<Printer Name>`"*.
- Clicking `Print Now` opens **`Printing Preferences`**.
- Because `printerId` is already locked on the single item, clicking **`Continue`** skips `/printers/list/:orderId`, calls `POST /api/v1/orders-request/print` directly with `printerId`, and opens `/message/:conversationId` with that printer.

### Flow 3: Shopping Cart (`/cart`) — `Open Printing` vs `Locked Printing`
- Adding items via **`Add to Cart`** (`POST /api/v1/cart-items/:designId/:mockId`) opens the slide-out **Cart Drawer** (`CartModal`) with item preview, `#amount`, `Qty`, `Remove`, `View Cart`, and `Continue Shopping`.
- On `/cart`, items are split into two tabs:
  - **`Open Printing`**: Items where `!design.printer?.id && !design.influencerDesign`.
    - Each item card lets the user adjust **Color**, **Size**, and **Quantity** (opens `Material Specification` modal), select/deselect via checkboxes, or delete.
    - Right-hand **Cart Summary** shows `Design cost`, `Printing cost: -`, `Pickup/delivery: -`, `Subtotal`, **`Print`** button, and an info notice explaining that printing and delivery costs are added after selecting and negotiating with a printer.
    - Clicking **`Print`** opens `Printing Preferences` for all selected open-printing items (unless all selected items are `influencerDesign`, which opens `Confirm Order` instant checkout).
  - **`Locked Printing`**: Items where `design.printer?.id` or `design.influencerDesign` is set.
    - Each item card displays the **Assigned Printer** avatar, name, and `distanceInKm`.
    - Clicking **`Print Selected (N)`** opens `Printing Preferences` pre-bound to the assigned printer(s).

### Flow 4: Influencer Merch / Instant Checkout (`influencerMerch: true`)
- Uploaded via `Enable Influencer Merch` toggle (*"Customers will purchase directly without negotiation or messaging"*), marked with a gold crown badge (`InfluencerBadge`).
- On `/design/:id`, if `design.printer?.id` and `mock.fixedPrice != null`, the displayed total is `₦(mock.fixedPrice + design.amount)` with caption **`includes printing & delivery`**.
- Clicking **`Print Now`** opens the **`Confirm Order`** modal (instead of `Printing Preferences` / chat negotiation):
  - `Delivery Address` (Maptiler autocomplete)
  - `Phone Number` (auto-filled from `user.phoneNumber` if present)
  - `Order Total` summary (*"Includes design, printing & delivery"*)
  - **`Pay for Order`** button:
    - If `printerLockedItem` (`printerId` + `fixedPrice`): chains `POST /api/v1/orders-request/print` -> `POST /api/v1/orders` (`deliveryDate` = +7 days) -> `POST /api/v1/orders/:orderId` (`payForOrder`) -> redirects to Paystack `paymentUrl`.
    - Otherwise: calls `POST /api/v1/orders/instant` (`{ items, deliveryAddress, phoneNumber }`) -> redirects to Paystack `paymentUrl`.

### Flow 5: Custom Design From Scratch (`/custom-design` -> `/new-custom-design`)
1. Customer clicks `Custom design` -> **`New custom design`** (`/new-custom-design`).
2. **3-Section Brief Form**:
   - **What are you designing for?** (31 radio options: *Birthday Ceremony*, *Graduation Ceremony*, *Wedding Ceremony*, *Commercial Merchandise*, *Branding and logo*, *Personal Item*, *Others*, etc.)
   - **What Item(s) would you like to print on?** (22 multi-select checkboxes: *Flier*, *Sweat shirt*, *Hoodie*, *Cap*, *Tshirt*, *Flask*, *Umbrella*, *Water bottle*, *Socks*, *Pen*, *Books*, *Keyholder*, *Bag*, *Sticker*, *Short pant*, *Phone case*, *Pillow*, *Picture frame*, *Banner*, *Card*, *Equipment*, *Others*)
   - **Preferred design theme** (9 radio options: *Fun*, *Minimal*, *Typographic*, *Masculine*, *Kiddies*, *Conceptual*, *Abstract*, *Feminine*, *Nature*)
3. Clicking **`Select designers`** saves the brief locally and navigates to `/designers/list/:orderId` (**On-demand designers**).
4. Clicking **`Message`** on any Designer card calls `POST /api/v1/orders-request/design` (`createCustomDesignRequest`) and opens `/message/:conversationId`.
5. **Post-Completion Printing**: Once the Designer finishes and the Customer approves the custom design order, the finished design appears on `/custom-design` (`/custom-design/:id`), where the Customer can pick mockups, colour, size, quantity, and click **`Print Now`** (`customDesign: true`) to send it to a Printer via Flow 1.

### Flow 6: Request Customization on an Existing Design
- On `/design/:id`, if `openForCustomization` is true, a **`Request customization`** link appears above `Add to Cart` / `Print Now`.
- It navigates to `/new-custom-design?designId=:designId&designerId=:designerId`.
- Submitting the same 3-section brief shows **`Message Designer`** (instead of `Select designers`) and calls `POST /api/v1/orders-request/customization` directly into `/message/:conversationId` with that design's creator.

### Note on Ordering While Switched to Designer or Printer
- Live testing confirmed that switching `My Account` to **Designer** or **Printer** does **not** block navigating directly to `/market-place`, `/design/:id`, `Add to Cart`, `/cart`, or opening `Printing Preferences`.
- **However**, order acceptance/rejection/payment in `/message/:conversationId` is strictly gated on `user.currentRole === "ROLE_CUSTOMER"` (and `customerProfile.id`), and `/order/:orderId` renders role-specific action bars based on active `profileType`. To accept an offer, pay for an order, or confirm delivery as the buyer, the user must switch to **Customer** (`My Account -> Switch to Customer`).

---

## 4. Chat Negotiation, Offer Creation & Payment (`/message/:conversationId`)

Messaging is powered by REST (`GET /api/v1/conversations`, `GET /api/v1/conversations/:id/messages`, `POST /api/v1/messages/send`) plus WebSocket real-time updates (`/ws/messages?profileType=...&conversationId=...`).

### Conversation List Subtitles
Each thread displays a contextual status line based on `lastMessage.chatType`:
- `ORDER_REQUEST`: *"You made an order request"* (sender) / *"You received an order request"* (recipient)
- `ORDER`: *"You sent an offer"* (provider) / *"You received an Offer"* (customer)
- `FILE`: *"You sent a attachment"* / *"You received a file"*
- `DIRECT`: message snippet

### Provider Side (Designer / Printer): Viewing Request & Creating an Offer
1. Inside the chat, the `ORDER_REQUEST` message renders as a thumbnail card with **`View details`**.
2. Clicking **`View details`** opens **`Product details and specifications`**:
   - For **Print requests** (`orderType === "PRINT"`): shows Selected item image, Item design mockup image, Item name, Item preference (Colour, Size, Quantity), Selected Item source (`From Customer` / `From Printer`), Budget Estimate, Preferred date of delivery, and Delivery Address.
   - For **Design / Customization requests** (`orderType === "DESIGN"`): shows Item design thumbnail, Purpose, Theme, and Mocks list.
   - If the active profile is the `providerProfile`, a **`Create Offer`** button is displayed.
     *(Note: For Print requests, the web UI verifies that the Printer has a saved shop `latitude`/`longitude` before allowing offer creation, prompting `/settings/edit` if missing.)*
3. Clicking **`Create Offer`** opens **`Create New Order`** modal:
   - `Order title`
   - `Brief description of order agreed specifications`
   - `Agreed amount(₦)`
   - `Agreed date of delivery`
   - *(Print requests only)*: `Delivery fee(₦)`, `Select agreed Item source` (`From Customer` / `From Printer`), and `Pickup fee(₦)` (shown when `From Customer` is selected).
   - Clicking **`Create Order`** calls `POST /api/v1/orders`, creating an order in `REVIEW` status and posting an `ORDER` offer card into the chat.

### Customer Side: Reviewing Offer & Paying (Self or Sponsored)
1. The `ORDER` offer card in chat displays Title, Description, Total Amount, Timeline (`Due on ...`), Status (`REVIEW`, `ACTIVE`, `REJECTED`, `CANCELLED`, etc.), and **`View Details`**.
2. Clicking **`View Details`** opens the **`Order Details`** modal (*"Review information to ensure details is exactly as agreed with printer before accepting"*), showing Title, Description, Design amount, Printing amount, Delivery amount, Pickup amount (if customer-provided), Agreed date of delivery, and Need pickup logistics (`Yes`/`No`).
3. When `user.currentRole === "ROLE_CUSTOMER"` and `orderStatus === "REVIEW"`:
   - **`Reject Order`**: calls `PATCH /api/v1/orders/:id/decline` -> sets status to `REJECTED`.
   - **`Pay for Order`**: opens the **`Payment method`** modal with two options:
     1. **`Pay by yourself`**: calls `POST /api/v1/orders/:id` (`payForOrder`) and redirects to Paystack `paymentUrl`.
     2. **`Sponsored payment`**: calls `POST /api/v1/sponsored-payments/order/:id`, generating a shareable URL `/sponsored-payment/:paymentRef` that **expires in 1 hour** (auto-cancelling the order if unpaid). Opening `/sponsored-payment/:paymentRef` shows the requester's name, `₦amount`, `From <providerName>`, an email input, countdown timer, and `Make payment` button (`POST /api/v1/public/sponsored-payments/:paymentRef/pay`).
   - If the provider views the `Order Details` modal while `REVIEW`, they see a **`Cancel Order`** button (`PATCH /api/v1/orders/:id/cancel`).

---

## 5. Order Lifecycle & Status State Machine

Order status badges are rendered by `StatusChip`:

| Status | Meaning | Badge Colors (Text / BG) |
| :--- | :--- | :--- |
| `REVIEW` | Offer created (or influencer order pending review/payment) | `#F9A70D` / `#F9A70D1A` |
| `ACTIVE` | Paid and in progress by Designer or Printer | `#3E2F8A` / `#3E2F8A0D` |
| `PICKUP_REQUESTED` | Dispatch rider requested to pick up customer's item | `#3E2F8A` / `#3E2F8A0D` |
| `DELIVER_REQUESTED` | Printer contacted Berrystamp dispatch for customer delivery | `#3E2F8A` / `#3E2F8A0D` |
| `AWAITING_CONFIRMATION` | Provider marked order delivered; awaiting Customer confirmation | `#3E2F8A` / `#3E2F8A0D` |
| `COMPLETED` | Customer confirmed delivery / approved design; escrow payout queued | `#339900` / `#129B7A0D` |
| `CANCELLED` | Order terminated/cancelled via dispute modal or expiry | `#FF0022` / `#FF00220D` |
| `REJECTED` | Customer rejected the offer | `#FF0022` / `#FF00220D` |

```mermaid
stateDiagram-v2
    [*] --> REVIEW : Provider creates offer (POST /orders)
    REVIEW --> REJECTED : Customer clicks Reject Order (PATCH /orders/:id/decline)
    REVIEW --> CANCELLED : Provider cancels or Sponsored Link expires (1h)
    REVIEW --> ACTIVE : Customer / Sponsor completes Paystack payment
    ACTIVE --> PICKUP_REQUESTED : Pickup logistics requested (customer-supplied item)
    ACTIVE --> DELIVER_REQUESTED : Printer clicks Contact Logistics
    DELIVER_REQUESTED --> AWAITING_CONFIRMATION : Printer clicks Deliver Order
    ACTIVE --> AWAITING_CONFIRMATION : Designer uploads design & clicks Mark as Complete
    AWAITING_CONFIRMATION --> ACTIVE : Customer submits Design Review (up to 5 revisions)
    AWAITING_CONFIRMATION --> COMPLETED : Customer clicks Confirm Delivery / Approve Order
    ACTIVE --> CANCELLED : Terminate Order (with dispute reason)
```

---

## 6. Order Fulfillment UI: Designer vs Printer vs Customer

### Manage Orders Table (`/orders`)
- Available to all three roles with identical filter tabs (**All Orders**, **Active Orders**, **Completed**, **Cancelled**) and start/end date filters.
- **Columns**: `S/N`, `Last Updated`, `Designer/Printer`, `Order Title` (`PRINT REQUEST`, `DESIGN CUSTOMIZATION`, or grouped design name with `👑 Influencer` badge), `Due On`, `Payment Status` (`PAYMENT VERIFIED` green / `NOT PAID YET` gray), `Amount`, `Status`.
- **Printer Grouping Behavior**:
  - When `profileType === "PRINTER"`, `/orders` also fetches `GET /api/v1/orders/printer/grouped?page=0&size=1000`.
  - Grouped/Influencer merch orders are deduplicated from the flat list and shown as grouped design rows (e.g., `Skull Unhinged`, `Unlimited Edition`, `Things`).
  - Clicking a grouped row navigates to **`/orders/printers/grouped/:designId`** (`👑 Grouped Design Orders` — *"All orders placed for this influencer merch design"*), listing each customer order for that design (`Customer`, `Order Title`, `Due On`, `Payment Status`, `Amount`, `Status`). Clicking an individual row opens `/order/:orderId`.

### Order Detail Page (`/order/:orderId`)
The `/order/:orderId` view adapts dynamically to `orderType` (`DESIGN` vs `PRINT`) and active `profileType`:

#### Shared Elements
- **Order details card**: Title, Description, Designer/Printer name, Order date, Expected delivery date, Design amount, *(Print only: Printing amount, Delivery amount, Pickup amount if `itemProvidedByCustomer`, Delivery Address)*, and Total amount.
- **Live Countdown Timer**: Displayed for non-terminal statuses (`Days : Hours : Minutes : Seconds` until `deliveryDate`, turning red when overdue).
- **Embedded `Chat Room`**: Order-scoped chat (`GET /api/v1/conversations/order/:id/messages`, `POST /api/v1/messages/send/order/:id`).
- **`Terminate Order` button**: Shown when `orderStatus` is `REVIEW` or `ACTIVE`. Opens the **Cancel Order / Dispute Modal** requiring a dispute reason (`PAYMENT_ISSUES`, `UNRESPONSIVE_VENDOR`, `FRAUDULENT_ACT`, `VIOLATION_OF_TERMS`) and optional comment (`PATCH /api/v1/orders/:id/customer/cancel` or `PATCH /api/v1/orders/:id/cancel`).

#### Designer-Specific UI (`/order/:orderId` for `DESIGN` orders)
1. **Top-right Action Bar**:
   - `ACTIVE` (no uploads yet): **`Deliver Order`** -> navigates to `/order/upload/:orderId` (`Upload New Product` form to submit Art Images, Cover Image, Mockup Images, categories, and tags via `POST /api/v1/custom-designs/order/:id`).
   - `ACTIVE` (uploads exist): **`Upload Review`** (`/order/update/:orderId`, up to 6 revision uploads) + **`Mark as Complete`** (`PATCH /api/v1/orders/:id/deliver` -> moves status to `AWAITING_CONFIRMATION`).
   - `AWAITING_CONFIRMATION`: Displays `"Waiting for customer to accept order"`.
2. **`Received reviews` Section**:
   - Shows *"Your client can only review this order only 5 times"* with counter (`0/5 used`) and uploaded design cards + client revision comments.

#### Printer-Specific UI (`/order/:orderId` for `PRINT` orders)
1. **Top-right Action Bar**:
   - `ACTIVE`: **`Delivery Note`** button + **`Contact Logistics`** button (opens *"Get Berrystamp dispatch"* modal -> `POST logistics/request` with `requestType: "DELIVERY"` -> moves status to `DELIVER_REQUESTED`).
   - `DELIVER_REQUESTED`: **`Delivery Note`** + **`Deliver Order`** button (`PATCH /api/v1/orders/:id/deliver` -> moves status to `AWAITING_CONFIRMATION`).
   - `AWAITING_CONFIRMATION`: **`Delivery Note`** + `"Printer: Awaiting Confirmation"`.
   - `COMPLETED`: **`Delivery Note`** + `"Printer: Order completed"`.
2. **Delivery Note Export (`BS-DN-XXXXXX`)**:
   - Renders a printable/downloadable PNG receipt (`delivery-note-:id.png`) containing:
     - `DN: BS-DN-000067`, Date, `ORDER NO. BS-ORD-000067`
     - `SENDER (PRINTER)` address & email, `DELIVER TO` customer & landmark
     - `SCAN TO TRACK YOUR ORDER` QR code (links to `/tracking/:trackingId`)
     - `PRODUCT DETAILS` table (`QTY`, `PRODUCT NAME`, `VARIANT / SIZE / COLOR`, `SKU`)
     - Notes to courier & support contact.
3. **`Design` Section (`Show Mockup & preference` toggle)**:
   - Displays cover image, mockup name, and **downloadable print artwork files** (`PATCH /api/v1/orders/:id/design-uploads`, e.g., `pack.png`, `skullUntitled-1...red.png`).
   - Expanding **`Show Mockup & preference`** reveals the specification table: `Mockup image` (clickable lightbox preview), `Mockup item`, `Item source` (`From Printer` / `From Customer`), `Printing type` (`Recommended`), `Colour`, `Size`, and `Quantity`.

#### Customer-Specific UI (`/order/:orderId`)
- **For `PRINT` orders**:
  - `ACTIVE`: `"Waiting for printer to deliver order"`
  - `DELIVER_REQUESTED` / `AWAITING_CONFIRMATION`: **`Confirm Delivery`** button (`PATCH /api/v1/orders/:id/confirm` -> `COMPLETED`).
  - `COMPLETED`: **`Review Order`** button (opens *Thank you* modal -> **`Rate Now`** to `/rating/:providerProfileId`).
- **For `DESIGN` orders**:
  - `ACTIVE` / `AWAITING_CONFIRMATION`: **`Review Design`** (opens revision feedback modal, disabled if `>= 5` revisions or already reviewed) and **`Approve Order`** (enabled once `AWAITING_CONFIRMATION` and design uploaded; calls `PATCH /api/v1/orders/:id/confirm` -> `COMPLETED`).
  - `COMPLETED`: **`Review Order`** (`Rate Now`) + **`Digital Autograph`** section:
    - Notice: *"Digital Autograph: (Design ownership is issued to the customer. No artist can sell this design to another customer, securing your brand identity and exclusivity of your design.)"*
    - **`Download Autograph`** button generates and downloads `Digital-Autograph-XXXXXX.png` with a verification QR code (`https://berrystamp.com/verify/DAXXXXXX`).

---

## 7. Key Backend API Endpoints Observed

| Domain | Method & Path | Purpose |
| :--- | :--- | :--- |
| **Auth / User** | `POST /api/v1/auth/login`, `GET /api/v1/user` | Login & fetch all 3 profiles (`customerProfile`, `designerProfile`, `printerProfile`) |
| **Cart** | `GET /api/v1/cart-items`, `POST /api/v1/cart-items/:designId/:mockId`, `DELETE /api/v1/cart-items/:id`, `DELETE /api/v1/cart-items` | Manage cart items (split client-side into Open vs Locked Printing) |
| **Order Requests** | `POST /api/v1/orders-request/print` | Single/locked print request |
| | `POST /api/v1/orders-request/print/multi` | Multi-item print request to selected printer |
| | `POST /api/v1/orders-request/design` | Custom design request from scratch |
| | `POST /api/v1/orders-request/customization` | Customization request on an existing design |
| | `GET /api/v1/orders-request/:id` | Fetch request details for chat `View details` modal |
| **Orders** | `GET /api/v1/orders?page=...&size=...&orderStatus=...&startDate=...&endDate=...` | Fetch role-scoped orders (`profileType` header) |
| | `POST /api/v1/orders` | Provider creates offer (`Create New Order`) |
| | `POST /api/v1/orders/instant` | Direct instant checkout (Influencer Merch) |
| | `POST /api/v1/orders/:id` | Initiate Paystack payment (`payForOrder`) |
| | `PATCH /api/v1/orders/:id/decline` | Customer rejects offer (`REJECTED`) |
| | `PATCH /api/v1/orders/:id/deliver` | Designer/Printer marks order delivered (`AWAITING_CONFIRMATION`) |
| | `PATCH /api/v1/orders/:id/confirm` | Customer confirms delivery / approves design (`COMPLETED`) |
| | `PATCH /api/v1/orders/:id/cancel` / `customer/cancel` | Terminate order with dispute reason (`CANCELLED`) |
| | `PATCH /api/v1/orders/:id/design-uploads` | Printer fetches high-res print files for an order |
| | `GET /api/v1/orders/printer/grouped` & `.../grouped/:designId` | Printer grouped & influencer design orders |
| **Custom Designs** | `GET /api/v1/custom-designs`, `POST /api/v1/custom-designs/order/:orderId`, `GET /api/v1/custom-designs/order/:orderId/designs`, `POST .../review` | Designer deliverables & 5-revision review loop |
| **Sponsored Pay** | `POST /api/v1/sponsored-payments/order/:orderId`, `GET /api/v1/public/sponsored-payments/:ref`, `POST .../pay` | Generate & pay 1-hour sponsored payment links |
| **Chat** | `GET /api/v1/conversations`, `GET /api/v1/conversations/:id/messages`, `GET /api/v1/conversations/order/:id/messages`, `POST /api/v1/messages/send` | Chat threads, offer negotiation, and order chat rooms |
| **Wallets** | `GET /api/v1/wallets`, `GET /api/v1/wallets/histories`, `POST /api/v1/wallets/withdraw` | Role-scoped earnings balance, ledger, and bank withdrawal |
