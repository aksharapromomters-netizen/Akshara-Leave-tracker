-- Allow null user_id in user_roles to support invites
ALTER TABLE public.user_roles ALTER COLUMN user_id DROP NOT NULL;

-- Allow null user_id in leave_balances and add email for linking
ALTER TABLE public.leave_balances ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.leave_balances ADD COLUMN IF NOT EXISTS email TEXT;

-- Update leave_balances to ensure email is unique if we want to rely on it for invites
-- We can add a unique constraint on email, similar to user_roles
CREATE UNIQUE INDEX IF NOT EXISTS leave_balances_email_idx ON public.leave_balances(email);

-- Update RLS policies to allow HR to insert rows with null user_id
-- (Existing policies might assume user_id check, let's verify)

-- 1. user_roles INSERT policy "HR can insert roles"
-- checks public.has_role(auth.uid(), 'hr') -> This is fine, HR is authenticated.

-- 2. leave_balances INSERT policy "HR can insert balances"
-- checks public.has_role(auth.uid(), 'hr') -> This is fine.

-- Function to link user_id on login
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
  WHERE email = NEW.email AND user_id IS NULL;

  -- Update leave_balances
  UPDATE public.leave_balances
  SET user_id = NEW.id
  WHERE email = NEW.email AND user_id IS NULL;

  RETURN NEW;
END;
$$;

-- Trigger on auth.users insert (User Setup)
-- Note: In Supabase, we can trigger on auth.users (requires superuser/postgres role usually, but migrations run as such)
DROP TRIGGER IF EXISTS on_auth_user_created_link_data ON auth.users;
CREATE TRIGGER on_auth_user_created_link_data
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.link_user_on_login();
