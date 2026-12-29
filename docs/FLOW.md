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
│             │             │             │ Delete all my listings │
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
       └──────────────┘                 │ No  → Request   │
              │                         │      (if !sold) │
              │                         └────────┬────────┘
              │                                  │
              ▼                                  ▼
       ┌──────────────┐                  ┌──────────────┐
       │ Reviews      │                  │ Request      │
       │ List +       │                  │ → /checkout/ │
       │ "Write       │                  │   [id]       │
       │  review"     │                  └──────────────┘
       │ (rating +    │
       │  comment)    │
       └──────────────┘
```

- **Request to buy** or **Request to rent** is shown only when the book is not sold or rented out and the current user is **not** the seller.
- Reviews: list from Supabase `reviews`; submit via `addReview` (logged-in user).

---

## 4. Buying and renting by request

```
 Buy   /checkout/[id]        requested → confirmed → (shipped) → delivered → return_requested
                                 │            │                                  → approved / rejected
                                 └ declined   └ cancelled (book is listed again)
                                   or cancelled

 Rent  /rent-checkout/[id]   requested → accepted → active → (overdue) → completed
                                 │            │
                                 └ declined   └ cancelled (book is available again)
                                   or cancelled
```

- The buyer sends the request; the seller accepts or declines it in `/order/[id]` or `/rental/[id]`.
- Accepting takes the book off the market and declines other requests for it.
- The buyer or the seller marks an order delivered. Only the renter can start a rental.
- Payment is arranged directly between the two people.

---

## 5. Orders and returns

```
     Profile → "My Orders" → /orders
                    │
                    │  getOrdersForUser(user.id)
                    │  → orders where buyer_id or seller_id = user.id
                    ▼
     ┌─────────────────────────────────────────────────────────┐
     │ Purchase requests (as seller) → /order/[id]             │
     │ Return requests (as seller)                             │
     │ Orders where seller_id = user.id AND status =           │
     │ 'return_requested'                                       │
     │   → Approve → setOrderReturnStatus(id, 'return_approved')│
     │   → Reject  → setOrderReturnStatus(id, 'return_rejected')│
     └─────────────────────────────────────────────────────────┘
     ┌─────────────────────────────────────────────────────────┐
     │ My purchases                                            │
     │ Orders where buyer_id = user.id                         │
     │   "I have received this book" → status = 'delivered'    │
     │   If delivered ≤ 7 days ago → "Request return"         │
     │     → requestReturn(orderId) → status = 'return_requested'│
     └─────────────────────────────────────────────────────────┘
```

---

## 6. Static and info screens

| Route    | From              | Content                    |
|----------|-------------------|----------------------------|
| `/terms` | Signup, Profile | Terms & Conditions + Return policy |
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
     │ updateProfile     │ deleteBook  │     │  storage   │
     │ resetPassword     │ markAsSold  │     │  (images)  │
     └─────────────┘     │ getReviews  │     └─────────────┘
                        │ addReview   │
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
        │                    Book: Request to buy or rent
        │                         │         Reviews, Wishlist, Seller actions
        │                    Seller accepts or declines → chat and handover
        │                         │
        │                    Profile: My Orders → /orders
        │                         │             About, FAQ, Terms, Logout
        │                    Orders: Request return (buyer), Approve/Reject (seller)
        │
        └── Terms link on signup
```

You can open `docs/FLOW.md` in the repo or any Mermaid-supported viewer to see the diagrams rendered.
