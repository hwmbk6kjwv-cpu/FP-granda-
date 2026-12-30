// Rateio de Gastos (/rateio/): aberto para quem tem o link, sem senha. Não tem relação com as Fichas de Produção.
// Coleção "rateio_gastos" na tabela docs do D1.
import { Env, semBanco, avisoBanco, prepara } from "../_lib/auth";
const PESSOAS = ["guilherme", "alysson", "peterson", "adilson"];
const ID = /^[0-9a-f-]{36}$/, LIMITE = 5000;
const ruim = (erro = "dados inválidos") => Response.json({ erro }, { status: 400 });
export const onRequest: PagesFunction<Env> = async ({ request: req, env }) => {
  if (semBanco(env)) return avisoBanco();
  await prepara(env);
  if (req.method === "GET") {
    const { results } = await env.DB.prepare("SELECT k, v FROM docs WHERE col = 'rateio_gastos'").all<{ k: string; v: string }>();
    const gastos = (results || []).map((d) => ({ id: d.k.slice("rateio_gastos/".length), ...JSON.parse(d.v) }))
      .sort((a, b) => b.criadoEm - a.criadoEm);
    return Response.json({ gastos }, { headers: { "cache-control": "no-store" } });
  }
  if (req.method === "DELETE") {
    const id = new URL(req.url).searchParams.get("id") || "";
    if (!ID.test(id)) return ruim();
    await env.DB.prepare("DELETE FROM docs WHERE k = ?").bind("rateio_gastos/" + id).run();
    return Response.json({ ok: true });
  }
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const j: any = await req.json().catch(() => null);
  if (!j || typeof j !== "object") return ruim();
  const descricao = typeof j.descricao === "string" ? j.descricao.trim() : "";
  const para = Array.isArray(j.para) ? [...new Set(j.para)] : [];
  if (!PESSOAS.includes(j.quem)) return ruim("quem pagou não é válido");
  if (!Number.isInteger(j.valor) || j.valor <= 0 || j.valor > 100_000_000) return ruim("valor inválido");
  if (!descricao || descricao.length > 80) return ruim("descrição inválida");
  if (!para.length || !para.every((p) => PESSOAS.includes(p as string))) return ruim("escolha entre quem dividir");
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM docs WHERE col = 'rateio_gastos'").first<{ n: number }>();
  if ((n?.n || 0) >= LIMITE) return ruim("limite de gastos atingido");
  const id = crypto.randomUUID();
  const v = { quem: j.quem, valor: j.valor, descricao, para: PESSOAS.filter((p) => para.includes(p)), criadoEm: Date.now() };
  await env.DB.prepare("INSERT INTO docs (k,col,v) VALUES (?,'rateio_gastos',?)").bind("rateio_gastos/" + id, JSON.stringify(v)).run();
  return Response.json({ ok: true, id });
};
