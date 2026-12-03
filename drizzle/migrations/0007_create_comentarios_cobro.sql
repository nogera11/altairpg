CREATE TABLE public.comentarios_cobro (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id uuid NOT NULL REFERENCES public.clientes(id) ON DELETE CASCADE,
  prestamo_id uuid NOT NULL REFERENCES public.prestamos(id) ON DELETE CASCADE,
  cobrador_id uuid NOT NULL DEFAULT auth.uid(),
  situacion text NOT NULL,
  mensaje_generado text NOT NULL,
  calificacion integer NOT NULL CHECK (calificacion >= 1 AND calificacion <= 5),
  etiqueta_calificacion text NOT NULL DEFAULT 'Regular',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_comentarios_cobro_cliente_id ON public.comentarios_cobro (cliente_id);

GRANT SELECT, INSERT, DELETE ON public.comentarios_cobro TO authenticated;
GRANT ALL ON public.comentarios_cobro TO service_role;

ALTER TABLE public.comentarios_cobro ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Ver comentarios de propios clientes o admin"
ON public.comentarios_cobro
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR (
    public.is_staff(auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.clientes c
      WHERE c.id = comentarios_cobro.cliente_id
        AND (
          c.created_by = auth.uid()
          OR (public.has_role(auth.uid(), 'admin_ruta'::public.app_role) AND public.is_managed_by(c.created_by, auth.uid()))
        )
    )
  )
);

CREATE POLICY "Crear comentarios de propios clientes"
ON public.comentarios_cobro
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_staff(auth.uid())
  AND cobrador_id = auth.uid()
  AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR EXISTS (
      SELECT 1
      FROM public.clientes c
      WHERE c.id = comentarios_cobro.cliente_id
        AND c.created_by = auth.uid()
    )
  )
);

CREATE POLICY "Admin borra comentarios"
ON public.comentarios_cobro
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));