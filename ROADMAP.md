# Bibliothek – What’s Built & Next Steps

> "Where the stories travel!"

---

## What You Already Have

### Tech stack in use
- **React Native + Expo** (expo-router, tabs)
- **Supabase**: Auth (email/password), Database (`books` table), Storage (`book-images` bucket for uploads)
- **Color scheme**: Cream `#F5F1E8`, deep teal `#0F3D3E`, forest green `#2E5E4E`

### Implemented features

| Feature | Status | Notes |
|--------|--------|--------|
| **Login / Signup** | Done | AuthContext, login + signup screens, session persistence |
| **Home** | Done | List from Supabase, search by title, filter (All / Good / Like New), sort by price (low/high), empty state |
| **Add book** | Done | Title, price, condition, 1–5 images; uploads to Supabase Storage then inserts book with image URLs |
| **Book detail** | Done | Cover, title, price, condition, “Buy Now” → checkout |
| **Checkout** | Done | Order summary; Razorpay flow when configured; fallback “Place order (test mode)”;
| **Profile** | Done | Email, listing count, edit name/location, “My Listings”, About, FAQ, Logout, Clear All Books (dev) |
| **FAQs** | Done | Accordion list |
| **About** | Done | What is Bibliothek, why it exists, what you care about |
| **Wishlist screen** | Done | BookContext exposes wishlist, toggleWishlist, isWishlisted; persisted in AsyncStorage |
| **Terms & Conditions** | Done | Full page; linked from signup, profile, checkout; back button in header |
| **Book detail polish** | Done | Gallery (horizontal + zoom), seller name/location, condition flags, wishlist heart, reviews list + write review (with “already reviewed” and date) |
| **Damage flags on Add Book** | Done | Chips for all BookFlag options; saved with listing |
| **Reviews** | Done | Supabase `reviews` table; list on book detail; write review (rating + comment); one review per user; review date shown |

### Not built yet
- **Return flow**: “Request return” on order, status (pending/approved/rejected), seller action
- **Payment gateway**: Razorpay Edge Functions exist; finish integration (create/verify order, mark book sold, order in DB)
- **Buyer–seller chat**: no messaging
- **Rent a book**: future scope only

---

## Suggested Next Steps (In Order)

### Next priorities (return flow + payment gateway)
1. **Return flow**  
   - “Request return” on My Orders; store return status on order (e.g. `return_requested`, `return_approved`, `return_rejected`).  
   - Seller can approve/reject in app. (Terms already describe the policy.)

2. **Payment gateway (Razorpay)**  
   - Edge Functions exist (`create-razorpay-order`, `verify-razorpay-payment`). See `docs/PHASE3_PAYMENTS.md`.  
   - Ensure checkout: create order in DB on Pay, open Razorpay, on success verify and mark book sold.  
   - Test with Razorpay test keys; document live keys for production.

### Later
3. **Buyer–seller messaging**: e.g. Supabase Realtime or `messages` table and a basic chat screen.
4. **Rent a book**: new flow with duration, price, return date (future scope).

---

## One-Line Summary

You have: auth, home (others’ books + My Listings), add book (with damage flags), book detail (gallery, seller, flags, wishlist, reviews), checkout (Razorpay + test fallback), profile, Terms, FAQ, About, wishlist. **Next: return flow + payment gateway (Razorpay) integration.**

If you tell me which step you want to do first (e.g. “fix wishlist” or “add reviews”), I can walk you through it screen-by-screen and code-by-code.
