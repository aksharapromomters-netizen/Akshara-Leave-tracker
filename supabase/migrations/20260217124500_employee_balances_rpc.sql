-- Secure RPC to get all employee balances for HR
-- Bypasses RLS on leave_balances table

CREATE OR REPLACE FUNCTION public.get_employee_balances()
RETURNS TABLE (
  email text,
  role app_role,
  user_id uuid,
  general_leave int,
  general_used int,
  flexi_leave int,
  flexi_used int,
  balance_year int,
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
  -- Check HR permission
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_roles.user_id = auth.uid() 
    AND role = 'hr'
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
