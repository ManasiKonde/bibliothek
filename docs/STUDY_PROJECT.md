# Points to study the project

A short checklist to understand how Bibliothek is built and where things live.

---

## 1. Entry and structure

- **`app/_layout.tsx`** – Root: `SafeAreaProvider` → `AuthProvider` → `BookProvider` → theme. `RootNavigator` shows "Loading…" then either `(tabs)` or `(auth)` based on `user`.
- **`app/(tabs)/_layout.tsx`** – Tab bar: Home, Sell, Wishlist, Profile (icons + labels).
- **`app/(auth)/_layout.tsx`** – Auth stack (Login, Signup).
- **Expo Router** – File-based routes: `app/book/[id].tsx` → `/book/:id`, `app/checkout/[id].tsx` → `/checkout/:id`, `app/orders.tsx` → `/orders`, etc.

**Study:** How does the app decide to show login vs tabs? Where is the first screen defined?

---

## 2. Auth

- **`src/context/AuthContext.tsx`** – `user`, `initializing`, `login`, `signup`, `logout`, `updateProfile`, `sendPasswordReset`, `resetPassword`. User from Supabase session; `user_metadata` for name/location.
- **`app/(auth)/login.tsx`** – Email/password, calls `login()`, then `router.replace("/(tabs)")`.
- **`app/(auth)/signup.tsx`** – Name, email, password; calls `signup()`; on success sets user in context then `router.replace("/(tabs)")`. Link to Terms.

**Study:** Where is the session read on app load? Why does Profile show "Please log in" if we don’t set user right after signup?

---

## 3. Books and BookContext

- **`src/context/BookContext.tsx`** – Central place for books and book-related actions:
  - **State:** `books`, `loading`, `wishlist` (AsyncStorage).
  - **API:** `fetchBooks`, `addBook`, `deleteBook`, `markAsSold`, `clearAllBooks`, `getReviews`, `addReview`, `getOrdersForUser`, `requestBook`, `changeOrder`, `changeRental`, `requestReturn`, `setOrderReturnStatus`, `toggleWishlist`, `isWishlisted`, `clearWishlist`.
- **`src/types/models.ts`** – Types: `Book`, `BookCondition`, `BookFlag`, `Review`, `Order`, `OrderStatus`, `Seller`.
- **DB → app:** `mapRowToBook()` turns Supabase rows (e.g. `seller_id`, `seller_name`, `seller_location`) into `Book` with `book.seller: { id, name, location }`.

**Study:** Where do `books` come from? What is stored in Supabase vs only in the app (e.g. wishlist)?

---

## 4. Main screens (what to open)

| What you want to see | File |
|----------------------|------|
| Home list, search, filter, sort | `app/(tabs)/index.tsx` |
| Add book form, upload images | `src/screens/AddBookScreen.tsx` (used by `app/(tabs)/sell.tsx`) |
| Book detail, gallery, reviews, request button, seller actions | `app/book/[id].tsx` |
| Request to buy or rent | `components/request-form.tsx` |
| Accept, decline, cancel, start a rental | `components/request-actions.tsx` |
| My Rentals, recording a return | `app/rentals.tsx`, `app/rental/[id].tsx` |
| My Orders, return request, approve/reject | `app/orders.tsx` |
| Profile, edit name/location, My Listings, links | `app/(tabs)/profile.tsx` |
| Wishlist | `app/(tabs)/wishlist.tsx` |
| Login / Signup | `app/(auth)/login.tsx`, `app/(auth)/signup.tsx` |
| Terms, About, FAQ | `app/terms.tsx`, `app/about.tsx`, `app/faq.tsx` |

**Study:** How does Home get `books`? How does book detail know if the current user is the seller?

---

## 5. Backend (Supabase)

- **`src/lib/supabaseClient.ts`** – Supabase client; uses `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- **Tables:** `books` (id, title, price, condition, flags, notes, images, seller_*, created_at, sold_at), `reviews`, `orders`. RLS on all.
- **Storage:** `book-images` bucket; upload path `{user.id}/{filename}`.
- **Migrations:** `supabase/migrations/001_*.sql` … `021_*.sql`. Start with 019 (security) and 021 (requests).
- **Edge Functions:** `send-message-notification`, `send-rental-reminders`. There are no payment functions; people pay each other directly.

**Study:** Where is RLS defined for `books`? Who can delete a row? (See `001_books_rls_and_storage.sql`.)

---

## 6. Important patterns in this codebase

- **Navigation:** Prefer `Link href="..." asChild` for list items to avoid some `router.push` issues; use `router.replace("/(tabs)")` after login/signup/add book.
- **Hooks order:** In `app/book/[id].tsx`, all hooks (`useCallback`, `useEffect`) run before any `if (!book) return ...` so React never sees “fewer hooks.”
- **UUID vs string:** Supabase `id`/`seller_id` are UUIDs; app uses strings. `clearAllBooks` deletes by `seller_id` (current user), not by `id <> ''`.
- **Keyboard:** Screens with text inputs use `KeyboardAvoidingView` + `keyboardShouldPersistTaps="handled"` + extra `paddingBottom` so fields stay visible.
- **Errors:** `addBook` and `deleteBook` return `{ ok, error? }` so the UI can show messages and only navigate on success.

**Study:** Why does the book detail screen have two returns (one “not found”, one main content)? Where are hooks relative to that?

---

## 7. Quick “where is…?” map

- **Where is the book list loaded?** – `BookContext.fetchBooks()` in a `useEffect` on mount; also after add/delete/markAsSold.
- **Where are images uploaded?** – `src/lib/photos.ts` → `uploadPhotos()` (Supabase Storage) → URLs go into `book.images`.
- **Where is the order created?** – `BookContext.requestBook()` inserts a request; the `fill_request` trigger in migration 021 fills in the rest.
- **Where is wishlist stored?** – AsyncStorage key `bibliothek_wishlist_<userId>`; BookContext reads/writes it.
- **Where are reviews stored?** – Supabase `reviews` table; BookContext `getReviews` / `addReview`.

---

Use **`docs/FLOW.md`** for flow diagrams and **`ROADMAP.md`** for what’s done vs planned.
