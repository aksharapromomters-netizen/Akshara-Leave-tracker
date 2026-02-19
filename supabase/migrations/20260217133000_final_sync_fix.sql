-- FINAL FIX: Smart Merge Strategy
-- 1. If a record with user_id exists: Keep it, ensure it has the email, and DELETE any conflicting email-only records.
-- 2. If no record with user_id exists: Safely update the email-only record with the user_id.

CREATE OR REPLACE FUNCTION public.sync_user_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  u record;
BEGIN
  FOR u IN SELECT id, email FROM auth.users LOOP
    
    -- CHECK: Does a balance record ALREADY exist for this User ID?
    IF EXISTS (SELECT 1 FROM public.leave_balances WHERE user_id = u.id) THEN
      
      -- 1. Ensure this main record has the correct email
      UPDATE public.leave_balances 
      SET email = u.email 
      WHERE user_id = u.id;
      
      -- 2. DELETE any *other* "zombie" records that have this email but no User ID
      -- (These are the old Invite records that are now redundant because we have a real active record)
      DELETE FROM public.leave_balances 
      WHERE lower(email) = lower(u.email) 
      AND user_id IS NULL;

    ELSE
      -- No active record for this ID yet. 
      -- Check if we have an Invite record (Email only) waiting to be claimed.
      
      UPDATE public.leave_balances 
      SET user_id = u.id 
      WHERE lower(email) = lower(u.email) 
      AND user_id IS NULL;
      
    END IF;

    -- 3. Also fix User Roles (Simple update, usually safe as user_id is PK/Unique there too)
    -- But to be safe against unique constraints there too:
    IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = u.id) THEN
        UPDATE public.user_roles SET email = u.email WHERE user_id = u.id;
    ELSE
        UPDATE public.user_roles SET user_id = u.id WHERE lower(email) = lower(u.email) AND user_id IS NULL;
    END IF;

  END LOOP;
END;
$$;

SELECT public.sync_user_data();
