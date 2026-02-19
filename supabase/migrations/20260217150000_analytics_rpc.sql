-- RPC to get FULL leave history for a specific employee (HR Only)
CREATE OR REPLACE FUNCTION public.get_employee_leave_history(target_user_id uuid)
RETURNS TABLE (
  id uuid,
  leave_type text,
  start_date date,
  end_date date,
  status text,
  created_at timestamptz,
  days_count int
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_hr boolean;
BEGIN
  -- 1. Check HR Permission
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE public.user_roles.user_id = auth.uid() 
    AND public.user_roles.role = 'hr'
  ) INTO is_hr;

  IF NOT is_hr THEN
    RAISE EXCEPTION 'Access Denied: User is not HR';
  END IF;

  -- 2. Return all requests for the target user
  RETURN QUERY
  SELECT 
    lr.id,
    lr.leave_type,
    lr.start_date,
    lr.end_date,
    lr.status,
    lr.created_at,
    (lr.end_date - lr.start_date + 1) as days_count
  FROM public.leave_requests lr
  WHERE lr.user_id = target_user_id
  ORDER BY lr.start_date DESC;
END;
$$;
