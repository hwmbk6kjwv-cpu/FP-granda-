import { Env, semBanco, avisoBanco } from "../_lib/auth";
import { adminObra, conviteVale, usaConvite, hashObra, trocaSenhaObra, senhaObraConfere, cookieObra, bloqueado, contaErro, zeraErros } from "../_lib/obra";
const PRAZO = 60 * 60 * 24 * 180;
export const onRequest: PagesFunction<Env> = async ({ request: req, env }) => {
  if (semBanco(env)) return avisoBanco();
  if (req.method === "GET") { const ok = await adminObra(req, env); return Response.json({ ok, temSenha: !!(await hashObra(env)) }, { headers: { "cache-control": "no-store", ...(ok ? { "set-cookie": await cookieObra(env, PRAZO) } : {}) } }); }
  if (req.method === "DELETE") return new Response(null, { status: 204, headers: { "set-cookie": await cookieObra(env, 0) } });
  if (req.method !== "POST") return new Response(null, { status: 405 });
  if (await bloqueado(req, env)) return Response.json({ ok: false, erro: "Muitas tentativas. Espere 15 minutos." }, { status: 429 });
  const b: any = await req.json().catch(() => ({}));
  // criar a senha: link de uso único. Trocar: só quem já está logado como Admin. Nada disso depende das Fichas de Produção.
  if (b?.nova !== undefined) {
    const admin = await adminObra(req, env);
    if (!admin && !(await conviteVale(env, b.convite))) { await contaErro(req, env); return Response.json({ ok: false, erro: "Este link de criação já foi usado ou não vale mais." }, { status: 401 }); }
    if (String(b.nova).length < 8) return Response.json({ ok: false, erro: "A senha precisa de pelo menos 8 caracteres." }, { status: 400 });
    if (!admin && !(await usaConvite(env))) return Response.json({ ok: false, erro: "Este link de criação já foi usado." }, { status: 401 });
    await trocaSenhaObra(env, String(b.nova)); await zeraErros(req, env);
    return Response.json({ ok: true }, { headers: { "set-cookie": await cookieObra(env, PRAZO) } });
  }
  if (!(await senhaObraConfere(env, b?.senha))) { await contaErro(req, env); await new Promise((r) => setTimeout(r, 800)); return Response.json({ ok: false, erro: "Senha incorreta." }, { status: 401 }); }
  await zeraErros(req, env);
  return Response.json({ ok: true }, { headers: { "set-cookie": await cookieObra(env, PRAZO) } });
};
