CREATE OR REPLACE FUNCTION public.consultar_caja_ruta(_ruta_id uuid, _fecha date, _inicio timestamptz, _fin timestamptz) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 WITH capital AS (
 SELECT coalesce(sum(monto) FILTER (WHERE fecha < _fecha),0) anterior,
 coalesce(sum(monto) FILTER (WHERE fecha = _fecha),0) hoy,
 coalesce(sum(monto) FILTER (WHERE fecha = _fecha AND monto > 0),0) ingresos,
 coalesce(sum(-monto) FILTER (WHERE fecha = _fecha AND monto < 0),0) retiros
 FROM public.aportes_capital WHERE (_ruta_id IS NULL OR ruta_id = _ruta_id) AND fecha <= _fecha
 ), cobros AS (
 SELECT coalesce(sum(p.monto) FILTER (WHERE p.created_at < _inicio),0) anterior, coalesce(sum(p.monto) FILTER (WHERE p.created_at >= _inicio),0) hoy FROM public.pagos p JOIN public.prestamos l ON l.id=p.prestamo_id JOIN public.clientes c ON c.id=l.cliente_id WHERE (_ruta_id IS NULL OR c.created_by=_ruta_id) AND p.created_at < _fin
 ), desembolsos AS (
 SELECT coalesce(sum(l.monto) FILTER (WHERE l.fecha_inicio < _fecha),0) anterior, coalesce(sum(l.monto) FILTER (WHERE l.fecha_inicio = _fecha),0) hoy FROM public.prestamos l JOIN public.clientes c ON c.id=l.cliente_id WHERE (_ruta_id IS NULL OR c.created_by=_ruta_id) AND l.fecha_inicio <= _fecha
 ) SELECT jsonb_build_object('ingresosHoy',capital.ingresos,'retirosHoy',capital.retiros,'capitalHoy', capital.hoy, 'abonosHoy', cobros.hoy, 'desembolsosHoy', desembolsos.hoy, 'cajaAnterior',capital.anterior+cobros.anterior-desembolsos.anterior,'cajaActual', capital.anterior+capital.hoy+cobros.anterior+cobros.hoy-desembolsos.anterior-desembolsos.hoy) FROM capital,cobros,desembolsos;
$$;