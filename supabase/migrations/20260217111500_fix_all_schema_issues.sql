-- 1. Ensure email column exists in leave_balances
ALTER TABLE public.leave_balances ADD COLUMN IF NOT EXISTS email TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS leave_balances_email_idx ON public.leave_balances(email);

-- 2. Allow NULL user_id in leave_balances (if not already)
ALTER TABLE public.leave_balances ALTER COLUMN user_id DROP NOT NULL;

-- 3. Force Sync user_id from auth.users to user_roles
UPDATE public.user_roles
SET user_id = au.id
FROM auth.users au
WHERE lower(public.user_roles.email) = lower(au.email)
AND public.user_roles.user_id IS DISTINCT FROM au.id;

-- 4. Force Sync user_id in leave_balances
UPDATE public.leave_balances
SET user_id = au.id
FROM auth.users au
WHERE lower(public.leave_balances.email) = lower(au.email)
AND public.leave_balances.user_id IS DISTINCT FROM au.id;
