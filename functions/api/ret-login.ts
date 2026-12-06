import { Env, semBanco, avisoBanco, autorizado, cookie, token } from "../_lib/auth";
import { autorizadoRet, senhaRetConfere, senhaConfere, trocaSenhaRet, cookieRet, hashRet } from "../_lib/ret";
const MES = 60 * 60 * 24 * 30;
export const onRequest: PagesFunction<Env> = async ({ request: req, env }) => {
  if (semBanco(env)) return avisoBanco();
  if (req.method === "GET") {
    const ok = await autorizadoRet(req, env);
    return Response.json({ ok, temSenha: !!(await hashRet(env)), admin: await autorizado(req, env) }, { status: ok ? 200 : 401 });
  }
  if (req.method === "DELETE") return new Response(null, { status: 204, headers: { "set-cookie": await cookieRet(env, 0) } });
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const b: any = await req.json().catch(() => ({}));
  // criar/trocar a senha do setor: exige a senha da Granda (administrador)
  if (b.nova !== undefined) {
    if (!(await senhaConfere(env, b.admin))) { await new Promise((r) => setTimeout(r, 800)); return Response.json({ ok: false, erro: "senha da Granda incorreta" }, { status: 401 }); }
    if (String(b.nova).length < 4) return Response.json({ ok: false, erro: "a senha do setor precisa de pelo menos 4 caracteres" }, { status: 400 });
    await trocaSenhaRet(env, String(b.nova));
    return Response.json({ ok: true }, { headers: { "set-cookie": await cookieRet(env, MES) } });
  }
  if (await senhaRetConfere(env, b.senha)) return Response.json({ ok: true }, { headers: { "set-cookie": await cookieRet(env, MES) } });
  if (await senhaConfere(env, b.senha)) { // senha da Granda: entra como administrador (vale também nas Fichas de Produção)
    const h = new Headers(); h.append("set-cookie", cookie(await token(env), MES));
    return Response.json({ ok: true, admin: true, temSenha: !!(await hashRet(env)) }, { headers: h });
  }
  await new Promise((r) => setTimeout(r, 800));
  return Response.json({ ok: false, erro: "senha incorreta" }, { status: 401 });
};
