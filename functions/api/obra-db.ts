// dados do checklist: GET aberto (tudo de uma vez); PUT/DELETE só com o Admin Granda
import { Env, semBanco, avisoBanco, negado } from "../_lib/auth";
import { adminObra, semeia } from "../_lib/obra";
const ITEM = /^(belmira|helio|starbucks)-\d{1,3}$/, FOTO = /^[0-9a-f-]{36}$/, ARQ = /^obra-[0-9a-f-]{36}$/;
const data = (x: unknown) => typeof x === "string" && !isNaN(Date.parse(x)) ? new Date(x).toISOString() : new Date().toISOString();
const ruim = () => Response.json({ erro: "dados inválidos" }, { status: 400 });
export const onRequest: PagesFunction<Env> = async ({ request: req, env }) => {
  if (semBanco(env)) return avisoBanco();
  if (req.method === "GET") {
    await semeia(env);
    const { results } = await env.DB.prepare("SELECT k, col, v FROM docs WHERE col IN ('obra_situacao','obra_obs','obra_fotos') ORDER BY k").all<{ k: string; col: string; v: string }>();
    const r: Record<string, { id: string; data: unknown }[]> = { situacao: [], obs: [], fotos: [] };
    for (const d of results || []) r[d.col.slice(5)].push({ id: d.k.slice(d.col.length + 1), data: JSON.parse(d.v) });
    return Response.json(r, { headers: { "cache-control": "no-store" } });
  }
  if (!(await adminObra(req, env))) return negado();
  const [col, id, sobra] = (new URL(req.url).searchParams.get("doc") || "").split("/");
  if (sobra !== undefined || !id || !["situacao", "obs", "fotos"].includes(col) || !(col === "fotos" ? FOTO : ITEM).test(id)) return ruim();
  const k = `obra_${col}/${id}`;
  if (req.method === "DELETE") { await env.DB.prepare("DELETE FROM docs WHERE k = ?").bind(k).run(); return Response.json({ ok: true }); }
  if (req.method !== "PUT") return new Response(null, { status: 405 });
  const j: any = await req.json().catch(() => null); if (!j || typeof j !== "object") return ruim();
  let v: unknown;
  if (col === "situacao") { if (!["ok", "pend", "and", "sem", "canc", "nada"].includes(j.v)) return ruim(); v = { v: j.v, em: data(j.em) }; }
  else if (col === "obs") { if (typeof j.t !== "string" || j.t.length > 4000) return ruim(); v = { t: j.t, em: data(j.em) }; }
  else { if (!ITEM.test(j.item) || !["foto", "ref"].includes(j.tipo) || !ARQ.test(j.id)) return ruim(); v = { item: j.item, tipo: j.tipo, id: j.id, em: data(j.em), ...(j.tirada ? { tirada: data(j.tirada) } : {}) }; }
  await env.DB.prepare("INSERT INTO docs (k,col,v) VALUES (?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, "obra_" + col, JSON.stringify(v)).run();
  return Response.json({ ok: true });
};
