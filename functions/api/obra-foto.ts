// fotos do checklist no KV, com prefixo próprio: os arquivos das Fichas de Produção não saem por aqui
import { Env, semBanco, avisoBanco, negado } from "../_lib/auth";
import { adminObra } from "../_lib/obra";
const ID = /^obra-[0-9a-f-]{36}$/;
export const onRequest: PagesFunction<Env> = async ({ request: req, env }) => {
  if (semBanco(env)) return avisoBanco();
  const id = new URL(req.url).searchParams.get("id") || "";
  if (req.method === "GET") {
    if (!ID.test(id)) return new Response("não encontrado", { status: 404 });
    const f = await env.ARQ.get(id, "arrayBuffer");
    if (!f) return new Response("não encontrado", { status: 404, headers: { "cache-control": "no-store" } });
    return new Response(f, { headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff", "cache-control": "public, max-age=31536000, immutable" } });
  }
  if (!(await adminObra(req, env))) return negado();
  if (req.method === "DELETE") { if (ID.test(id)) await env.ARQ.delete(id); return Response.json({ ok: true }); }
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const b = await req.arrayBuffer(), m = new Uint8Array(b.slice(0, 3));
  if (b.byteLength > 10 * 1024 * 1024) return Response.json({ erro: "foto maior que 10 MB" }, { status: 413 });
  if (m[0] !== 0xff || m[1] !== 0xd8 || m[2] !== 0xff) return Response.json({ erro: "envie uma foto em JPG" }, { status: 400 });
  const novo = "obra-" + crypto.randomUUID();
  await env.ARQ.put(novo, b, { metadata: { tipo: "image/jpeg", tamanho: b.byteLength, criado: Date.now() } });
  return Response.json({ id: novo });
};
