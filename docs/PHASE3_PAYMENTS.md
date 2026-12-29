# Phase 3 – Razorpay payments

Checkout uses Razorpay when the server and (optionally) the native SDK are configured. Otherwise the app falls back to "Place order (test mode)" so you can test without payment.

---

## How to integrate Razorpay (checklist)

1. **Razorpay account**
   - Sign up at [razorpay.com](https://razorpay.com) and complete KYC if you need live payments.
   - In [Dashboard → API Keys](https://dashboard.razorpay.com/app/keys), create **test** keys for development (Key ID and Key Secret).

2. **Deploy Edge Functions**
   - From project root: `supabase functions deploy` (or deploy `create-razorpay-order` and `verify-razorpay-payment` separately).
   - Supabase sets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` automatically for deployed functions.

3. **Set secrets in Supabase**
   - In Supabase Dashboard: **Project → Edge Functions → Secrets** (or CLI: `supabase secrets set RAZORPAY_KEY_ID=rzp_test_xxx` and `supabase secrets set RAZORPAY_KEY_SECRET=your_secret`).
   - Use your Razorpay **test** Key ID and Key Secret. For production, use **live** keys and set them in the same place.

4. **Run the app**
   - **Expo Go:** Razorpay native SDK does not run in Expo Go. Tapping "Pay" will either use the Edge Function and then fall back to "Place order anyway" (test order), or if the function fails (e.g. no secrets), it will place a test order. So you can test the full flow except the real payment UI.
   - **Dev build (real Razorpay UI):** Run `npx expo run:android` or `npx expo run:ios` (or EAS Build). Then "Pay" opens the real Razorpay checkout; after payment, the verify function creates the order and marks the book sold.

5. **Verify**
   - In Razorpay Dashboard → Payments you should see test payments when using a dev build and test keys.
   - In your app, My Orders should show the new order with status "Order confirmed" after a successful payment.

---

## 1. Supabase Edge Functions

Two functions handle payment server-side (so your Razorpay secret key never goes into the app).

### Deploy

From the project root:

```bash
supabase functions deploy create-razorpay-order
supabase functions deploy verify-razorpay-payment
```

Or deploy both:

```bash
supabase functions deploy
```

### Secrets (required for real payments)

In Supabase Dashboard: **Project → Edge Functions → Secrets**, or via CLI:

```bash
supabase secrets set RAZORPAY_KEY_ID=rzp_test_xxxxx
supabase secrets set RAZORPAY_KEY_SECRET=your_secret
```

Use **test** keys from [Razorpay Dashboard → API Keys](https://dashboard.razorpay.com/app/keys) for development. For production, use **live** keys.

The verify function also needs the built-in Supabase env (set automatically when deployed): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.

---

## 2. App flow

1. User taps **"Pay ₹ X"** on checkout.
2. App calls Edge Function **create-razorpay-order** with amount (paise), book id, etc.
3. If the function fails (e.g. keys not set), the app offers **"Place order (test mode)"** – order is created and book marked sold without payment.
4. If the function succeeds, the app opens **Razorpay Checkout** (native SDK).
5. If the SDK is not available (e.g. Expo Go), the app offers **"Place order (test mode)"** again.
6. If the user pays in Razorpay, the app receives `razorpay_payment_id` and `razorpay_order_id`, then calls **verify-razorpay-payment**. That function verifies the payment with Razorpay, then creates the order and marks the book sold.
7. App refreshes the book list and navigates to Home.

---

## 3. Development build (for real Razorpay UI)

The Razorpay React Native SDK uses native modules. It does **not** run in **Expo Go**. To see the real payment screen:

1. Install dev client: `npx expo install expo-dev-client`
2. Create a development build: `npx expo run:android` or `npx expo run:ios` (or use EAS Build).

In **Expo Go**, the app will always fall back to "Place order (test mode)" when it tries to open Razorpay.

---

## 4. Summary

| Item | Purpose |
|------|--------|
| `supabase/functions/create-razorpay-order` | Creates Razorpay order with your secret key; returns `orderId` and `keyId` to the app |
| `supabase/functions/verify-razorpay-payment` | Verifies payment with Razorpay, then inserts into `orders` and sets `books.sold_at` |
| `src/lib/payment.ts` | App helpers: `createRazorpayOrder`, `verifyRazorpayPaymentAndComplete`, `priceToPaise` |
| Checkout screen | Calls create → opens Razorpay (or fallback) → on success calls verify → redirects |
| Test mode | When Edge Function or Razorpay SDK is unavailable, user can still place an order without payment |
