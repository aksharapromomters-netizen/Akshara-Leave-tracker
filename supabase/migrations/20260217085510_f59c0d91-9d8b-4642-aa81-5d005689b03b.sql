
-- Create role enum
CREATE TYPE public.app_role AS ENUM ('hr', 'employee');

-- 1. user_roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role app_role NOT NULL,
  UNIQUE(email)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 2. holidays table
CREATE TABLE public.holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  date DATE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('fixed', 'flexi')),
  year INT NOT NULL
);
ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;

-- 3. leave_balances table
CREATE TABLE public.leave_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  year INT NOT NULL,
  general_leave INT NOT NULL DEFAULT 18,
  general_used INT NOT NULL DEFAULT 0,
  flexi_leave INT NOT NULL DEFAULT 2,
  flexi_used INT NOT NULL DEFAULT 0,
  UNIQUE(user_id, year)
);
ALTER TABLE public.leave_balances ENABLE ROW LEVEL SECURITY;

-- 4. leave_requests table
CREATE TABLE public.leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  leave_type TEXT NOT NULL CHECK (leave_type IN ('general', 'flexi')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Security definer function to get role by email
CREATE OR REPLACE FUNCTION public.get_user_role(_email TEXT)
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_roles WHERE email = _email LIMIT 1
$$;

-- RLS Policies for user_roles
CREATE POLICY "Users can read own role" ON public.user_roles
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'hr'));

CREATE POLICY "HR can insert roles" ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'hr'));

CREATE POLICY "HR can update roles" ON public.user_roles
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'hr'));

CREATE POLICY "HR can delete roles" ON public.user_roles
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'hr'));

-- RLS Policies for holidays (all authenticated can read, HR can manage)
CREATE POLICY "All authenticated can view holidays" ON public.holidays
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "HR can insert holidays" ON public.holidays
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'hr'));

CREATE POLICY "HR can update holidays" ON public.holidays
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'hr'));

CREATE POLICY "HR can delete holidays" ON public.holidays
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'hr'));

-- RLS Policies for leave_balances
CREATE POLICY "Users can view own balances" ON public.leave_balances
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'hr'));

CREATE POLICY "HR can insert balances" ON public.leave_balances
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'hr'));

CREATE POLICY "HR can update balances" ON public.leave_balances
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'hr'));

-- RLS Policies for leave_requests
CREATE POLICY "Users can view own requests" ON public.leave_requests
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'hr'));

CREATE POLICY "Users can insert own requests" ON public.leave_requests
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "HR can update requests" ON public.leave_requests
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'hr'));

-- Seed 2026 Fixed Holidays
INSERT INTO public.holidays (name, date, type, year) VALUES
  ('Republic Day', '2026-01-26', 'fixed', 2026),
  ('May Day', '2026-05-01', 'fixed', 2026),
  ('Independence Day', '2026-08-15', 'fixed', 2026),
  ('Gandhi Jayanti', '2026-10-02', 'fixed', 2026),
  ('Diwali', '2026-11-09', 'fixed', 2026),
  ('Christmas', '2026-12-25', 'fixed', 2026);

-- Seed 2026 Flexi Holidays
INSERT INTO public.holidays (name, date, type, year) VALUES
  ('Sankranti', '2026-01-14', 'flexi', 2026),
  ('Ugadi', '2026-03-19', 'flexi', 2026),
  ('Eid al-Fitr', '2026-03-20', 'flexi', 2026),
  ('Good Friday', '2026-04-03', 'flexi', 2026),
  ('Eid al-Adha', '2026-05-27', 'flexi', 2026),
  ('Varalakshmi Vrata', '2026-08-28', 'flexi', 2026),
  ('Ganesh Chaturthi', '2026-09-14', 'flexi', 2026),
  ('Dussehra', '2026-10-20', 'flexi', 2026);

-- Function to auto-create leave balance on role assignment
CREATE OR REPLACE FUNCTION public.create_leave_balance_on_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS NOT NULL THEN
    INSERT INTO public.leave_balances (user_id, year, general_leave, general_used, flexi_leave, flexi_used)
    VALUES (NEW.user_id, 2026, 18, 0, 2, 0)
    ON CONFLICT (user_id, year) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_role_assigned
  AFTER INSERT OR UPDATE ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.create_leave_balance_on_role();
