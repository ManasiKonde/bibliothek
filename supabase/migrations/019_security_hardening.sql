-- Stage 3: tighten who can do what. Safe to re-run. Does not delete or rewrite any rows.
--
-- Three layers are used:
--   * grants   decide which columns a user can ever write
--   * policies decide which rows
--   * triggers decide which status changes are allowed
-- Edge Functions using the service role, and the SQL editor, are not limited by these rules.

BEGIN;

-- ------------------------------------------------------------
-- 0. Columns from 016 and 018 that were never applied to the live database.
--    Without the books columns, listing a book for rent with an extension fails.
-- ------------------------------------------------------------
ALTER TABLE public.books
  ADD COLUMN IF NOT EXISTS extension_days int,
  ADD COLUMN IF NOT EXISTS extension_fee numeric(10,2),
  ADD COLUMN IF NOT EXISTS major_damage_penalty numeric(10,2);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_address text,
  ADD COLUMN IF NOT EXISTS delivery_city text,
  ADD COLUMN IF NOT EXISTS delivery_pincode text,
  ADD COLUMN IF NOT EXISTS delivery_lat double precision,
  ADD COLUMN IF NOT EXISTS delivery_lng double precision;

ALTER TABLE public.rentals
  ADD COLUMN IF NOT EXISTS delivery_address text,
  ADD COLUMN IF NOT EXISTS delivery_city text,
  ADD COLUMN IF NOT EXISTS delivery_pincode text,
  ADD COLUMN IF NOT EXISTS delivery_lat double precision,
  ADD COLUMN IF NOT EXISTS delivery_lng double precision;

-- ------------------------------------------------------------
-- 1. Start from no access, then grant only what the app uses.
-- ------------------------------------------------------------
REVOKE ALL ON
  public.books, public.reviews, public.messages, public.orders, public.rentals,
  public.rental_transactions, public.rental_violations, public.push_tokens
FROM anon, authenticated;

GRANT SELECT ON public.books, public.reviews TO anon, authenticated;
GRANT SELECT ON
  public.messages, public.orders, public.rentals, public.rental_transactions,
  public.rental_violations, public.push_tokens
TO authenticated;

-- Helper functions live outside the public schema so the API does not expose them.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

-- ------------------------------------------------------------
-- 2. Books: sellers can add, mark as sold, and delete their own listings.
-- ------------------------------------------------------------
GRANT INSERT (
  title, price, condition, flags, notes, images, seller_id, seller_name, seller_location,
  listing_type, rental_days, usage_rules, damage_penalty, major_damage_penalty,
  late_penalty_per_day, security_deposit, extension_days, extension_fee
) ON public.books TO authenticated;
GRANT UPDATE (sold_at) ON public.books TO authenticated;
GRANT DELETE ON public.books TO authenticated;

-- Older duplicates of books_select_all and books_insert_own.
DROP POLICY IF EXISTS "Anyone can read books" ON public.books;
DROP POLICY IF EXISTS "Users can insert their own books" ON public.books;

ALTER TABLE public.books DROP CONSTRAINT IF EXISTS books_valid_listing;
ALTER TABLE public.books ADD CONSTRAINT books_valid_listing CHECK (
  price > 0 AND price <= 1000000
  AND length(btrim(title)) BETWEEN 1 AND 200
  AND length(coalesce(notes, '')) <= 2000
  AND length(coalesce(usage_rules, '')) <= 2000
  AND coalesce(cardinality(images), 0) <= 5
  AND listing_type IN ('sell', 'rent')
);

ALTER TABLE public.books DROP CONSTRAINT IF EXISTS books_valid_rental_terms;
ALTER TABLE public.books ADD CONSTRAINT books_valid_rental_terms CHECK (
  listing_type <> 'rent' OR (
    coalesce(rental_days, 0) BETWEEN 1 AND 365
    AND btrim(coalesce(usage_rules, '')) <> ''
    AND coalesce(damage_penalty, -1) >= 0
    AND coalesce(late_penalty_per_day, -1) >= 0
    AND coalesce(security_deposit, -1) >= 0
    AND coalesce(major_damage_penalty, 0) >= 0
    AND coalesce(extension_days, 0) >= 0
    AND coalesce(extension_fee, 0) >= 0
  )
);

-- ------------------------------------------------------------
-- 3. Reviews: one per person per book, and not on your own listing.
-- ------------------------------------------------------------
GRANT INSERT (book_id, user_id, user_name, rating, comment) ON public.reviews TO authenticated;
GRANT DELETE ON public.reviews TO authenticated;

DROP POLICY IF EXISTS "reviews_insert" ON public.reviews;
CREATE POLICY "reviews_insert" ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND NOT EXISTS (
      SELECT 1 FROM public.books b
      WHERE b.id = reviews.book_id AND b.seller_id = auth.uid()
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS reviews_one_per_user_idx ON public.reviews (book_id, user_id);

ALTER TABLE public.reviews DROP CONSTRAINT IF EXISTS reviews_text_length;
ALTER TABLE public.reviews ADD CONSTRAINT reviews_text_length
  CHECK (length(comment) <= 2000 AND length(user_name) <= 100);

-- ------------------------------------------------------------
-- 4. Messages: buyers can write to a book's seller, and either side can reply.
--    Nobody can edit a sent message; the receiver can only mark it as read.
-- ------------------------------------------------------------
GRANT INSERT (book_id, book_title, from_user_id, to_user_id, text) ON public.messages TO authenticated;
GRANT UPDATE (read_at) ON public.messages TO authenticated;

CREATE OR REPLACE FUNCTION private.can_message(p_book_id text, p_to uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND p_to <> auth.uid()
    AND (
      EXISTS (SELECT 1 FROM public.books b
              WHERE b.id::text = p_book_id AND b.seller_id = p_to)
      OR EXISTS (SELECT 1 FROM public.messages m
                 WHERE m.book_id = p_book_id
                   AND ((m.from_user_id = p_to AND m.to_user_id = auth.uid())
                     OR (m.from_user_id = auth.uid() AND m.to_user_id = p_to)))
    );
$$;
REVOKE ALL ON FUNCTION private.can_message(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.can_message(text, uuid) TO authenticated;

DROP POLICY IF EXISTS "messages_insert_own" ON public.messages;
CREATE POLICY "messages_insert_own" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = from_user_id AND private.can_message(book_id, to_user_id));

DROP POLICY IF EXISTS "messages_update_own" ON public.messages;
CREATE POLICY "messages_update_own" ON public.messages
  FOR UPDATE TO authenticated
  USING (auth.uid() = to_user_id)
  WITH CHECK (auth.uid() = to_user_id);

ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_text_length;
ALTER TABLE public.messages ADD CONSTRAINT messages_text_length
  CHECK (length(btrim(text)) BETWEEN 1 AND 2000 AND length(coalesce(book_title, '')) <= 200);

CREATE INDEX IF NOT EXISTS messages_book_id_idx ON public.messages (book_id);

-- ------------------------------------------------------------
-- 5. Orders: the app cannot create them until the new request flow exists.
--    Buyers can request a return; sellers can ship, deliver, and answer returns.
-- ------------------------------------------------------------
GRANT UPDATE (status, return_reason) ON public.orders TO authenticated;

DROP POLICY IF EXISTS "orders_insert" ON public.orders;
DROP POLICY IF EXISTS "orders_update_status" ON public.orders;
CREATE POLICY "orders_update_status" ON public.orders
  FOR UPDATE TO authenticated
  USING (auth.uid() IN (buyer_id, seller_id))
  WITH CHECK (auth.uid() IN (buyer_id, seller_id));

CREATE OR REPLACE FUNCTION private.check_order_update()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  is_return_request boolean :=
    auth.uid() = OLD.buyer_id
    AND OLD.status IN ('completed', 'confirmed', 'shipped', 'delivered')
    AND NEW.status = 'return_requested';
  is_seller_step boolean :=
    auth.uid() = OLD.seller_id
    AND (OLD.status, NEW.status) IN (
      ('confirmed', 'shipped'),
      ('shipped', 'delivered'),
      ('return_requested', 'return_approved'),
      ('return_requested', 'return_rejected')
    );
BEGIN
  -- No user means the service role or the SQL editor.
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;

  IF NOT (is_return_request OR is_seller_step) THEN
    RAISE EXCEPTION 'This order change is not allowed' USING ERRCODE = '42501';
  END IF;
  IF NEW.return_reason IS DISTINCT FROM OLD.return_reason AND NOT is_return_request THEN
    RAISE EXCEPTION 'Only the buyer can give a return reason' USING ERRCODE = '42501';
  END IF;
  IF length(NEW.return_reason) > 1000 THEN
    RAISE EXCEPTION 'The return reason is too long' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_order_update ON public.orders;
CREATE TRIGGER check_order_update BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION private.check_order_update();

-- ------------------------------------------------------------
-- 6. Rentals: the app cannot create them yet. Only the seller can mark a return,
--    and fees cannot exceed the agreed terms.
-- ------------------------------------------------------------
GRANT UPDATE (
  status, return_date, return_images, late_fee_charged, damage_fee_charged, updated_at
) ON public.rentals TO authenticated;

DROP POLICY IF EXISTS "rentals_insert" ON public.rentals;

CREATE OR REPLACE FUNCTION private.check_rental_update()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  due timestamptz := coalesce(OLD.extended_due_date, OLD.due_date);
  -- Five minutes of tolerance for a phone clock that runs ahead.
  days_late int := greatest(0, ceil(extract(epoch FROM (now() + interval '5 minutes' - due)) / 86400))::int;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  NEW.updated_at := now();

  -- Either side's app may flag a rental as overdue once it really is.
  IF OLD.status = 'active' AND NEW.status = 'overdue' AND due < now()
     AND (NEW.return_date, NEW.return_images, NEW.late_fee_charged, NEW.damage_fee_charged)
         IS NOT DISTINCT FROM
         (OLD.return_date, OLD.return_images, OLD.late_fee_charged, OLD.damage_fee_charged)
  THEN
    RETURN NEW;
  END IF;

  IF auth.uid() = OLD.seller_id
     AND OLD.status IN ('active', 'overdue') AND NEW.status = 'completed'
  THEN
    NEW.return_date := now();
    NEW.late_fee_charged := coalesce(NEW.late_fee_charged, 0);
    NEW.damage_fee_charged := coalesce(NEW.damage_fee_charged, 0);
    IF NEW.late_fee_charged NOT BETWEEN 0 AND days_late * OLD.late_penalty_per_day
       OR NEW.damage_fee_charged NOT BETWEEN 0 AND OLD.damage_penalty
    THEN
      RAISE EXCEPTION 'Fees are higher than the agreed rental terms' USING ERRCODE = '23514';
    END IF;
    IF coalesce(cardinality(NEW.return_images), 0) > 5 THEN
      RAISE EXCEPTION 'At most 5 return photos are allowed' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'This rental change is not allowed' USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS check_rental_update ON public.rentals;
CREATE TRIGGER check_rental_update BEFORE UPDATE ON public.rentals
  FOR EACH ROW EXECUTE FUNCTION private.check_rental_update();

-- Late returns are counted here, once per rental, instead of by the seller's app.
-- Three late returns restrict the renter for 7 days; five block them.
DROP POLICY IF EXISTS "rental_violations_insert_own" ON public.rental_violations;
DROP POLICY IF EXISTS "rental_violations_update_by_seller" ON public.rental_violations;

CREATE OR REPLACE FUNCTION private.record_late_return()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.rental_violations AS v (user_id, warning_count)
  VALUES (NEW.buyer_id, 1)
  ON CONFLICT (user_id) DO UPDATE SET
    warning_count = v.warning_count + 1,
    blocked = v.blocked OR v.warning_count + 1 >= 5,
    restricted_until = CASE WHEN v.warning_count + 1 >= 3
      THEN now() + interval '7 days' ELSE v.restricted_until END,
    updated_at = now();
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION private.record_late_return() FROM PUBLIC;

DROP TRIGGER IF EXISTS record_late_return ON public.rentals;
CREATE TRIGGER record_late_return AFTER UPDATE ON public.rentals
  FOR EACH ROW
  WHEN (OLD.status <> 'completed' AND NEW.status = 'completed'
        AND NEW.return_date > coalesce(NEW.extended_due_date, NEW.due_date))
  EXECUTE FUNCTION private.record_late_return();

-- The seller can log a fee once, and only the amount saved on the rental.
GRANT INSERT (rental_id, type, amount_paise, notes) ON public.rental_transactions TO authenticated;

DROP POLICY IF EXISTS "rental_transactions_insert_own" ON public.rental_transactions;
CREATE POLICY "rental_transactions_insert_own" ON public.rental_transactions
  FOR INSERT TO authenticated
  WITH CHECK (
    length(coalesce(notes, '')) <= 500
    AND EXISTS (
      SELECT 1 FROM public.rentals r
      WHERE r.id = rental_transactions.rental_id
        AND r.seller_id = auth.uid()
        AND r.status = 'completed'
        AND ((rental_transactions.type = 'late_fee' AND r.late_fee_charged > 0
              AND rental_transactions.amount_paise = -round(r.late_fee_charged * 100))
          OR (rental_transactions.type = 'damage_fee' AND r.damage_fee_charged > 0
              AND rental_transactions.amount_paise = -round(r.damage_fee_charged * 100)))
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS rental_transactions_one_fee_idx
  ON public.rental_transactions (rental_id, type) WHERE type IN ('late_fee', 'damage_fee');

-- ------------------------------------------------------------
-- 7. Push tokens: existing own-row policies stay; columns are limited.
-- ------------------------------------------------------------
GRANT INSERT (user_id, token), UPDATE (user_id, token), DELETE ON public.push_tokens TO authenticated;

-- ------------------------------------------------------------
-- 8. Photos: upload only into your own folder, images only, 10 MB at most.
--    The bucket is public, so photo links keep working without a read policy.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS " Public read access 1a26eos_0" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated uploads 1a26eos_0" ON storage.objects;
DROP POLICY IF EXISTS "book_images_select_public" ON storage.objects;
DROP POLICY IF EXISTS "book_images_select_own_folder" ON storage.objects;
CREATE POLICY "book_images_select_own_folder" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'book-images' AND (storage.foldername(name))[1] = auth.uid()::text);

UPDATE storage.buckets
SET file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
WHERE id = 'book-images';

-- ------------------------------------------------------------
-- 9. This helper runs from an event trigger; nobody needs to call it through the API.
-- ------------------------------------------------------------
DO $$
BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
  END IF;
END;
$$;

COMMIT;
