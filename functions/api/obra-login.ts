import { Env, semBanco, avisoBanco, senhaConfere, autorizado } from "../_lib/auth";
import { adminObra, hashObra, trocaSenhaObra, senhaObraConfere, cookieObra, bloqueado, contaErro, zeraErros } from "../_lib/obra";
const PRAZO = 60 * 60 * 24 * 180;
export const onRequest: PagesFunction<Env> = async ({ request: req, env }) => {
  if (semBanco(env)) return avisoBanco();
  if (req.method === "GET") { const ok = await adminObra(req, env); return Response.json({ ok, temSenha: !!(await hashObra(env)), granda: await autorizado(req, env) }, { headers: { "cache-control": "no-store", ...(ok ? { "set-cookie": await cookieObra(env, PRAZO) } : {}) } }); }
  if (req.method === "DELETE") return new Response(null, { status: 204, headers: { "set-cookie": await cookieObra(env, 0) } });
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const granda = await autorizado(req, env); // já entrou nas Fichas de Produção neste navegador
  if (!granda && (await bloqueado(req, env))) return Response.json({ ok: false, erro: "Muitas tentativas. Espere 15 minutos." }, { status: 429 });
  const b: any = await req.json().catch(() => ({}));
  // criar ou trocar a senha do Admin Granda: exige a senha da Granda ou já estar logado nas Fichas de Produção
  if (b?.nova !== undefined) {
    if (String(b.nova).length < 8) return Response.json({ ok: false, erro: "A nova senha precisa de pelo menos 8 caracteres." }, { status: 400 });
    if (!granda && !(await senhaConfere(env, b.granda))) { await contaErro(req, env); await new Promise((r) => setTimeout(r, 800)); return Response.json({ ok: false, erro: "O primeiro campo não confere. Ele pede a senha que abre as Fichas de Produção, não a do checklist." }, { status: 401 }); }
    await trocaSenhaObra(env, String(b.nova)); await zeraErros(req, env);
    return Response.json({ ok: true }, { headers: { "set-cookie": await cookieObra(env, PRAZO) } });
  }
  if (!(await senhaObraConfere(env, b?.senha))) { await contaErro(req, env); await new Promise((r) => setTimeout(r, 800)); return Response.json({ ok: false, erro: "Senha incorreta." }, { status: 401 }); }
  await zeraErros(req, env);
  return Response.json({ ok: true }, { headers: { "set-cookie": await cookieObra(env, PRAZO) } });
};
