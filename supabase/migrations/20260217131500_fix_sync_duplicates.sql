-- FIXED SYNC FUNCTION: Handles duplicate rows gracefully
-- If a row with the email already exists, we link the user_id to THAT row instead of creating a conflict.

CREATE OR REPLACE FUNCTION public.sync_user_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  u record;
BEGIN
  -- Iterate over all users in auth.users to ensure consistency
  FOR u IN SELECT id, email FROM auth.users LOOP
    
    -- 1. SYNC USER_ROLES
    -- Update user_id if email matches and user_id is null
    UPDATE public.user_roles 
    SET user_id = u.id 
    WHERE lower(email) = lower(u.email) AND user_id IS NULL;

    -- 2. SYNC LEAVE_BALANCES
    -- Scenario A: Row exists with this Email. Ensure it has the User ID.
    UPDATE public.leave_balances 
    SET user_id = u.id 
    WHERE lower(email) = lower(u.email) AND user_id IS NULL;

    -- Scenario B: Row exists with this User ID but NO Email. 
    -- We want to set the email, BUT if that email already exists in another row, we have a duplicate.
    
    -- Check if we have a row with ID but no Email
    IF EXISTS (SELECT 1 FROM public.leave_balances WHERE user_id = u.id AND email IS NULL) THEN
      
      -- Check if a row with the target email ALREADY exists (which would cause conflict)
      IF EXISTS (SELECT 1 FROM public.leave_balances WHERE lower(email) = lower(u.email)) THEN
        -- CONFLICT DETECTED: 
        -- We have Row A (ID, No Email) and Row B (Email, maybe ID).
        -- We already ran step "Scenario A" above, so Row B should now have the ID.
        -- Therefore, Row A is redundant and garbage. Delete it.
        DELETE FROM public.leave_balances WHERE user_id = u.id AND email IS NULL;
      ELSE
        -- NO CONFLICT:
        -- Safe to update Row A with the email.
        UPDATE public.leave_balances 
        SET email = u.email 
        WHERE user_id = u.id AND email IS NULL;
      END IF;

    END IF;

  END LOOP;
END;
$$;

-- Run it immediately
SELECT public.sync_user_data();
