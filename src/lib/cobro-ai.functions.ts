import { createServerFn } from "@tanstack/react-start";
import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface GenerarMensajeInput {
  clienteId: string;
  prestamoId: string;
  clienteNombre: string;
  saldoRestante: number;
  cuotaDiaria: number;
  diasAtraso: number;
  situacion: string;
}

export interface GenerarMensajeResult {
  id: string;
  situacion: string;
  mensajeGenerado: string;
  calificacion: number;
  etiqueta: string;
  promedio: number;
  totalComentarios: number;
  createdAt: string;
}

export function etiquetaDesdePromedio(promedio: number): string {
  if (promedio >= 4.5) return "Excelente";
  if (promedio >= 3.5) return "Bueno";
  if (promedio >= 2.5) return "Regular";
  if (promedio >= 1.5) return "Bajo";
  return "Crítico";
}

export const generarMensajeCobro = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: GenerarMensajeInput) => {
    if (!data.clienteId || !data.prestamoId) {
      throw new Error("Cliente o préstamo inválido.");
    }
    const situacion = data.situacion.trim();
    if (situacion.length < 5) {
      throw new Error("Describe brevemente la situación de pago (al menos 5 caracteres).");
    }
    if (situacion.length > 1000) {
      throw new Error("La descripción es demasiado larga (máximo 1000 caracteres).");
    }
    return { ...data, situacion };
  })
  .handler(async ({ context, data }): Promise<GenerarMensajeResult> => {
    let rawJson = "";
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        instructions:
          "Eres un asistente de cobranza profesional, empático y respetuoso para cobradores de préstamos diarios en español. " +
          "Tu tarea es: 1) Redactar un mensaje de cobro breve, personalizado, cordial y respetuoso listo para enviar por WhatsApp o SMS al cliente, " +
          "sin amenazas ni tono agresivo, adaptado a la situación descrita por el cobrador. " +
          "2) Asignar una calificación entera del 1 al 5 al comentario del cobrador según la disposición y situación de pago del cliente " +
          "(5 = Excelente cumplimiento/disposición, 4 = Bueno, 3 = Regular/acuerdo parcial, 2 = Bajo/evasivo o atraso reiterado, 1 = Crítico/incumplimiento grave).",
        input: [
          {
            role: "user",
            content:
              `Cliente: ${data.clienteNombre}\n` +
              `Saldo restante: $${data.saldoRestante.toFixed(2)}\n` +
              `Cuota diaria: $${data.cuotaDiaria.toFixed(2)}\n` +
              `Días de atraso: ${data.diasAtraso}\n` +
              `Situación descrita por el cobrador: ${data.situacion}\n\n` +
              "Devuelve el resultado en JSON siguiendo el esquema indicado.",
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "mensaje_cobro_y_calificacion",
            strict: true,
            schema: {
              type: "object",
              properties: {
                mensaje: {
                  type: "string",
                  description: "Mensaje de cobro personalizado, respetuoso y cordial en español.",
                },
                calificacion: {
                  type: "integer",
                  minimum: 1,
                  maximum: 5,
                  description: "Calificación del 1 al 5 según la situación y disposición de pago.",
                },
                etiqueta: {
                  type: "string",
                  enum: ["Crítico", "Bajo", "Regular", "Bueno", "Excelente"],
                  description: "Etiqueta corta correspondiente a la calificación.",
                },
              },
              required: ["mensaje", "calificacion", "etiqueta"],
              additionalProperties: false,
            },
          },
        },
      });

      for await (const event of stream) {
        if (event.type === "response.output_text.delta") {
          rawJson += event.delta;
        } else if (event.type === "response.output_text.done" && !rawJson) {
          rawJson = event.text;
        }
      }
    } catch (err) {
      if (err instanceof GatewayError) {
        console.error("[AI Gateway]", err.code, err.httpStatus, err.ids);
        if (err.httpStatus === 402) {
          throw new Error("No hay créditos de IA disponibles en este momento.");
        }
        if (err.httpStatus === 429) {
          throw new Error("Demasiadas solicitudes de IA. Intenta de nuevo en unos segundos.");
        }
        throw new Error("No se pudo generar el mensaje con IA. Intenta de nuevo.");
      }
      throw err;
    }

    let parsed: { mensaje?: string; calificacion?: number; etiqueta?: string };
    try {
      parsed = JSON.parse(rawJson) as { mensaje?: string; calificacion?: number; etiqueta?: string };
    } catch {
      throw new Error("La respuesta de IA no tuvo el formato esperado. Intenta de nuevo.");
    }

    const mensajeGenerado = (parsed.mensaje ?? "").trim();
    const calificacion = Math.min(5, Math.max(1, Math.round(Number(parsed.calificacion) || 3)));
    const etiqueta = parsed.etiqueta || etiquetaDesdePromedio(calificacion);

    if (!mensajeGenerado) {
      throw new Error("La IA no devolvió un mensaje válido. Intenta de nuevo.");
    }

    const { data: inserted, error: insertError } = await context.supabase
      .from("comentarios_cobro")
      .insert({
        cliente_id: data.clienteId,
        prestamo_id: data.prestamoId,
        cobrador_id: context.userId,
        situacion: data.situacion,
        mensaje_generado: mensajeGenerado,
        calificacion,
        etiqueta_calificacion: etiqueta,
      })
      .select("id, created_at")
      .single();

    if (insertError || !inserted) {
      throw new Error(insertError?.message ?? "No se pudo guardar el comentario.");
    }

    const { data: allComments } = await context.supabase
      .from("comentarios_cobro")
      .select("calificacion")
      .eq("cliente_id", data.clienteId);

    const ratings = (allComments ?? []).map((c) => c.calificacion);
    const totalComentarios = ratings.length || 1;
    const sum = ratings.reduce((acc, v) => acc + v, 0) || calificacion;
    const promedio = Math.round((sum / totalComentarios) * 10) / 10;

    return {
      id: inserted.id,
      situacion: data.situacion,
      mensajeGenerado,
      calificacion,
      etiqueta,
      promedio,
      totalComentarios,
      createdAt: inserted.created_at,
    };
  });