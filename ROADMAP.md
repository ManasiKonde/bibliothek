# Bibliothek – Status and next steps

> "Where the stories travel."

## Built

| Feature | Notes |
|---|---|
| Accounts | Sign up, log in, reset password by email code, profile and optional delivery address |
| Browse | Search by title, filter by condition, sort by price, pull to refresh |
| Listings | Sell or rent, up to 5 photos, condition notes, mark as sold, delete |
| Book page | Photo gallery with zoom, seller, condition notes, reviews |
| Wishlist | Saved on the phone, separate for each account |
| Buying | Request, accept or decline, cancel, confirm receipt |
| Renting | Request, accept or decline, handover, due date, late and damage fees, return photos |
| Returns | Within 7 days of delivery; the seller approves or rejects |
| Chat | One conversation per person per book, unread counts |

Buyers and sellers pay each other directly. The app does not handle money.

## Possible next steps

1. **Push notifications on Android** – the code is there; it needs a Firebase project.
2. **Rental reminders** – the Edge Function exists; it needs a daily schedule.
3. **Custom email sender** – Supabase's built-in email is meant for testing.
4. **Payments** – only if the app becomes a real business.
