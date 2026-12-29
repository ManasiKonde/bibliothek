# Bibliothek – Current app flow

High-level flow of the app (auth, tabs, and main user journeys).

---

## 1. App entry and auth

```
                    ┌─────────────────┐
                    │     App load    │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │  initializing?  │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              │ Yes          │              │ No
              ▼              │              ▼
     ┌───────────────┐       │     ┌────────────────┐
     │ "Loading…"    │       │     │ user present?  │
     │ (cream screen)│       │     └───────┬────────┘
     └───────────────┘       │             │
                             │    ┌────────┴────────┐
                             │    │ Yes             │ No
                             │    ▼                 ▼
                             │  (tabs)           (auth)
                             │  Home, Sell,      Login
                             │  Wishlist,        Signup
                             │  Profile          (Terms link on signup)
                             │
```

- **Logged in** → root stack shows **(tabs)** (Home, Sell, Wishlist, Profile).
- **Not logged in** → root stack shows **(auth)** (Login, Signup).
- **Modal** is always in the stack (presentation: modal).

---

## 2. Tab structure (when logged in)

```
┌──────────────────────────────────────────────────────────────────┐
│                         (tabs)                                   │
├─────────────┬─────────────┬─────────────┬────────────────────────┤
│   Home      │   Sell      │  Wishlist   │       Profile          │
│   index     │   sell      │  wishlist   │       profile          │
│             │             │             │                        │
│ List books  │ AddBook     │ Saved       │ Account card           │
│ Search      │ Screen      │ book IDs    │ Edit name/location     │
│ Filter      │ (title,     │ → books     │ My Listings            │
│ Sort        │  price,     │ Clear       │ My Orders → /orders    │
│ Tap book →  │  condition, │ Tap book →  │ About → /about         │
│ /book/[id]  │  flags,     │ /book/[id]  │ FAQ → /faq             │
│             │  images)    │             │ Terms → /terms          │
│             │ → Supabase  │             │ Logout                  │
│             │             │             │ Clear All Books (dev)  │
└─────────────┴─────────────┴─────────────┴────────────────────────┘
```

---

## 3. Book detail and actions

```
                         /book/[id]
                              │
              ┌───────────────┼───────────────┐
              │               │               │
              ▼               ▼               ▼
       ┌──────────────┐ ┌─────────────┐ ┌─────────────────┐
       │ View listing │ │ Wishlist    │ │ Seller?         │
       │ (images,     │ │ heart       │ │ (book.seller.id │
       │  condition,  │ │ toggle      │ │  === user.id)    │
       │  price,      │ │ (AsyncStorage│ │                 │
       │  seller,     │ │  local)     │ │ Yes → Mark sold │
       │  flags)      │ └─────────────┘ │      Delete     │
       └──────────────┘                 │ No  → Buy Now   │
              │                         │      (if !sold) │
              │                         └────────┬────────┘
              │                                  │
              ▼                                  ▼
       ┌──────────────┐                  ┌──────────────┐
       │ Reviews      │                  │ Buy Now      │
       │ List +       │                  │ → /checkout/ │
       │ "Write       │                  │   [id]       │
       │  review"     │                  └──────────────┘
       │ (rating +    │
       │  comment)    │
       └──────────────┘
```

- **Buy Now** is shown only when the book is not sold and the current user is **not** the seller.
- Reviews: list from Supabase `reviews`; submit via `addReview` (logged-in user).

---

## 4. Checkout and order creation

```
     /checkout/[id]
            │
            │  book from books.find(id)
            │  user from Auth
            ▼
     ┌──────────────────┐
     │ Book not found?  │──Yes──► "Back to Home" → /
     └────────┬─────────┘
              │ No
              ▼
     ┌──────────────────┐
     │ Confirm Purchase  │
     │ (disabled if      │
     │  !user)            │
     └────────┬─────────┘
              │
              │ On press:
              │ 1. createOrder(book, user) → Supabase orders
              │ 2. markAsSold(book.id)      → books.sold_at
              │ 3. Alert "Order placed"
              │ 4. router.push("/(tabs)")
              ▼
     ┌──────────────────┐
     │ Footer: "By       │
     │ confirming you    │
     │ agree to Terms"   │
     │ → /terms           │
     └──────────────────┘
```

---

## 5. Orders and returns

```
     Profile → "My Orders" → /orders
                    │
                    │  getOrdersForUser(user.id)
                    │  → orders where buyer_id or seller_id = user.id
                    ▼
     ┌─────────────────────────────────────────────────────────┐
     │ Return requests (as seller)                             │
     │ Orders where seller_id = user.id AND status =           │
     │ 'return_requested'                                       │
     │   → Approve → setOrderReturnStatus(id, 'return_approved')│
     │   → Reject  → setOrderReturnStatus(id, 'return_rejected')│
     └─────────────────────────────────────────────────────────┘
     ┌─────────────────────────────────────────────────────────┐
     │ My purchases                                            │
     │ Orders where buyer_id = user.id                         │
     │   status: completed | return_requested |                 │
     │           return_approved | return_rejected            │
     │   If completed and ≤ 7 days → "Request return"         │
     │     → requestReturn(orderId) → status = 'return_requested'│
     └─────────────────────────────────────────────────────────┘
```

---

## 6. Static and info screens

| Route    | From              | Content                    |
|----------|-------------------|----------------------------|
| `/terms` | Signup, Profile, Checkout footer | Terms & Conditions + Return policy |
| `/about` | Profile           | What is Bibliothek, why, what we care about |
| `/faq`   | Profile           | Accordion FAQs              |
| `/orders`| Profile "My Orders" | Orders list, return request, approve/reject |

---

## 7. Data and backend

```
     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
     │ AuthContext │     │ BookContext │     │  Supabase   │
     │ user        │     │ books       │     │  auth      │
     │ login       │     │ wishlist    │     │  books     │
     │ signup      │     │ fetchBooks  │     │  reviews   │
     │ logout      │     │ addBook     │     │  orders    │
     │ updateName  │     │ deleteBook  │     │  storage   │
     │ updateLoc   │     │ markAsSold  │     │  (images)  │
     └─────────────┘     │ getReviews  │     └─────────────┘
                        │ addReview   │
                        │ createOrder │
                        │ getOrders  │
                        │ requestReturn
                        │ setOrderReturnStatus
                        └─────────────┘
```

- **Wishlist** is stored in AsyncStorage (device-local); everything else that persists uses Supabase (auth, books, reviews, orders, storage).

---

## 8. One-screen summary

```
     [Auth]                    [Tabs]
  Login / Signup     →     Home | Sell | Wishlist | Profile
        │                         │
        │                    Home: list → /book/[id]
        │                         │
        │                    Book: Buy Now → /checkout/[id]
        │                         │         Reviews, Wishlist, Seller actions
        │                    Checkout: Confirm → order + markAsSold → Home
        │                         │
        │                    Profile: My Orders → /orders
        │                         │             About, FAQ, Terms, Logout
        │                    Orders: Request return (buyer), Approve/Reject (seller)
        │
        └── Terms link on signup; Terms link on checkout footer
```

You can open `docs/FLOW.md` in the repo or any Mermaid-supported viewer to see the diagrams rendered.
