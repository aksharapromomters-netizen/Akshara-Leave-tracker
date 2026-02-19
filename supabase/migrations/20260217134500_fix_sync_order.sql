-- CONSTRAINT-SAFE SYNC
-- We must DELETE the conflicting email row *before* we try to use that email in the main row.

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
    
    -- Case 1: Active record exists (User ID is present)
    IF EXISTS (SELECT 1 FROM public.leave_balances WHERE user_id = u.id) THEN
      
      -- CRITICAL FIX: Delete the *other* row that holds this email FIRST
      -- This frees up the email so we can assign it to the main row without error.
      DELETE FROM public.leave_balances 
      WHERE lower(email) = lower(u.email) 
      AND user_id IS DISTINCT FROM u.id; -- Deletes rows where ID is null or different

      -- NOW update the main record
      UPDATE public.leave_balances 
      SET email = u.email 
      WHERE user_id = u.id;

    ELSE
      -- Case 2: Only Invite record exists
      UPDATE public.leave_balances 
      SET user_id = u.id 
      WHERE lower(email) = lower(u.email) 
      AND user_id IS NULL;
    END IF;

    -- Repeat safe logic for User Roles
    IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = u.id) THEN
        DELETE FROM public.user_roles WHERE lower(email) = lower(u.email) AND user_id IS DISTINCT FROM u.id;
        UPDATE public.user_roles SET email = u.email WHERE user_id = u.id;
    ELSE
        UPDATE public.user_roles SET user_id = u.id WHERE lower(email) = lower(u.email) AND user_id IS NULL;
    END IF;

  END LOOP;
END;
$$;

SELECT public.sync_user_data();
