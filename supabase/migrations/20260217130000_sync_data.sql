-- DATA SYNC FIX: Ensure Emails and User IDs are consistent across tables
-- This fixes the "Pending" status in Employee List by ensuring joins work.

CREATE OR REPLACE FUNCTION public.sync_user_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- 1. Sync User IDs in user_roles where missing, based on email
  UPDATE public.user_roles ur
  SET user_id = au.id
  FROM auth.users au
  WHERE lower(ur.email) = lower(au.email)
  AND ur.user_id IS NULL;

  -- 2. Sync Emails in leave_balances where missing, based on user_id
  UPDATE public.leave_balances lb
  SET email = au.email
  FROM auth.users au
  WHERE lb.user_id = au.id
  AND lb.email IS NULL;

  -- 3. Sync User IDs in leave_balances where missing, based on email
  UPDATE public.leave_balances lb
  SET user_id = au.id
  FROM auth.users au
  WHERE lower(lb.email) = lower(au.email)
  AND lb.user_id IS NULL;

END;
$$;

SELECT public.sync_user_data();
