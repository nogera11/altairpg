# Cuadros diarios en Ruta
- [x] Mostrar un cuadro por día del crédito debajo del monto, con verde para abonos positivos, rojo para cero o vencidos sin pago y gris para pendientes.
- [x] Usar los pagos existentes y conservar saldos, atraso, ocultación diaria y reordenamiento; mantener una línea compacta desplazable.
- [x] Compilación correcta, sin agregar ni ejecutar pruebas automatizadas.
- [ ] Confirmar cuatro tarjetas visibles en el teléfono del usuario: requiere su sesión autorizada.

# Cuadre General
- [x] Iniciar el cobro de préstamos nuevos al siguiente día local en Ruta y metas de Resumen, conservando el desembolso del día de creación.
- [x] Probar el primer cobro, las metas y el saldo al cambiar el día, incluyendo el cambio de año.
- [ ] Verificar creación y aparición al día siguiente en pantalla: no hay una cuenta asociada a la sesión del solicitante y se había rechazado crear cuentas temporales.
- [x] Conservar los totales de cartera.
- [x] Agrupar los cobros por cobrador del equipo autorizado.
- [x] Mostrar los cobros diarios de los últimos siete días.
- [x] Probar los cálculos: seis pruebas aprobadas y compilación correcta.
- [ ] Comprobar la pantalla con datos reales: bloqueado por falta de sesión autorizada; se rechazó la cuenta temporal.

# Etiqueta "Pendiente" en Ruta
- [x] Pintar el fondo de la etiqueta en naranja.
- [x] Dejar el naranja más tenue.
- [x] Comprobar el color en pantalla con una sesión de cobrador: confirmado por el usuario en su propia sesión.

# Cuadre General: tarjeta principal
- [x] Cambiar el título "Total prestado" a "Total a Cobrar".
- [x] Mostrar la suma del cobro del día en esa tarjeta.
- [ ] Comprobarlo en pantalla con la sesión del usuario.

# Abono de cero
- [x] Permitir guardar cero y conservar el rechazo de montos negativos.
- [x] Conservar la visita sin cobro sin cambiar el saldo; la cuota de hoy queda pendiente y su atraso empieza mañana.
- [x] Ejecutar las pruebas de cálculo (9 aprobadas) y comprobar la restricción de montos; compilación correcta.
- [ ] Verificar el registro en pantalla: bloqueado por rechazo de la cuenta temporal de prueba.

# Fecha de nacimiento del cliente
- [x] Agregar la columna en la base de datos.
- [x] Mostrar el campo en el formulario de registro y guardarlo.
- [x] Probar la validación de la fecha y compilar.

# Fotografía y autorrelleno con IA
- [x] Analizar automáticamente la foto tomada y conservarla para guardar con el cliente.
- [x] Extraer nombre completo y fecha de nacimiento sin inventar datos ilegibles.
- [x] Ejecutar las pruebas de extracción, fechas y captura automática.
- [x] Activar también el análisis automático al elegir una foto de la galería.
- [ ] Verificar el escaneo real en pantalla: no hay sesión del solicitante; la cuenta temporal fue rechazada anteriormente.

# Error al consultar cliente existente
- [x] Evitar la pantalla en blanco cuando faltan listas de mensajes, préstamos o pagos.
- [x] Ejecutar pruebas de regresión con respuestas incompletas: 11 pruebas aprobadas y compilación correcta.
- [ ] Comprobar la selección en pantalla: no existe una cuenta para la sesión del solicitante; la cuenta temporal fue rechazada anteriormente.
# Menú derecho: ocultar y guardar el orden
- [x] Ocultar el menú de clientes a cobrar al deslizar hacia la derecha.
- [x] Guardar el orden manual de los clientes al cerrar el menú.
- [ ] Comprobarlo en pantalla con la sesión del usuario.

# Anulaciones
- [x] Añadir la opción al menú de Ajustes, sin modificar registros.
- [x] Habilitar anulaciones de abonos y préstamos con confirmación y acceso autorizado.
- [x] Verificar las anulaciones, historial, resumen y ruta con una cuenta temporal.
- [x] Incluir al cobrador con acceso únicamente a sus propios registros; comprobar rechazo de registros ajenos.

# Estadísticas de Resumen
- [x] Añadir estadísticas similares a la imagen de referencia en Resumen y Cuadre General.
- [x] Comprobar cálculos y presentación con datos de prueba a 320, 390 y 1009 px; 114 pruebas aprobadas.

# Historial de crédito
- [x] Añadir «Nuevo préstamo» en créditos liquidados y abrir el formulario con el cliente existente seleccionado.
- [ ] Verificar selección y renovación en pantalla: requiere sesión autorizada; cuenta temporal rechazada anteriormente.
- [x] Añadir registro de abonos en créditos activos y actualizar historial, ruta y resumen; 21 pruebas aprobadas.
- [x] Añadir el botón "Historial de crédito" al menú lateral, arriba de Cuadre General.
- [x] Crear la página con cada crédito, sus abonos, saldo y estado.
- [x] Probar el estado del crédito y compilar.
- [ ] Comprobar el historial y registrar un abono en pantalla: sin sesión autorizada y cuenta temporal rechazada.

# Cámara en Samsung A07
- [x] Usar apertura nativa directa de cámara y filtro de imágenes compatible con Android.
- [x] Comprobar toque, selección y envío al escaneo en una prueba aislada; 11 pruebas aprobadas.
- [ ] Comprobar formulario completo con sesión: cuenta temporal rechazada.
- [ ] Confirmar apertura de la cámara en el Samsung A07 físico: pendiente del usuario.

# Control de permisos del administrador de ruta
- [x] Crear un menú exclusivo para activar o quitar cuatro funciones a cada cobrador.
- [x] Aplicar los permisos a la navegación, los botones y las operaciones de guardado y anulación.
- [x] Probar el interruptor, los accesos retirados y el acceso exclusivo con datos simulados.
- [ ] Comprobar el cambio con trabajadores reales: pendiente de sesión autorizada; se rechazó la cuenta temporal.
- [x] Corregir la carga del menú: ordenar por una columna existente en los roles del equipo.
- [x] Probar la regresión de carga (11 pruebas aprobadas) y comprobar que el menú abre con un administrador de ruta temporal; no se cambiaron permisos de trabajadores reales.

# Teléfono que abre la aplicación de llamadas
- [x] Abrir el marcador con el número ya escrito al tocar el teléfono del cliente.
- [x] Aplicar el mismo enlace en la ruta del día, el panel de administración y la ficha del cliente existente.
- [x] Probar el número saneado y el enlace: 130 pruebas aprobadas y compilación correcta.
- [ ] Comprobarlo en el teléfono del usuario: la sesión propia sigue sin poderse abrir desde aquí.

# Capital de caja por ruta
- [x] Separar Ingreso y Retiro del día en el cuadre, sumados por ruta autorizada sin cambiar el saldo continuo.
- [ ] Confirmar la presentación en la sesión del usuario; no agregar ni ejecutar pruebas automatizadas.
- [x] Cambiar a Editar capital con campo de monto y botones Agregar y Retirar; probar guardado, recarga y bloqueo de retiros a cobrador con cuenta temporal, y eliminar movimientos de prueba.
- [x] Corregir el ingreso de montos de préstamo mayores a 1.000; comprobar escritura de 1.250.000,50 en pantalla móvil y pruebas de miles y centavos.
- [x] Sumar capital adicional y mantener saldo continuo en los días siguientes.
- [x] Calcular caja anterior y caja actual por ruta con capital, abonos y desembolsos acumulados.
- [x] Guardar movimientos de capital por ruta con fecha, autor y acceso restringido a administradores autorizados.
- [x] Permitir seleccionar la ruta y agregar capital desde Total caja actual; mantener al cobrador en modo de consulta.
- [x] Probar cálculo, permisos y guardado con cuenta temporal: aporte decimal persistente, continuidad al siguiente día y rechazos a cobrador/ruta ajena; retirar el aporte de prueba.

# Comprobantes de abono por WhatsApp
- [ ] Ofrecer comprobante después de guardar en Ruta e Historial y permitir reenviar abonos positivos del Historial.
- [ ] Validar teléfonos, aplicar +52 a números locales y calcular saldo y cuotas al momento del abono.
- [ ] Probar reglas, confirmación y enlace sin enviar mensajes ni modificar la cartera real.

# Cuota de hoy pendiente
- [x] Calcular el atraso únicamente con cuotas vencidas hasta ayer en el cálculo compartido de Ruta, Historial, Resumen y cartera.
- [x] Conservar el registro y la ocultación diaria por visitas de $0 sin adelantar el atraso.
- [x] Compilación correcta; sin agregar ni ejecutar pruebas automatizadas por preferencia del usuario.
- [ ] Confirmar el primer cobro en la pantalla del usuario: pendiente de su sesión autorizada.

# Histórico con exportación Excel
- [ ] Agregar menú exclusivo de administradores y filtros de fechas/ruta.
- [ ] Consultar totales diarios autorizados y capital continuo.
- [ ] Descargar Excel con tabla y totales sin sumar saldos acumulados.
