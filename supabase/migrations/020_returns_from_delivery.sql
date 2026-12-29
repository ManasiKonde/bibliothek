-- Returns: allowed for 7 days from delivery instead of from the order date.
-- Safe to re-run. Does not delete or rewrite any rows.
--
-- The database sets delivered_at itself. Users have no write access to the column.

BEGIN;

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivered_at timestamptz;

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
  is_buyer_receipt boolean :=
    auth.uid() = OLD.buyer_id
    AND OLD.status IN ('completed', 'confirmed', 'shipped')
    AND NEW.status = 'delivered';
  is_seller_step boolean :=
    auth.uid() = OLD.seller_id
    AND (OLD.status, NEW.status) IN (
      ('confirmed', 'shipped'),
      ('shipped', 'delivered'),
      ('return_requested', 'return_approved'),
      ('return_requested', 'return_rejected')
    );
BEGIN
  IF NEW.status = 'delivered' AND OLD.status <> 'delivered' THEN
    NEW.delivered_at := now();
  END IF;

  -- No user means the service role or the SQL editor.
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;

  IF NOT (is_return_request OR is_buyer_receipt OR is_seller_step) THEN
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

COMMIT;
