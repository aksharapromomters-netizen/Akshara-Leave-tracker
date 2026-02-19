-- FIX RPC SHADOWING
-- Output parameters were shadowing table columns in the WHERE clauses.
-- We must fully qualify table columns (e.g. user_roles.role) to avoid this.

-- 1. Fix get_employee_balances
CREATE OR REPLACE FUNCTION public.get_employee_balances()
RETURNS TABLE (
  email text,
  role app_role,
  user_id uuid,
  general_leave int,
  general_used int,
  flexi_leave int,
  flexi_used int,
  year int,
  balance_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_hr boolean;
  current_year int;
BEGIN
  -- Check HR permission (Qualified user_roles.role)
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE public.user_roles.user_id = auth.uid() 
    AND public.user_roles.role = 'hr'
  ) INTO is_hr;

  IF NOT is_hr THEN
    RAISE EXCEPTION 'Access Denied: User is not HR';
  END IF;

  current_year := date_part('year', CURRENT_DATE)::int;

  RETURN QUERY
  SELECT 
    ur.email,
    ur.role,
    ur.user_id,
    lb.general_leave,
    lb.general_used,
    lb.flexi_leave,
    lb.flexi_used,
    lb.year,
    CASE WHEN lb.id IS NOT NULL THEN 'Active' ELSE 'Pending' END
  FROM public.user_roles ur
  LEFT JOIN public.leave_balances lb 
    ON (ur.user_id = lb.user_id OR lower(ur.email) = lower(lb.email))
    AND lb.year = current_year
  WHERE ur.role != 'hr'
  ORDER BY ur.email ASC;
END;
$$;


-- 2. Fix get_admin_leave_requests (Safety update)
CREATE OR REPLACE FUNCTION public.get_admin_leave_requests()
RETURNS TABLE (
  id uuid,
  user_id uuid,
  email text,
  leave_type text,
  start_date date,
  end_date date,
  status text,
  created_at timestamptz
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_hr boolean;
BEGIN
  -- Check if user is HR (Qualified user_roles.role)
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE public.user_roles.user_id = auth.uid() 
    AND public.user_roles.role = 'hr'
  ) INTO is_hr;

  IF NOT is_hr THEN
    RAISE EXCEPTION 'Access Denied: User is not HR';
  END IF;

  RETURN QUERY
  SELECT 
    lr.id,
    lr.user_id,
    COALESCE(au.email::text, ur.email::text, lb.email::text, 'Unknown')::text as email,
    lr.leave_type,
    lr.start_date,
    lr.end_date,
    lr.status,
    lr.created_at
  FROM public.leave_requests lr
  LEFT JOIN auth.users au ON lr.user_id = au.id
  LEFT JOIN public.user_roles ur ON lr.user_id = ur.user_id
  LEFT JOIN public.leave_balances lb ON lr.user_id = lb.user_id
  WHERE lr.status = 'pending'
  ORDER BY lr.created_at DESC;
END;
$$;
