CREATE OR REPLACE FUNCTION public.is_managed_by(_worker_id uuid, _manager_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _worker_id
      AND created_by = _manager_id
  )
$$;

REVOKE EXECUTE ON FUNCTION public.is_managed_by(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_managed_by(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Ver propio rol o admin" ON public.user_roles;
CREATE POLICY "Ver propio rol o admin"
ON public.user_roles
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (public.has_role(auth.uid(), 'admin_ruta'::public.app_role) AND created_by = auth.uid())
);

DROP POLICY IF EXISTS "Ver propios clientes o admin" ON public.clientes;
CREATE POLICY "Ver propios clientes o admin"
ON public.clientes
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (public.is_staff(auth.uid()) AND created_by = auth.uid())
  OR (public.has_role(auth.uid(), 'admin_ruta'::public.app_role) AND public.is_managed_by(created_by, auth.uid()))
);

DROP POLICY IF EXISTS "Ver propios prestamos o admin" ON public.prestamos;
CREATE POLICY "Ver propios prestamos o admin"
ON public.prestamos
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (
    public.is_staff(auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.clientes c
      WHERE c.id = prestamos.cliente_id
        AND (
          c.created_by = auth.uid()
          OR (public.has_role(auth.uid(), 'admin_ruta'::public.app_role) AND public.is_managed_by(c.created_by, auth.uid()))
        )
    )
  )
);

DROP POLICY IF EXISTS "Ver propios pagos o admin" ON public.pagos;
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
      WHERE p.id = pagos.prestamo_id
        AND (
          c.created_by = auth.uid()
          OR (public.has_role(auth.uid(), 'admin_ruta'::public.app_role) AND public.is_managed_by(c.created_by, auth.uid()))
        )
    )
  )
);