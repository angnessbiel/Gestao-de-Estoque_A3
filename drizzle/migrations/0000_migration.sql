CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text NOT NULL UNIQUE,
  name text NOT NULL,
  category text,
  unit text NOT NULL DEFAULT 'un',
  cost_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  min_stock integer NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT name_len CHECK (char_length(name) BETWEEN 1 AND 150),
  CONSTRAINT sku_len CHECK (char_length(sku) BETWEEN 1 AND 50)
);
CREATE INDEX products_name_idx ON public.products (name);

CREATE TYPE public.movement_type AS ENUM ('entrada','saida');

CREATE TABLE public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  type public.movement_type NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  note text CHECK (note IS NULL OR char_length(note) <= 300),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stock_movements_product_idx ON public.stock_movements (product_id);
CREATE INDEX stock_movements_created_idx ON public.stock_movements (created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT SELECT, INSERT ON public.stock_movements TO authenticated;
GRANT ALL ON public.products TO service_role;
GRANT ALL ON public.stock_movements TO service_role;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read products" ON public.products FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth insert products" ON public.products FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY "auth update products" ON public.products FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete products" ON public.products FOR DELETE TO authenticated USING (true);
CREATE POLICY "auth read movements" ON public.stock_movements FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth insert movements" ON public.stock_movements FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- quantity can only change via movements
CREATE OR REPLACE FUNCTION public.protect_quantity() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN NEW.quantity := 0;
  ELSIF NEW.quantity IS DISTINCT FROM OLD.quantity AND current_setting('app.movement', true) IS DISTINCT FROM 'on' THEN
    NEW.quantity := OLD.quantity;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER products_protect_quantity BEFORE INSERT OR UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.protect_quantity();

CREATE OR REPLACE FUNCTION public.apply_movement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cur integer;
BEGIN
  SELECT quantity INTO cur FROM public.products WHERE id = NEW.product_id FOR UPDATE;
  IF cur IS NULL THEN RAISE EXCEPTION 'Produto não encontrado'; END IF;
  IF NEW.type = 'saida' AND cur < NEW.quantity THEN
    RAISE EXCEPTION 'Estoque insuficiente: disponível %', cur;
  END IF;
  PERFORM set_config('app.movement', 'on', true);
  UPDATE public.products SET quantity = quantity + CASE WHEN NEW.type = 'entrada' THEN NEW.quantity ELSE -NEW.quantity END WHERE id = NEW.product_id;
  PERFORM set_config('app.movement', 'off', true);
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.apply_movement() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER stock_movements_apply BEFORE INSERT ON public.stock_movements FOR EACH ROW EXECUTE FUNCTION public.apply_movement();
