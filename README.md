# Bibliothek

A React Native (Expo) marketplace app for second-hand books. Readers can buy, sell and rent books, chat with each other, and manage orders, returns and rentals.

**Tagline:** *Where the stories travel.*

---

## Features

- **Accounts** – Sign up, log in and reset a password by email code (Supabase Auth). Profile with name, location and an optional delivery address.
- **Browse** – Search by title, filter by condition, sort by price. Book pages have a photo gallery with zoom, condition notes and reviews.
- **Sell or rent out** – List a book with up to 5 photos, a price, its condition and damage flags. Rentals also have a period, rules, a deposit and fees.
- **Buying** – The buyer sends a request; the seller accepts or declines. Accepting marks the book as sold and declines other requests.
- **Renting** – Works the same way. The rental period starts when the renter confirms having the book. The seller records the return, with photos and any late or damage fee.
- **Returns** – A buyer can request a return within 7 days of delivery; the seller approves or rejects it.
- **Chat** – One conversation per person per book, with unread counts.
- **Wishlist** – Saved on the phone, separately for each account.

Buyers and sellers pay each other directly. The app does not take payments.

### How the rules are enforced

The app is not trusted with anything important. Postgres checks every change:

- **Row level security** decides who can see and change each row.
- **Column permissions** mean a request contains only the book, a name and optional delivery details.
- **Triggers** fill in the buyer, seller, price, terms and status, and allow only valid status changes.
- **Row locking** on the book means it cannot be sold or lent twice, even if two requests are accepted at once.
- Delivery details are removed when a request is declined or cancelled.

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| App | React Native (Expo SDK 54), TypeScript, expo-router |
| UI | React Navigation (tabs + stack), react-native-safe-area-context, Ionicons, Moti (login/signup), Fraunces and DM Sans fonts |
| Backend | Supabase (Auth, Postgres, Edge Functions) |
| State | React Context (AuthContext, BookContext) |
| Storage | Supabase Storage (book photos), AsyncStorage (session, wishlist) |

---

## Project Structure

```
bibliothek/
├── app/                    # expo-router screens
│   ├── _layout.tsx         # Root: AuthProvider, BookProvider, Stack (tabs | auth)
│   ├── (tabs)/             # Main tabs: Home, Sell, Wishlist, Profile
│   │   ├── index.tsx       # Home (browse books)
│   │   ├── sell.tsx        # Sell (wraps AddBookScreen)
│   │   ├── wishlist.tsx
│   │   └── profile.tsx
│   ├── (auth)/             # Login, Signup, Forgot password
│   ├── book/[id].tsx       # Book detail (buy/rent, wishlist, reviews, message)
│   ├── checkout/[id].tsx   # Request to buy
│   ├── rent-checkout/[id].tsx  # Request to rent
│   ├── order/[id].tsx      # Order detail (seller/buyer actions)
│   ├── orders.tsx          # Orders list
│   ├── rental/[id].tsx     # Rental detail (return, recorded charges)
│   ├── rentals.tsx         # Rentals list
│   ├── inbox.tsx           # Conversations list
│   ├── messages/[bookId].tsx  # Chat for a book
│   ├── about.tsx, faq.tsx, terms.tsx
│   └── modal.tsx
├── src/
│   ├── context/
│   │   ├── AuthContext.tsx   # User, login/signup/logout, profile fields, push
│   │   └── BookContext.tsx   # Books, wishlist, orders, rentals, messages
│   ├── theme.ts              # Colours and fonts
│   ├── lib/
│   │   ├── supabaseClient.ts
│   │   ├── photos.ts         # Photo upload and delete
│   │   └── validation.ts     # Email and password checks
│   ├── services/
│   │   ├── bookService.ts          # Unused; to be cleaned up
│   │   ├── deliveryService.ts      # Unused; to be cleaned up
│   │   └── notificationService.ts  # Push registration
│   ├── screens/
│   │   └── AddBookScreen.tsx # List a book (sell or rent)
│   └── types/
│       └── models.ts         # Book, Order, Rental, Message, Review, etc.
├── components/              # Shared UI (text, book card, request form, headers)
├── hooks/
├── assets/
├── supabase/
│   ├── migrations/          # SQL migrations (books, orders, rentals, messages, etc.)
│   ├── functions/           # Edge Functions (message notifications, rental reminders)
│   └── README_BACKEND.md    # Backend setup steps
├── app.json
├── package.json
└── tsconfig.json
```

---

## Prerequisites

- Node.js (LTS)
- npm or yarn
- Expo Go (for quick dev) or a development build (needed for push notifications)
- Supabase project

---

## Environment Variables

Create a `.env` in the project root (and set the same in EAS/CI for builds):

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

---

## Setup

1. **Clone and install**

   ```bash
   cd bibliothek
   npm install
   ```

2. **Environment**

   Copy `.env.example` to `.env` (or create `.env`) and set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

3. **Supabase**

   - Create a Supabase project.
   - Run your migrations (tables: `books`, `orders`, `rentals`, `messages`, `reviews`, `push_tokens`, `rental_transactions`, etc. – align with `BookContext` and your schema).
   - Deploy Edge Functions: `send-message-notification`, `send-rental-reminders`.

4. **Run**

   ```bash
   npx expo start
   ```

   Then open in Expo Go (scan QR) or run a development build. Push notifications need a development build (e.g. `npx eas build --profile development`).

---

## Database schema

Migrations live in `supabase/migrations/`. Run them **in this order** in the Supabase SQL Editor (or use `supabase db push` with the CLI):

| Order | File | What it does |
|-------|------|--------------|
| 1 | `001_books_rls_and_storage.sql` | RLS + storage policies for `books` and `book-images` |
| 2 | `002_books_add_seller_columns.sql` | `seller_name`, `seller_location` on books |
| 3 | `003_books_add_sold_at.sql` | `sold_at` on books |
| 4 | `004_reviews_table.sql` | `reviews` table |
| 5 | `005_orders_table.sql` | `orders` table |
| 6 | `006_books_add_notes.sql` | `notes` on books |
| 7 | `007_orders_return_reason_and_status.sql` | `return_reason`, status values (confirmed, shipped, delivered, return_*) |
| 8 | `008_messages_table.sql` | `messages` table |
| 9 | `009_messages_book_title.sql` | `book_title` on messages |
| 10 | `010_push_tokens.sql` | `push_tokens` table |
| 11 | `011_messages_read_at.sql` | `read_at` on messages |
| 12 | `012_books_listing_type_and_rental.sql` | `listing_type`, rental fields on books |
| 13 | `013_rentals_table.sql` | `rentals` table |
| 14 | `014_rental_violations.sql` | `rental_violations` table |
| 15 | `015_rental_transactions.sql` | `rental_transactions` table |
| 16 | `016_orders_rentals_delivery_address.sql` | Delivery address columns on orders + rentals |
| 17 | `017_orders_rentals_delivery_phone.sql` | `delivery_phone` on orders + rentals |
| 18 | `018_books_extension_major_damage.sql` | Extension + major damage fields on books |
| 19 | `019_security_hardening.sql` | Column permissions, stricter policies and status checks |
| 20 | `020_returns_from_delivery.sql` | `delivered_at`; returns allowed for 7 days after delivery |
| 21 | `021_buy_and_rent_requests.sql` | Buying and renting by request; `price` on orders, `rented_out` on books |

**Note:** You must have the `books` table and `book-images` bucket created first (see `supabase/README_BACKEND.md` Step 0 if needed).

| Table | Purpose |
|-------|---------|
| **books** | Listings: `id`, `title`, `price`, `condition`, `flags`, `notes`, `images`, `seller_id`, `seller_name`, `seller_location`, `created_at`, `sold_at`, `rented_out`. For rent: `listing_type`, `rental_days`, `usage_rules`, `damage_penalty`, `late_penalty_per_day`, `security_deposit`, `extension_days`, `extension_fee`, `major_damage_penalty`. RLS: anyone read; sellers add, mark as sold and delete their own. |
| **orders** | Purchases: `id`, `buyer_id`, `buyer_name`, `book_id`, `book_title`, `seller_id`, `price`, `status` (requested, declined, cancelled, confirmed, shipped, delivered, return_*; completed on older orders), `return_reason`, `created_at`, `delivered_at`, delivery columns (`delivery_address`, `delivery_city`, `delivery_pincode`, `delivery_phone`, `delivery_lat`, `delivery_lng`). RLS: buyer/seller see own. |
| **reviews** | Per-book reviews: `id`, `book_id`, `user_id`, `user_name`, `rating`, `comment`, `created_at`. RLS: anyone read; insert own; delete own. |
| **messages** | Chat per book: `id`, `book_id`, `book_title`, `from_user_id`, `to_user_id`, `text`, `created_at`, `read_at`. RLS: participants read; a buyer can write to the seller and either side can reply; only the receiver can mark as read. |
| **rentals** | Rent agreements: `id`, `book_id`, `book_title`, `seller_id`, `buyer_id`, `buyer_name`, terms (rental_days, usage_rules, damage_penalty, late_penalty_per_day), amounts (rental_fee, security_deposit, extension_fee), dates (start_date, due_date, return_date, extended_due_date), `status` (requested, accepted, declined, cancelled, active, overdue, completed), `pre_rental_images`, `return_images`, `extension_used`, delivery columns. RLS: buyer/seller see their own; triggers limit the changes. |
| **rental_violations** | Warnings/restrictions: `user_id`, `warning_count`, `restricted_until`, `blocked`. RLS: user reads own; only the database updates it, after late returns. |
| **rental_transactions** | Record of fees: `rental_id`, `type` (late_fee, damage_fee), `amount_paise`, `notes`, `created_at`. RLS: visible to buyer/seller of the rental. |
| **push_tokens** | Expo push tokens: `user_id`, `token` (unique). RLS: user manages own. |

**Storage:** Bucket `book-images` for listing photos. Policies: anyone read; authenticated upload/delete only under path `{auth.uid()}/...`.

See `supabase/README_BACKEND.md` for step-by-step RLS and storage setup.

---

## Running Edge Functions locally

You need the [Supabase CLI](https://supabase.com/docs/guides/cli) and a local Supabase project (or link to a remote project).

1. **Install CLI:** `npm i -g supabase` (or see official docs).

2. **Link project (optional):** From the repo root, `supabase link --project-ref YOUR_REF` so local commands use your hosted DB and secrets.

3. **Serve functions:**
   ```bash
   supabase functions serve
   ```
   By default this serves all functions in `supabase/functions/`. Use `--env-file .env.local` to pass a local env file.

4. **Invoke from app:** Point the app at your local functions by setting `EXPO_PUBLIC_SUPABASE_URL` to your **hosted** project URL (recommended). Edge Function requests from the app go to the hosted project; for local-only testing you’d use a tunnel (e.g. `ngrok`) and override the functions URL if your client supports it. In practice, deploy functions to the hosted project; use `supabase functions serve` to develop and test new function code before deploying with `supabase functions deploy`.

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start Expo dev server |
| `npm run android` | Run on Android (native build) |
| `npm run ios` | Run on iOS (native build) |
| `npm run web` | Start for web |
| `npm run lint` | Run Expo lint |

---

## Deployment

- **EAS Build:** Use `eas.json` and `npx eas build --platform android` (or ios). Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as EAS Secrets or in `eas.json` env.
- **App config:** In `app.json`, set a proper `android.package` (e.g. `com.yourname.bibliothek`) for Play Store; `scheme` is already set for linking.
- **Push:** Configure FCM (Android) / APNs (iOS) and Expo push credentials for production notifications.

---

## License

Private. All rights reserved.
