-- ULTIMATE FIX: Join directly with auth.users
-- This function runs as SECURITY DEFINER, so it has permission to read auth.users
-- even though the frontend client does not.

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
  -- Strict Access Control
  IF NOT public.has_role(auth.uid(), 'hr') THEN
    RAISE EXCEPTION 'Access Denied';
  END IF;

  RETURN QUERY
  SELECT 
    lr.id,
    lr.user_id,
    -- Priority: auth.users (most reliable) -> user_roles -> leave_balances
    COALESCE(au.email, ur.email, lb.email, 'Unknown') as email,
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
