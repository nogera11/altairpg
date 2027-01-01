CREATE FUNCTION public.consultar_historico_caja(_ruta_id uuid, _desde date, _hasta date, _zona text) RETURNS TABLE(fecha date, abonos numeric, desembolsos numeric, ingresos numeric, retiros numeric, caja_anterior numeric, capital numeric) LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'admin_ruta')) THEN RAISE EXCEPTION 'Solo administradores pueden consultar el histórico.' USING ERRCODE='42501'; END IF;
 IF _ruta_id IS NOT NULL AND NOT (public.has_role(auth.uid(),'admin') OR _ruta_id=auth.uid() OR public.is_managed_by(_ruta_id,auth.uid())) THEN RAISE EXCEPTION 'Ruta no autorizada.' USING ERRCODE='42501'; END IF;
 IF _desde IS NULL OR _hasta IS NULL OR _hasta < _desde OR _hasta-_desde > 365 THEN RAISE EXCEPTION 'Selecciona un rango válido de hasta 366 días.'; END IF;
 IF _zona IS NULL OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=_zona) THEN RAISE EXCEPTION 'Zona horaria inválida.'; END IF;
 RETURN QUERY
 WITH capitales AS (
 SELECT a.fecha dia, sum(a.monto) neto, sum(greatest(a.monto,0)) ingreso, sum(greatest(-a.monto,0)) retiro
 FROM public.aportes_capital a WHERE (_ruta_id IS NULL OR a.ruta_id=_ruta_id) AND a.fecha <= _hasta GROUP BY a.fecha
 ), cobros AS (
 SELECT (p.created_at AT TIME ZONE _zona)::date dia, sum(p.monto) monto FROM public.pagos p JOIN public.prestamos l ON l.id=p.prestamo_id JOIN public.clientes c ON c.id=l.cliente_id
 WHERE (_ruta_id IS NULL OR c.created_by=_ruta_id) AND p.created_at < ((_hasta+1)::timestamp AT TIME ZONE _zona)
 GROUP BY (p.created_at AT TIME ZONE _zona)::date
 ), entregas AS (
 SELECT l.fecha_inicio dia, sum(l.monto) monto FROM public.prestamos l JOIN public.clientes c ON c.id=l.cliente_id
 WHERE (_ruta_id IS NULL OR c.created_by=_ruta_id) AND l.fecha_inicio<=_hasta GROUP BY l.fecha_inicio
 ), apertura AS (
 SELECT coalesce((SELECT sum(k.neto) FROM capitales k WHERE k.dia<_desde),0) + coalesce((SELECT sum(p.monto) FROM cobros p WHERE p.dia<_desde),0) - coalesce((SELECT sum(l.monto) FROM entregas l WHERE l.dia<_desde),0) monto
 ), dias AS (
 SELECT _desde+n dia FROM generate_series(0,_hasta-_desde) n
 ), diario AS (
 SELECT d.dia, coalesce(p.monto,0) abono, coalesce(l.monto,0) desembolso, coalesce(k.ingreso,0) ingreso, coalesce(k.retiro,0) retiro,
 coalesce(p.monto,0)-coalesce(l.monto,0)+coalesce(k.neto,0) movimiento
 FROM dias d LEFT JOIN capitales k ON k.dia=d.dia LEFT JOIN cobros p ON p.dia=d.dia LEFT JOIN entregas l ON l.dia=d.dia
 ) SELECT d.dia, d.abono, d.desembolso, d.ingreso, d.retiro,
 a.monto+coalesce(sum(d.movimiento) OVER(ORDER BY d.dia ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0),
 a.monto+sum(d.movimiento) OVER(ORDER BY d.dia ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)
 FROM diario d CROSS JOIN apertura a ORDER BY d.dia;
END;
$$;
REVOKE ALL ON FUNCTION public.consultar_historico_caja(uuid,date,date,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consultar_historico_caja(uuid,date,date,text) TO authenticated;
COMMENT ON FUNCTION public.consultar_historico_caja(uuid,date,date,text) IS 'Historico diario de caja autorizado, security invoker, capital es caja acumulada al cierre; movimientos activos como consultar_caja_ruta.';