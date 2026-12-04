# Altairpg

"Crea una aplicación web progresiva (PWA) mobile-first en español para gestionar préstamos con cobro diario. Debe conectarse a Supabase para autenticación y base de datos.

Incluye dos roles de usuario: Administrador y Cobrador.

1. Pantalla de Inicio / Ruta del día: Muestra una lista de clientes con cobro pendiente hoy, buscador rápido por nombre, saldo restante, cuota diaria y un botón grande de 'Registrar Abono' que permita ingresar el monto del pago del saldo.

2. Nuevo Préstamo: Formulario para seleccionar o crear un cliente (nombre, teléfono, dirección) y configurar el préstamo (monto prestado, porcentaje de interés, plazo en días) calculando automáticamente el total a pagar y la cuota diaria.

3. Historial y Resumen: Pantalla con el total cobrado en el día, lista de pagos recibidos con fecha y hora, y filtro de clientes atrasados.

Usa un diseño limpio, de alto contraste, con botones grandes fáciles de tocar con una sola mano en el teléfono."

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://altairpg.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/1bcaa530-8727-4280-b80f-53045df29d5f).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
