DROP POLICY IF EXISTS "Admin borra clientes" ON public.clientes;

CREATE POLICY "Admin y admin de ruta borran clientes"
ON public.clientes
FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (
    public.has_role(auth.uid(), 'admin_ruta'::public.app_role)
    AND (
      created_by = auth.uid()
      OR public.is_managed_by(created_by, auth.uid())
    )
  )
);