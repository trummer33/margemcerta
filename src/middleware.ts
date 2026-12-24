import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isProtectedPage } from '@/lib/auth/routes';

export async function middleware(request: NextRequest) {
  if (!isProtectedPage(request.nextUrl.pathname)) return NextResponse.next();
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // Keep the existing offline development mode, never a production fallback.
  if (!url && !key && process.env.NODE_ENV === 'development' && process.env.VERCEL_ENV !== 'production' && process.env.VERCEL_ENV !== 'preview') return response;
  const noCache = (result: NextResponse) => {
    result.headers.set('Cache-Control', 'private, no-store, max-age=0');
    return result;
  };
  if (url && key) {
    try {
      const supabase = createServerClient(url,key,{
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll(cookiesToSet: { name:string; value:string; options:CookieOptions }[]) {
            cookiesToSet.forEach(({name,value}) => request.cookies.set(name,value));
            const previous = response.cookies.getAll();
            response = NextResponse.next({request});
            previous.forEach(cookie => response.cookies.set(cookie));
            cookiesToSet.forEach(({name,value,options}) => response.cookies.set(name,value,options));
          },
        },
      });
      const {data:{user},error} = await supabase.auth.getUser();
      if (!error && user && !user.is_anonymous) return noCache(response);
    } catch { /* fail closed */ }
  }
  const login = request.nextUrl.clone();
  login.pathname = '/entrar';
  login.search = '';
  login.searchParams.set('next',request.nextUrl.pathname + request.nextUrl.search);
  const redirect = NextResponse.redirect(login);
  response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
  return noCache(redirect);
}
export const config = { matcher: [
  '/dashboard/:path*','/produtos/:path*','/simulador/:path*','/auditoria/:path*',
  '/configuracoes/:path*','/pro/:path*','/multiloja/:path*','/admin/:path*',
] };
