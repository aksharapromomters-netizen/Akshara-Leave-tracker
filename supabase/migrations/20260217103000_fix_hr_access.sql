-- Insert HR role for aksharapromomters@gmail.com
-- This ensures the admin has access even if they signed up previously
INSERT INTO public.user_roles (email, role)
VALUES ('aksharapromomters@gmail.com', 'hr')
ON CONFLICT (email) DO UPDATE SET role = 'hr';

-- Ensure balance exists
INSERT INTO public.leave_balances (email, year, general_leave, general_used, flexi_leave, flexi_used)
VALUES ('aksharapromomters@gmail.com', 2026, 18, 0, 2, 0)
ON CONFLICT (email) DO NOTHING; -- Wait, we have conflict on (user_id, year) which allows null user_id?
-- Actually we added a unique index on email in previous migration: leave_balances_email_idx

-- Link to existing auth user if present
UPDATE public.user_roles
SET user_id = auth.users.id
FROM auth.users
WHERE public.user_roles.email = auth.users.email
AND public.user_roles.user_id IS NULL;

UPDATE public.leave_balances
SET user_id = auth.users.id
FROM auth.users
WHERE public.leave_balances.email = auth.users.email
AND public.leave_balances.user_id IS NULL;
