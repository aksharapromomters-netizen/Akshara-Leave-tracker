-- 1. Create a function for users to claim their invites (link user_id)
-- This allows the frontend to self-heal if the trigger failed or user existed before invite
CREATE OR REPLACE FUNCTION public.claim_invite()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_email TEXT;
BEGIN
  -- Get current user's email
  current_email := auth.jwt() ->> 'email';
  
  -- Update user_roles
  UPDATE public.user_roles
  SET user_id = auth.uid()
  WHERE lower(email) = lower(current_email) 
  AND user_id IS NULL;

  -- Update leave_balances
  UPDATE public.leave_balances
  SET user_id = auth.uid()
  WHERE lower(email) = lower(current_email)
  AND user_id IS NULL;
END;
$$;

-- 2. Update the trigger function to be case-insensitive for future signups
CREATE OR REPLACE FUNCTION public.link_user_on_login()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Update user_roles
  UPDATE public.user_roles
  SET user_id = NEW.id
  WHERE lower(email) = lower(NEW.email) 
  AND user_id IS NULL;

  -- Update leave_balances
  UPDATE public.leave_balances
  SET user_id = NEW.id
  WHERE lower(email) = lower(NEW.email) 
  AND user_id IS NULL;

  RETURN NEW;
END;
$$;
