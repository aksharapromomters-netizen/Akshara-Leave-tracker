CREATE OR REPLACE FUNCTION public.get_user_role(_email TEXT)
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_roles WHERE lower(email) = lower(_email) LIMIT 1
$$;
