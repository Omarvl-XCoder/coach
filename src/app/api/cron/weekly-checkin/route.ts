import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const resendKey = process.env.RESEND_API_KEY;
  const targetEmail = process.env.ALLOWED_USER_EMAIL;
  const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
    /\/$/,
    ""
  );

  if (!resendKey || !targetEmail) {
    return NextResponse.json(
      { error: "Faltan RESEND_API_KEY o ALLOWED_USER_EMAIL." },
      { status: 500 }
    );
  }

  try {
    const admin = createAdminClient();
    const { data: usersData, error: userErr } = await admin.auth.admin.listUsers();
    if (userErr) {
      return NextResponse.json({ error: userErr.message }, { status: 500 });
    }

    const user = usersData.users.find(
      (u) => u.email?.toLowerCase() === targetEmail.toLowerCase()
    );

    if (!user) {
      return NextResponse.json(
        { error: `Usuario ${targetEmail} no encontrado en Supabase Auth.` },
        { status: 404 }
      );
    }

    const since = new Date();
    since.setDate(since.getDate() - 7);
    const sinceIso = since.toISOString().slice(0, 10);

    const [{ data: profile }, { data: target }, { data: weekLogs }, { data: lastCheckin }] =
      await Promise.all([
        admin.from("profile").select("*").eq("user_id", user.id).maybeSingle(),
        admin
          .from("nutrition_targets")
          .select("*")
          .eq("user_id", user.id)
          .order("vigente_desde", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        admin
          .from("workout_logs")
          .select("fecha, ejercicio")
          .eq("user_id", user.id)
          .gte("fecha", sinceIso),
        admin
          .from("weekly_checkins")
          .select("semana, peso_promedio, adherencia_dieta_pct")
          .eq("user_id", user.id)
          .order("semana", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

    const diasMeta = profile?.dias_por_semana ?? 5;
    const fechasUnicas = new Set((weekLogs ?? []).map((l) => l.fecha));
    const sesionesCompletadas = fechasUnicas.size;
    const cumplimientoPct = Math.min(
      100,
      Math.round((sesionesCompletadas / Math.max(1, diasMeta)) * 100)
    );

    const siguienteObjetivo = profile
      ? `${profile.meta_medible} (meta: ${profile.fecha_meta})`
      : "Completa tu perfil en Coach para definir tu siguiente objetivo.";

    const checkinUrl = `${appUrl}/checkin`;
    const resend = new Resend(resendKey);

    const { data: emailData, error: emailErr } = await resend.emails.send({
      from: `Coach <${fromEmail}>`,
      to: [targetEmail],
      subject: "Coach — Tu resumen semanal y check-in de domingo",
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#0a0a0a; color:#f5f5f5; padding:24px; border-radius:12px; max-width:520px; margin:0 auto;">
          <p style="font-size:11px; letter-spacing:2px; text-transform:uppercase; color:#a3a3a3; margin:0 0 8px;">Resumen Semanal · Coach</p>
          <h1 style="font-size:22px; margin:0 0 16px; color:#ffffff;">Hora de tu check-in semanal</h1>

          <div style="background:#171717; border:1px solid #262626; border-radius:10px; padding:16px; margin-bottom:16px;">
            <p style="margin:0 0 8px; font-size:14px;"><strong>Sesiones completadas (7 días):</strong> ${sesionesCompletadas} de ${diasMeta}</p>
            <p style="margin:0 0 8px; font-size:14px;"><strong>Cumplimiento del plan:</strong> ${cumplimientoPct}%</p>
            ${
              target
                ? `<p style="margin:0 0 8px; font-size:14px;"><strong>Objetivo diario actual:</strong> ${target.calorias} kcal (${target.proteina_g}g P / ${target.carbohidratos_g}g C / ${target.grasa_g}g G)</p>`
                : ""
            }
            ${
              lastCheckin
                ? `<p style="margin:0 0 8px; font-size:14px;"><strong>Último peso registrado:</strong> ${lastCheckin.peso_promedio} kg (adherencia ${lastCheckin.adherencia_dieta_pct}%)</p>`
                : ""
            }
            <p style="margin:0; font-size:14px;"><strong>Siguiente objetivo:</strong> ${siguienteObjetivo}</p>
          </div>

          <a href="${checkinUrl}" style="display:inline-block; background:#ffffff; color:#000000; text-decoration:none; font-weight:600; padding:12px 20px; border-radius:10px; font-size:14px;">
            Registrar check-in ahora →
          </a>

          <p style="font-size:12px; color:#737373; margin-top:18px;">
            Si el botón no abre, entra directo a: ${checkinUrl}
          </p>
        </div>
      `,
    });

    if (emailErr) {
      return NextResponse.json({ error: emailErr.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      email_id: emailData?.id,
      resumen: {
        sesionesCompletadas,
        diasMeta,
        cumplimientoPct,
        siguienteObjetivo,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error ejecutando cron.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}