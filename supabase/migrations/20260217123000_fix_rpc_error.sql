-- FIXED RPC: Self-contained, no external dependencies
-- Replaces previous version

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
  -- 1. Check if user is HR (Self-contained check)
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_roles.user_id = auth.uid() 
    AND role = 'hr'
  ) INTO is_hr;

  IF NOT is_hr THEN
    RAISE EXCEPTION 'Access Denied: User is not HR';
  END IF;

  -- 2. Return Data
  RETURN QUERY
  SELECT 
    lr.id,
    lr.user_id,
    -- Join with auth.users for email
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
