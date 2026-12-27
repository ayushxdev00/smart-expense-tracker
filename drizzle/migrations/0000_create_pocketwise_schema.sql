CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------- settings
CREATE TABLE public.user_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  currency text NOT NULL DEFAULT 'INR'
    CHECK (currency IN ('INR','USD','EUR','GBP','AED','SGD','AUD','CAD','JPY')),
  monthly_budget numeric(12,2)
    CHECK (monthly_budget IS NULL OR (monthly_budget > 0 AND monthly_budget <= 999999999.99)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_settings TO authenticated;
GRANT ALL ON public.user_settings TO service_role;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own settings" ON public.user_settings FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users create own settings" ON public.user_settings FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users update own settings" ON public.user_settings FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own settings" ON public.user_settings FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
CREATE TRIGGER user_settings_set_updated_at BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------ transactions
CREATE TABLE public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  type text NOT NULL CHECK (type IN ('expense','income')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0 AND amount <= 999999999.99),
  occurred_on date NOT NULL,
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 120),
  category text NOT NULL,
  payment_method text
    CHECK (payment_method IS NULL OR payment_method IN ('upi','card','cash','net_banking','wallet','other')),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 500),
  is_demo boolean NOT NULL DEFAULT false,
  search_text text GENERATED ALWAYS AS (lower(description || ' ' || coalesce(notes, ''))) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transactions_category_matches_type CHECK (
    (type = 'expense' AND category IN ('food','groceries','transport','housing','utilities','shopping','health','entertainment','travel','education','subscriptions','other'))
    OR
    (type = 'income' AND category IN ('salary','freelance','investments','gifts','other_income'))
  )
);
CREATE INDEX transactions_user_date_idx ON public.transactions (user_id, occurred_on DESC, created_at DESC, id);
CREATE INDEX transactions_user_category_idx ON public.transactions (user_id, category);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transactions TO authenticated;
GRANT ALL ON public.transactions TO service_role;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own transactions" ON public.transactions FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users create own transactions" ON public.transactions FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users update own transactions" ON public.transactions FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own transactions" ON public.transactions FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
CREATE TRIGGER transactions_set_updated_at BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------- budgets
CREATE TABLE public.budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  category text NOT NULL CHECK (category IN ('food','groceries','transport','housing','utilities','shopping','health','entertainment','travel','education','subscriptions','other')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0 AND amount <= 999999999.99),
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT budgets_user_category_key UNIQUE (user_id, category)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.budgets TO authenticated;
GRANT ALL ON public.budgets TO service_role;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own budgets" ON public.budgets FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users create own budgets" ON public.budgets FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users update own budgets" ON public.budgets FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own budgets" ON public.budgets FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
CREATE TRIGGER budgets_set_updated_at BEFORE UPDATE ON public.budgets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -------------------------------------------------------------- aggregates
CREATE FUNCTION public.category_totals(p_from date, p_to date)
RETURNS TABLE (type text, category text, total numeric, tx_count bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
  SELECT t.type, t.category, sum(t.amount)::numeric, count(*)
  FROM public.transactions t
  WHERE t.user_id = (select auth.uid())
    AND t.occurred_on >= p_from AND t.occurred_on <= p_to
  GROUP BY t.type, t.category
  ORDER BY sum(t.amount) DESC;
$$;

CREATE FUNCTION public.monthly_totals(p_from date, p_to date)
RETURNS TABLE (month date, income numeric, expense numeric)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
  SELECT date_trunc('month', t.occurred_on)::date,
         coalesce(sum(t.amount) FILTER (WHERE t.type = 'income'), 0)::numeric,
         coalesce(sum(t.amount) FILTER (WHERE t.type = 'expense'), 0)::numeric
  FROM public.transactions t
  WHERE t.user_id = (select auth.uid())
    AND t.occurred_on >= p_from AND t.occurred_on <= p_to
  GROUP BY 1
  ORDER BY 1;
$$;

-- --------------------------------------------------------------- demo data
-- Called only when the signed-in user asks for sample data. Runs as the caller,
-- so row-level security still applies; it can only write the caller's own rows.
CREATE FUNCTION public.seed_demo_data()
RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_count integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  IF EXISTS (SELECT 1 FROM public.transactions WHERE user_id = v_uid AND is_demo) THEN
    RETURN 0;
  END IF;

  INSERT INTO public.transactions (user_id, type, amount, occurred_on, description, category, payment_method, notes, is_demo)
  SELECT v_uid, t.type,
         CASE WHEN t.category IN ('salary','housing','subscriptions') THEN t.amount
              ELSE round(t.amount * (1 + (((m.n * 7 + t.day * 3) % 9) - 4) / 50.0)) END,
         x.d, t.description, t.category, t.method, t.notes, true
  FROM generate_series(0, 5) AS m(n)
  CROSS JOIN (VALUES
    (1,  'income',  85000, 'Acme Technologies salary',  'salary',        'net_banking', NULL),
    (2,  'expense', 24000, 'Rent, Indiranagar flat',    'housing',       'net_banking', 'Includes maintenance'),
    (3,  'expense', 1499,  'Airtel Fiber',              'utilities',     'upi',         NULL),
    (4,  'expense', 2350,  'BigBasket',                 'groceries',     'upi',         'Monthly staples'),
    (5,  'expense', 649,   'Netflix',                   'subscriptions', 'card',        NULL),
    (6,  'expense', 420,   'Uber',                      'transport',     'upi',         NULL),
    (7,  'expense', 1180,  'Truffles',                  'food',          'card',        'Dinner with friends'),
    (9,  'expense', 1840,  'BESCOM electricity',        'utilities',     'upi',         NULL),
    (10, 'expense', 310,   'Namma Metro recharge',      'transport',     'wallet',      NULL),
    (11, 'expense', 2799,  'Myntra',                    'shopping',      'card',        NULL),
    (12, 'expense', 560,   'Third Wave Coffee',         'food',          'upi',         NULL),
    (13, 'expense', 1925,  'Zepto',                     'groceries',     'upi',         NULL),
    (14, 'income',  12000, 'Freelance logo design',     'freelance',     'upi',         NULL),
    (15, 'expense', 950,   'Apollo Pharmacy',           'health',        'card',        NULL),
    (16, 'expense', 780,   'PVR Cinemas',               'entertainment', 'card',        NULL),
    (17, 'expense', 119,   'Spotify',                   'subscriptions', 'card',        NULL),
    (18, 'expense', 2100,  'Indian Oil fuel',           'transport',     'card',        NULL),
    (19, 'expense', 890,   'Swiggy',                    'food',          'upi',         NULL),
    (20, 'expense', 3200,  'Udemy course',              'education',     'card',        NULL),
    (21, 'expense', 2640,  'DMart',                     'groceries',     'cash',        NULL),
    (22, 'expense', 1450,  'Cult.fit membership',       'health',        'upi',         NULL),
    (23, 'expense', 720,   'Zomato',                    'food',          'upi',         NULL),
    (24, 'expense', 4800,  'Weekend trip to Coorg',     'travel',        'card',        'Stay and fuel'),
    (25, 'expense', 399,   'Jio mobile recharge',       'utilities',     'upi',         NULL),
    (26, 'expense', 1350,  'Amazon',                    'shopping',      'card',        NULL),
    (27, 'income',  1800,  'Mutual fund dividend',      'investments',   'net_banking', NULL),
    (28, 'expense', 600,   'House help',                'other',         'cash',        NULL)
  ) AS t(day, type, amount, description, category, method, notes)
  CROSS JOIN LATERAL (
    SELECT ((date_trunc('month', current_date) - make_interval(months => m.n))::date + (t.day - 1)) AS d
  ) AS x
  WHERE x.d <= current_date;

  GET DIAGNOSTICS v_count = ROW_COUNT;

  INSERT INTO public.budgets (user_id, category, amount, is_demo) VALUES
    (v_uid, 'food', 5000, true),
    (v_uid, 'groceries', 7000, true),
    (v_uid, 'transport', 3000, true),
    (v_uid, 'housing', 25000, true),
    (v_uid, 'utilities', 4000, true),
    (v_uid, 'shopping', 4000, true),
    (v_uid, 'health', 3000, true),
    (v_uid, 'entertainment', 1500, true),
    (v_uid, 'subscriptions', 1000, true),
    (v_uid, 'travel', 6000, true),
    (v_uid, 'education', 4000, true)
  ON CONFLICT (user_id, category) DO NOTHING;

  RETURN v_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.category_totals(date, date) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.monthly_totals(date, date) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.seed_demo_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.category_totals(date, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.monthly_totals(date, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.seed_demo_data() TO authenticated, service_role;