-- Force sync user_id from auth.users to user_roles
-- This fixes cases where the user_id in user_roles doesn't match the actual logged-in user
-- (e.g. if the user was deleted and recreated in Auth)

UPDATE public.user_roles
SET user_id = au.id
FROM auth.users au
WHERE lower(public.user_roles.email) = lower(au.email)
AND public.user_roles.user_id IS DISTINCT FROM au.id;

-- Also sync leave_balances just in case
UPDATE public.leave_balances
SET user_id = au.id
FROM auth.users au
WHERE lower(public.leave_balances.email) = lower(au.email)
AND public.leave_balances.user_id IS DISTINCT FROM au.id;
