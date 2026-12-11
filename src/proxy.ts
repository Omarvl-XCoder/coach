import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isLoginRoute = pathname.startsWith("/login");
  const isCronRoute = pathname.startsWith("/api/cron/");
  // Webhook de Apple Salud: se autentica con HEALTH_INGEST_TOKEN dentro de la ruta
  const isHealthIngestRoute = pathname.startsWith("/api/health/ingest");

  if (isCronRoute || isHealthIngestRoute) {
    return response;
  }

  const allowedEmail = process.env.ALLOWED_USER_EMAIL?.toLowerCase();

  if (!user && !isLoginRoute) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (user && allowedEmail && user.email?.toLowerCase() !== allowedEmail) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      new URL("/login?error=unauthorized", request.url)
    );
  }

  if (user && isLoginRoute) {
    return NextResponse.redirect(new URL("/hoy", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/health/ingest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};