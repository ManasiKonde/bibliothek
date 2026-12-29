-- Buying and renting by request: the buyer asks, the seller accepts or declines,
-- and the two arrange payment directly. No money is handled here.
-- Safe to re-run. Does not delete or rewrite any rows.
--
-- The app sends only the book, a name and optional delivery details. The database
-- fills in the buyer, seller, price, terms and status, so the app cannot fake them.

BEGIN;

-- ------------------------------------------------------------
-- 1. Columns and allowed statuses
-- ------------------------------------------------------------
ALTER TABLE public.books ADD COLUMN IF NOT EXISTS rented_out boolean NOT NULL DEFAULT false;
-- Empty for orders made before requests existed.
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS price numeric(10,2);
-- The due date is only known once the renter has the book.
ALTER TABLE public.rentals ALTER COLUMN due_date DROP NOT NULL;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_check CHECK (status IN (
  'requested', 'declined', 'cancelled',
  'completed', 'confirmed', 'shipped', 'delivered',
  'return_requested', 'return_approved', 'return_rejected'
));

ALTER TABLE public.rentals DROP CONSTRAINT IF EXISTS rentals_status_check;
ALTER TABLE public.rentals ADD CONSTRAINT rentals_status_check CHECK (
  status IN ('requested', 'accepted', 'declined', 'cancelled', 'active', 'overdue', 'completed', 'blocked')
  AND (due_date IS NOT NULL OR status IN ('requested', 'accepted', 'declined', 'cancelled'))
);

-- One open request per person per book.
CREATE UNIQUE INDEX IF NOT EXISTS orders_one_open_request_idx
  ON public.orders (book_id, buyer_id) WHERE status = 'requested';
CREATE UNIQUE INDEX IF NOT EXISTS rentals_one_open_request_idx
  ON public.rentals (book_id, buyer_id) WHERE status = 'requested';

-- ------------------------------------------------------------
-- 2. Sending a request
-- ------------------------------------------------------------
GRANT INSERT (book_id, buyer_name, delivery_address, delivery_city, delivery_pincode, delivery_phone)
  ON public.orders, public.rentals TO authenticated;

DROP POLICY IF EXISTS "orders_insert" ON public.orders;
CREATE POLICY "orders_insert" ON public.orders
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = buyer_id AND status = 'requested');
DROP POLICY IF EXISTS "rentals_insert" ON public.rentals;
CREATE POLICY "rentals_insert" ON public.rentals
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = buyer_id AND status = 'requested');

-- Used by both tables. Messages raised with P0001 are shown to the user as they are.
CREATE OR REPLACE FUNCTION private.fill_request()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  b public.books%ROWTYPE;
  is_rental boolean := TG_TABLE_NAME = 'rentals';
BEGIN
  -- No user means the service role or the SQL editor.
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;

  SELECT * INTO b FROM public.books WHERE id::text = NEW.book_id;
  IF NOT FOUND OR b.seller_id IS NULL THEN
    RAISE EXCEPTION 'This book is no longer listed.';
  ELSIF b.seller_id = auth.uid() THEN
    RAISE EXCEPTION 'This is your own listing.';
  ELSIF b.sold_at IS NOT NULL THEN
    RAISE EXCEPTION 'This book has already been sold.';
  ELSIF b.rented_out THEN
    RAISE EXCEPTION 'This book is rented out at the moment.';
  ELSIF (coalesce(b.listing_type, 'sell') = 'rent') <> is_rental THEN
    RAISE EXCEPTION 'This book is not offered that way.';
  END IF;

  IF length(btrim(coalesce(NEW.buyer_name, ''))) NOT BETWEEN 1 AND 100
     OR length(NEW.delivery_address) > 300 OR length(NEW.delivery_city) > 100
     OR NEW.delivery_pincode !~ '^[0-9]{6}$' OR NEW.delivery_phone !~ '^[0-9]{10}$'
  THEN
    RAISE EXCEPTION 'Check your name and delivery details.';
  END IF;

  NEW.buyer_id := auth.uid();
  NEW.seller_id := b.seller_id;
  NEW.book_title := b.title;
  NEW.status := 'requested';

  IF is_rental THEN
    IF EXISTS (SELECT 1 FROM public.rental_violations v WHERE v.user_id = auth.uid()
               AND (v.blocked OR v.restricted_until > now())) THEN
      RAISE EXCEPTION 'You cannot rent books right now because of late returns.';
    END IF;
    NEW.rental_days := b.rental_days;
    NEW.usage_rules := b.usage_rules;
    NEW.damage_penalty := b.damage_penalty;
    NEW.late_penalty_per_day := b.late_penalty_per_day;
    NEW.rental_fee := b.price;
    NEW.security_deposit := b.security_deposit;
  ELSE
    NEW.price := b.price;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS fill_request ON public.orders;
CREATE TRIGGER fill_request BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION private.fill_request();
DROP TRIGGER IF EXISTS fill_request ON public.rentals;
CREATE TRIGGER fill_request BEFORE INSERT ON public.rentals
  FOR EACH ROW EXECUTE FUNCTION private.fill_request();

-- ------------------------------------------------------------
-- 3. Which changes are allowed afterwards
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.check_order_update()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  is_return_request boolean :=
    auth.uid() = OLD.buyer_id
    AND OLD.status = 'delivered'
    AND NEW.status = 'return_requested';
  -- The buyer can confirm arrival, so returns do not depend on the seller.
  is_buyer_step boolean :=
    auth.uid() = OLD.buyer_id
    AND (OLD.status, NEW.status) IN (
      ('requested', 'cancelled'),
      ('confirmed', 'cancelled'),
      ('completed', 'delivered'),
      ('confirmed', 'delivered'),
      ('shipped', 'delivered')
    );
  is_seller_step boolean :=
    auth.uid() = OLD.seller_id
    AND (OLD.status, NEW.status) IN (
      ('requested', 'confirmed'),
      ('requested', 'declined'),
      ('confirmed', 'cancelled'),
      ('confirmed', 'shipped'),
      ('shipped', 'delivered'),
      ('return_requested', 'return_approved'),
      ('return_requested', 'return_rejected')
    );
BEGIN
  IF NEW.status = 'delivered' AND OLD.status <> 'delivered' THEN
    NEW.delivered_at := now();
  END IF;
  -- The seller no longer needs the buyer's address.
  IF NEW.status IN ('declined', 'cancelled') THEN
    NEW.delivery_address := NULL;
    NEW.delivery_city := NULL;
    NEW.delivery_pincode := NULL;
    NEW.delivery_phone := NULL;
    NEW.delivery_lat := NULL;
    NEW.delivery_lng := NULL;
  END IF;

  -- No user means the service role or the SQL editor.
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;

  IF NOT (is_return_request OR is_buyer_step OR is_seller_step) THEN
    RAISE EXCEPTION 'This order change is not allowed' USING ERRCODE = '42501';
  END IF;
  -- Orders delivered before this column existed fall back to the order date.
  IF is_return_request
     AND now() > coalesce(OLD.delivered_at, OLD.created_at) + interval '7 days' THEN
    RAISE EXCEPTION 'The 7-day return period has ended' USING ERRCODE = '42501';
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

CREATE OR REPLACE FUNCTION private.check_rental_update()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  due timestamptz := coalesce(OLD.extended_due_date, OLD.due_date);
  -- Five minutes of tolerance for a phone clock that runs ahead.
  days_late int := greatest(0, ceil(extract(epoch FROM (now() + interval '5 minutes' - due)) / 86400))::int;
  return_unchanged boolean :=
    (NEW.return_date, NEW.return_images, NEW.late_fee_charged, NEW.damage_fee_charged)
    IS NOT DISTINCT FROM
    (OLD.return_date, OLD.return_images, OLD.late_fee_charged, OLD.damage_fee_charged);
BEGIN
  IF NEW.status IN ('declined', 'cancelled') THEN
    NEW.delivery_address := NULL;
    NEW.delivery_city := NULL;
    NEW.delivery_pincode := NULL;
    NEW.delivery_phone := NULL;
    NEW.delivery_lat := NULL;
    NEW.delivery_lng := NULL;
  END IF;
  -- The rental period starts when the renter has the book.
  IF OLD.status = 'accepted' AND NEW.status = 'active' THEN
    NEW.start_date := now();
    NEW.due_date := now() + make_interval(days => OLD.rental_days);
  END IF;

  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  NEW.updated_at := now();

  -- Only the renter can confirm having the book, so a late fee cannot build up
  -- for a book that was never handed over.
  IF return_unchanged AND (
    (auth.uid() = OLD.buyer_id AND (OLD.status, NEW.status) IN (
      ('requested', 'cancelled'), ('accepted', 'cancelled'), ('accepted', 'active')))
    OR (auth.uid() = OLD.seller_id AND (OLD.status, NEW.status) IN (
      ('requested', 'accepted'), ('requested', 'declined'), ('accepted', 'cancelled')))
  ) THEN
    RETURN NEW;
  END IF;

  -- Either side's app may flag a rental as overdue once it really is.
  IF OLD.status = 'active' AND NEW.status = 'overdue' AND due < now() AND return_unchanged THEN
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

-- ------------------------------------------------------------
-- 4. Keep the listing in step. Accepting takes the book off the market, and the row
--    lock on the book means two requests can never both be accepted.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.sync_listing_with_order()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF OLD.status = 'requested' AND NEW.status = 'confirmed' THEN
    UPDATE public.books SET sold_at = now()
      WHERE id::text = NEW.book_id AND seller_id = NEW.seller_id AND sold_at IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'This book is already sold or no longer listed.';
    END IF;
    UPDATE public.orders SET status = 'declined'
      WHERE book_id = NEW.book_id AND status = 'requested' AND id <> NEW.id;
  ELSIF OLD.status = 'confirmed' AND NEW.status = 'cancelled' AND OLD.price IS NOT NULL THEN
    -- Older orders have no price and never marked the listing as sold.
    UPDATE public.books SET sold_at = NULL
      WHERE id::text = NEW.book_id AND seller_id = NEW.seller_id;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION private.sync_listing_with_order() FROM PUBLIC;

DROP TRIGGER IF EXISTS sync_listing_with_order ON public.orders;
CREATE TRIGGER sync_listing_with_order AFTER UPDATE ON public.orders
  FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION private.sync_listing_with_order();

CREATE OR REPLACE FUNCTION private.sync_listing_with_rental()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF OLD.status = 'requested' AND NEW.status = 'accepted' THEN
    UPDATE public.books SET rented_out = true
      WHERE id::text = NEW.book_id AND seller_id = NEW.seller_id
        AND sold_at IS NULL AND NOT rented_out;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'This book is already rented out or no longer listed.';
    END IF;
    UPDATE public.rentals SET status = 'declined'
      WHERE book_id = NEW.book_id AND status = 'requested' AND id <> NEW.id;
  ELSIF NEW.status = 'completed' OR (OLD.status = 'accepted' AND NEW.status = 'cancelled') THEN
    UPDATE public.books SET rented_out = false
      WHERE id::text = NEW.book_id AND seller_id = NEW.seller_id;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION private.sync_listing_with_rental() FROM PUBLIC;

DROP TRIGGER IF EXISTS sync_listing_with_rental ON public.rentals;
CREATE TRIGGER sync_listing_with_rental AFTER UPDATE ON public.rentals
  FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION private.sync_listing_with_rental();

-- ------------------------------------------------------------
-- 5. A request also lets the seller write to that buyer first.
-- ------------------------------------------------------------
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
      OR EXISTS (SELECT 1 FROM public.orders o
                 WHERE o.book_id = p_book_id AND o.status NOT IN ('declined', 'cancelled')
                   AND ((o.buyer_id = p_to AND o.seller_id = auth.uid())
                     OR (o.seller_id = p_to AND o.buyer_id = auth.uid())))
      OR EXISTS (SELECT 1 FROM public.rentals r
                 WHERE r.book_id = p_book_id AND r.status NOT IN ('declined', 'cancelled')
                   AND ((r.buyer_id = p_to AND r.seller_id = auth.uid())
                     OR (r.seller_id = p_to AND r.buyer_id = auth.uid())))
    );
$$;
REVOKE ALL ON FUNCTION private.can_message(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.can_message(text, uuid) TO authenticated;

COMMIT;
