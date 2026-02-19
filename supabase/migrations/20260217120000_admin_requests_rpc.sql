-- Secure RPC to get all leave requests with user details for HR
-- Bypasses complex RLS client-side joins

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
BEGIN
  -- Double check permissions just in case
  IF NOT public.has_role(auth.uid(), 'hr') THEN
    RAISE EXCEPTION 'Access Denied: Only HR can view all requests';
  END IF;

  RETURN QUERY
  SELECT 
    lr.id,
    lr.user_id,
    -- Try to find email in user_roles, then leave_balances, then auth.users (if we could access it, but we stick to public tables)
    COALESCE(ur.email, lb.email, 'Unknown') as email,
    lr.leave_type,
    lr.start_date,
    lr.end_date,
    lr.status,
    lr.created_at
  FROM public.leave_requests lr
  LEFT JOIN public.user_roles ur ON lr.user_id = ur.user_id
  LEFT JOIN public.leave_balances lb ON lr.user_id = lb.user_id
  ORDER BY lr.created_at DESC;
END;
$$;
