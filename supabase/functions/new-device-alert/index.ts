import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { escapeHtml } from "../_shared/template.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { logger } from "../_shared/logger.ts";
import {
  buildErrorBody,
  ERROR_CODES,
  errorResponse,
  jsonResponse,
  parseJsonBody,
  resolveContractVersion,
  validateContract,
} from "../_shared/contract.ts";
import { getSchema } from "../_shared/schemas.ts";
import { trackContractUsage } from "../_shared/telemetry.ts";
import { authorizeCaller } from "./authorize.ts";
import { clientIpFrom } from "./client-ip.ts";
import { resolveResendKey } from "../_shared/resend-key.ts";

import { corsFor } from "../_shared/cors.ts";
import { contractSchemaResponse } from "../_shared/describe.ts";

interface NewDeviceAlertRequest {
  userId: string;
  userEmail: string;
  deviceFingerprint: string;
  /** Ignorado: o IP vem da requisicao (`clientIpFrom`). Mantido opcional para compatibilidade. */
  ipAddress?: string;
  userAgent: string;
  browser?: string;
  os?: string;
  locationCity?: string;
  locationCountry?: string;
}

/** Remetente da conta de teste do Resend: so entrega ao dono da conta. */
const REMETENTE_DE_TESTE = /@resend\.dev\b/i;

type Remetente = { ok: true; from: string } | { ok: false; motivo: "ausente" | "endereco_de_teste" };

/**
 * Remetente do e-mail de alerta: `EMAIL_FROM` no dominio oficial.
 *
 * Tarefa do coordenador (15/12): o `@resend.dev` entrega so ao dono da conta,
 * entao endereco de teste nunca e remetente valido — nem como fallback quando a
 * variavel falta. Sem configuracao boa o alerta falha de forma visivel.
 */
function resolveRemetente(valor: string | undefined): Remetente {
  const from = valor?.trim();
  if (!from) return { ok: false, motivo: "ausente" };
  if (REMETENTE_DE_TESTE.test(from)) return { ok: false, motivo: "endereco_de_teste" };
  return { ok: true, from };
}

const MENSAGEM_SEM_REMETENTE =
  "Remetente de e-mail nao configurado (EMAIL_FROM no dominio oficial): envio bloqueado.";
const handler = async (req: Request): Promise<Response> => {
  const contractRes = contractSchemaResponse(req, "new-device-alert");
  if (contractRes) return contractRes;
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsFor(req) });
  }

  try {
    const version = resolveContractVersion(req);
    trackContractUsage("new-device-alert", version);
    const parsedBody = await parseJsonBody(req, version);
    if (!parsedBody.ok) {
      return errorResponse(parsedBody, corsFor(req));
    }

    const validation = validateContract(
      getSchema("new-device-alert", version),
      parsedBody.value,
      version,
    );
    if (!validation.ok) {
      return errorResponse(validation, corsFor(req));
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    // Sem a chave do Resend o cliente lancava no construtor e TODA requisicao
    // (inclusive a invalida) virava 500 generico. A ausencia precisa ser
    // declarada: o alerta existe justamente para avisar login desconhecido.
    // A chave pode estar no secret da edge ou no cofre `edge_secrets`
    // (`20261229100000_edge_secrets_resend.sql`). Sem nenhuma das duas o alerta
    // avisa 503 em vez de sumir.
    const resendKey = await resolveResendKey(
      () => Deno.env.get("RESEND_API_KEY"),
      async () => {
        const { data, error } = await supabase.rpc("edge_secret", { p_name: "RESEND_API_KEY" });
        if (error) {
          logger.error("cofre edge_secrets indisponivel ao buscar RESEND_API_KEY", { error: error.message });
          return null;
        }
        return (data as string | null) ?? null;
      },
    );
    if (!resendKey) {
      logger.error(
        "RESEND_API_KEY ausente: alerta de novo dispositivo nao pode ser enviado por e-mail",
      );
      return jsonResponse(
        {
          error: "Servico de e-mail nao configurado",
          code: "email_service_unavailable",
          version,
        },
        503,
        corsFor(req),
        version,
      );
    }
    const remetente = resolveRemetente(Deno.env.get("EMAIL_FROM"));
    if (!remetente.ok) {
      logger.error(MENSAGEM_SEM_REMETENTE, { motivo: remetente.motivo });
      return jsonResponse(
        {
          error: MENSAGEM_SEM_REMETENTE,
          code: "email_service_unavailable",
          version,
        },
        503,
        corsFor(req),
        version,
      );
    }
    const resend = new Resend(resendKey);

    // userId/userEmail do corpo so valem se forem do dono do JWT (ver authorize.ts).
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabaseAuth = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const authResult = await supabaseAuth.auth.getUser();

    // O IP vem da requisicao, nunca do corpo: o navegador mandava `0.0.0.0`
    // fixo e qualquer chamador direto podia forjar a trilha de auditoria.
    const ipAddress = clientIpFrom(req);

    const {
      userId: bodyUserId,
      userEmail: bodyUserEmail,
      deviceFingerprint,
      userAgent,
      browser,
      os,
      locationCity,
      locationCountry,
    } = validation.data as {
      userId: string;
      userEmail: string;
      deviceFingerprint: string;
      userAgent: string;
      browser?: string | null;
      os?: string | null;
      locationCity?: string | null;
      locationCountry?: string | null;
    };

    const caller = authorizeCaller(bodyUserId, bodyUserEmail, authResult);
    if (!caller.ok) {
      // Etapa 35: o corpo de erro passou a carregar `x-contract-version`.
      return jsonResponse(
        buildErrorBody(
          caller.status === 403 ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
          caller.error,
          [],
          resolveContractVersion(req),
        ),
        caller.status,
        { "Content-Type": "application/json", ...corsFor(req) },
        resolveContractVersion(req),
      );
    }
    const userId = caller.userId;
    // O destino do e-mail vem do JWT, nunca do corpo.
    const userEmail = caller.email ?? bodyUserEmail;

    logger.log(
      `Checking device for user ${userId}, fingerprint: ${deviceFingerprint}`,
    );

    // Check if device is known
    const { data: isKnown } = await supabase.rpc("is_known_device", {
      _user_id: userId,
      _fingerprint: deviceFingerprint,
    });

    if (isKnown) {
      logger.log("Device is known, updating last seen");

      // Update last seen
      await supabase
        .from("user_devices")
        .update({
          last_seen_at: new Date().toISOString(),
          ip_address: ipAddress,
        })
        .eq("user_id", userId)
        .eq("device_fingerprint", deviceFingerprint);

      return new Response(
        JSON.stringify({ message: "Device is known", isNewDevice: false }),
        {
          status: 200,
          headers: { "Content-Type": "application/json", ...corsFor(req) },
        },
      );
    }

    logger.log("New device detected, registering and sending alert");

    // Register new device
    const { data: newDevice, error: deviceError } = await supabase
      .from("user_devices")
      .insert({
        user_id: userId,
        device_fingerprint: deviceFingerprint,
        ip_address: ipAddress,
        user_agent: userAgent,
        browser: browser || "Unknown",
        os: os || "Unknown",
        location_city: locationCity,
        location_country: locationCountry,
        is_trusted: false,
      })
      .select()
      .single();

    if (deviceError) {
      logger.error("Error registering device:", deviceError);
      throw deviceError;
    }

    // Create alert record
    const { error: alertError } = await supabase.from("new_device_alerts")
      .insert({
        user_id: userId,
        device_id: newDevice.id,
        ip_address: ipAddress,
        user_agent: userAgent,
        email_sent: false,
      });

    if (alertError) {
      logger.error("Error creating alert record:", alertError);
    }

    // Send email notification
    const loginTime = new Date().toLocaleString("pt-BR", {
      timeZone: "America/Sao_Paulo",
      dateStyle: "full",
      timeStyle: "short",
    });

    const locationInfo = locationCity && locationCountry
      ? `${locationCity}, ${locationCountry}`
      : "Localização desconhecida";

    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f5f5; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: white; padding: 30px; text-align: center; }
          .header h1 { margin: 0; font-size: 24px; }
          .content { padding: 30px; }
          .alert-box { background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 20px; margin-bottom: 20px; }
          .alert-box h2 { color: #dc2626; margin: 0 0 10px 0; font-size: 18px; }
          .device-info { background: #f9fafb; border-radius: 8px; padding: 20px; margin: 20px 0; }
          .device-info table { width: 100%; border-collapse: collapse; }
          .device-info td { padding: 8px 0; border-bottom: 1px solid #e5e7eb; }
          .device-info td:first-child { color: #6b7280; width: 140px; }
          .device-info td:last-child { color: #111827; font-weight: 500; }
          .device-info tr:last-child td { border-bottom: none; }
          .cta { text-align: center; margin: 30px 0; }
          .cta a { display: inline-block; background: #dc2626; color: white; text-decoration: none; padding: 12px 30px; border-radius: 8px; font-weight: 600; }
          .footer { background: #f9fafb; padding: 20px 30px; text-align: center; color: #6b7280; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🔐 Alerta de Segurança</h1>
          </div>
          <div class="content">
            <div class="alert-box">
              <h2>⚠️ Novo dispositivo detectado</h2>
              <p>Detectamos um login na sua conta a partir de um dispositivo que não reconhecemos.</p>
            </div>
            
            <p>Se foi você, pode ignorar este email. Caso contrário, recomendamos que altere sua senha imediatamente.</p>
            
            <div class="device-info">
              <table>
                <tr>
                  <td>📅 Data/Hora:</td>
                  <td>${escapeHtml(loginTime)}</td>
                </tr>
                <tr>
                  <td>🌐 Navegador:</td>
                  <td>${escapeHtml(browser) || "Desconhecido"}</td>
                </tr>
                <tr>
                  <td>💻 Sistema:</td>
                  <td>${escapeHtml(os) || "Desconhecido"}</td>
                </tr>
                <tr>
                  <td>📍 Localização:</td>
                  <td>${escapeHtml(locationInfo)}</td>
                </tr>
                <tr>
                  <td>🔢 Endereço IP:</td>
                  <td>${escapeHtml(ipAddress) || "Desconhecido"}</td>
                </tr>
              </table>
            </div>
            
            <div class="cta">
              <a href="#">Verificar Atividade da Conta</a>
            </div>
            
            <p style="color: #6b7280; font-size: 14px;">
              Dica: Ative a autenticação em dois fatores (MFA) para aumentar a segurança da sua conta.
            </p>
          </div>
          <div class="footer">
            <p>Este é um email automático de segurança. Por favor, não responda.</p>
            <p>© ${new Date().getFullYear()} Lalamove Guardian</p>
          </div>
        </div>
      </body>
      </html>
    `;

    let emailEnviado = false;
    let avisoEmail: string | undefined;
    try {
      const emailResponse = await resend.emails.send({
        from: remetente.from,
        to: [userEmail],
        subject: "🔐 Alerta: Novo dispositivo detectado na sua conta",
        html: emailHtml,
      });

      // O SDK devolve `error` em vez de lancar: sem checar, falha virava sucesso.
      if (emailResponse?.error) {
        throw new Error(emailResponse.error.message ?? "Resend recusou o envio");
      }
      logger.log("Email sent successfully:", emailResponse);
      emailEnviado = true;

      // Update alert record
      await supabase
        .from("new_device_alerts")
        .update({ email_sent: true, sent_at: new Date().toISOString() })
        .eq("device_id", newDevice.id);
    } catch (emailError) {
      // Dispositivo e evento sao gravados mesmo assim; a resposta diz que o
      // e-mail nao saiu em vez de anunciar "alert sent".
      avisoEmail = emailError instanceof Error ? emailError.message : String(emailError);
      logger.error("Error sending email:", emailError);
    }

    // Log auth event
    await supabase.from("auth_logs").insert({
      user_id: userId,
      event_type: "new_device_login",
      ip_address: ipAddress,
      user_agent: userAgent,
      success: true,
      metadata: {
        device_id: newDevice.id,
        browser,
        os,
        location_city: locationCity,
        location_country: locationCountry,
      },
    });

    return new Response(
      JSON.stringify({
        message: emailEnviado
          ? "New device registered and alert sent"
          : "New device registered; email alert failed",
        isNewDevice: true,
        deviceId: newDevice.id,
        emailSent: emailEnviado,
        ...(avisoEmail ? { emailError: avisoEmail } : {}),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsFor(req) },
      },
    );
  } catch (error: any) {
    logger.error("Error in new-device-alert function:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsFor(req) },
      },
    );
  }
};

serve(handler);
