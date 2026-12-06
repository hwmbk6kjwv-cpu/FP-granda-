// banco dos Retalhos: só a coleção "retalhos", com o acesso separado do setor
import { Env, prepara, semBanco, avisoBanco, negado } from "../_lib/auth";
import { autorizadoRet } from "../_lib/ret";
import { SEMENTE } from "../_lib/ret-semente";
const COL = "retalhos";
const idOk = (s: string | null) => !!s && /^[A-Za-z0-9_\-.]{1,120}$/.test(s);
export const onRequest: PagesFunction<Env> = async ({ request: req, env }) => {
  if (semBanco(env)) return avisoBanco();
  if (!(await autorizadoRet(req, env))) return negado();
  await prepara(env);
  const u = new URL(req.url), id = u.searchParams.get("id");
  if (u.searchParams.get("importar") === "1" && req.method === "POST") {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM docs WHERE col = ?").bind(COL).first<{ n: number }>();
    if (n && n.n > 0) return Response.json({ erro: "o estoque já tem retalhos" }, { status: 409 });
    const st = SEMENTE.map((d) => env.DB.prepare("INSERT INTO docs (k,col,v) VALUES (?,?,?) ON CONFLICT(k) DO NOTHING").bind(COL + "/" + d.id, COL, JSON.stringify(d.data)));
    for (let i = 0; i < st.length; i += 50) await env.DB.batch(st.slice(i, i + 50));
    return Response.json({ ok: true, n: st.length });
  }
  if (!id && req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT k, v FROM docs WHERE col = ?").bind(COL).all<{ k: string; v: string }>();
    return Response.json((results || []).map((r) => ({ id: r.k.slice(COL.length + 1), data: JSON.parse(r.v) })).filter((d) => d.data != null));
  }
  if (!idOk(id)) return Response.json({ erro: "documento inválido" }, { status: 400 });
  const k = COL + "/" + id;
  if (req.method === "GET") { const r = await env.DB.prepare("SELECT v FROM docs WHERE k = ?").bind(k).first<{ v: string }>(); return Response.json({ data: r ? JSON.parse(r.v) : null }); }
  if (req.method === "PUT") {
    const txt = await req.text(); const j = JSON.parse(txt); if (!j || typeof j !== "object" || Array.isArray(j)) return Response.json({ erro: "dados inválidos" }, { status: 400 });
    await env.DB.prepare("INSERT INTO docs (k,col,v) VALUES (?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, COL, txt).run();
    return Response.json({ ok: true });
  }
  if (req.method === "PATCH") { // mescla campos (evita ler-e-gravar no navegador)
    const add = await req.json().catch(() => null); if (!add || typeof add !== "object") return Response.json({ erro: "dados inválidos" }, { status: 400 });
    const r = await env.DB.prepare("SELECT v FROM docs WHERE k = ?").bind(k).first<{ v: string }>(); if (!r) return Response.json({ erro: "não existe" }, { status: 404 });
    await env.DB.prepare("UPDATE docs SET v = ? WHERE k = ?").bind(JSON.stringify(Object.assign(JSON.parse(r.v), add)), k).run();
    return Response.json({ ok: true });
  }
  if (req.method === "DELETE") { await env.DB.prepare("DELETE FROM docs WHERE k = ?").bind(k).run(); return Response.json({ ok: true }); }
  return Response.json({ erro: "pedido inválido" }, { status: 400 });
};
