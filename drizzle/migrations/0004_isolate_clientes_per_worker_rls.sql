ALTER TABLE public.clientes ALTER COLUMN created_by SET DEFAULT auth.uid();
ALTER TABLE public.prestamos ALTER COLUMN created_by SET DEFAULT auth.uid();

DROP POLICY IF EXISTS "Staff ve clientes" ON public.clientes;
DROP POLICY IF EXISTS "Staff crea clientes" ON public.clientes;
DROP POLICY IF EXISTS "Staff edita clientes" ON public.clientes;

CREATE POLICY "Ver propios clientes o admin"
ON public.clientes
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (public.is_staff(auth.uid()) AND created_by = auth.uid())
);

CREATE POLICY "Crear propios clientes"
ON public.clientes
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_staff(auth.uid()) AND created_by = auth.uid()
);

CREATE POLICY "Editar propios clientes o admin"
ON public.clientes
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (public.is_staff(auth.uid()) AND created_by = auth.uid())
);

DROP POLICY IF EXISTS "Staff ve prestamos" ON public.prestamos;
DROP POLICY IF EXISTS "Staff crea prestamos" ON public.prestamos;

CREATE POLICY "Ver propios prestamos o admin"
ON public.prestamos
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (
    public.is_staff(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.clientes c
      WHERE c.id = prestamos.cliente_id AND c.created_by = auth.uid()
    )
  )
);

CREATE POLICY "Crear prestamos de propios clientes"
ON public.prestamos
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_staff(auth.uid())
  AND created_by = auth.uid()
  AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR EXISTS (
      SELECT 1 FROM public.clientes c
      WHERE c.id = prestamos.cliente_id AND c.created_by = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "Staff ve pagos" ON public.pagos;
DROP POLICY IF EXISTS "Staff registra pagos" ON public.pagos;

CREATE POLICY "Ver propios pagos o admin"
ON public.pagos
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (
    public.is_staff(auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.prestamos p
      JOIN public.clientes c ON c.id = p.cliente_id
      WHERE p.id = pagos.prestamo_id AND c.created_by = auth.uid()
    )
  )
);

CREATE POLICY "Registrar pagos de propios clientes"
ON public.pagos
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_staff(auth.uid())
  AND cobrador_id = auth.uid()
  AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR EXISTS (
      SELECT 1
      FROM public.prestamos p
      JOIN public.clientes c ON c.id = p.cliente_id
      WHERE p.id = pagos.prestamo_id AND c.created_by = auth.uid()
    )
  )
);