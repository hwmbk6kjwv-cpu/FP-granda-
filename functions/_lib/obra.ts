// Checklist de obra (/obras/): leitura aberta para quem tem o link; só o Admin Granda (senha própria) altera.
import { Env, prepara } from "./auth";
const COOKIE = "granda_obra";
const te = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (s: string) => new Uint8Array(s.match(/../g)!.map((h) => parseInt(h, 16)));
const igual = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
// a senha é criada no próprio site; este repositório é público, então nenhum hash dela entra aqui
export async function hashObra(env: Env): Promise<string | null> {
  await prepara(env);
  const r = await env.DB.prepare("SELECT v FROM cfg WHERE k='senha_obra'").first<{ v: string }>();
  return (r && r.v) || null;
}
async function pbkdf2(senha: string, salt: string) {
  const k = await crypto.subtle.importKey("raw", te.encode(senha.slice(0, 200)), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unhex(salt), iterations: 100000 }, k, 256));
}
export async function senhaObraConfere(env: Env, senha: unknown) {
  const c = await hashObra(env); if (!c || !senha) return false;
  const [salt, h] = c.split(":"); return igual(await pbkdf2(String(senha), salt), h);
}
// trocar a senha muda o token e derruba as sessões abertas
export async function trocaSenhaObra(env: Env, nova: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  await env.DB.prepare("INSERT INTO cfg (k,v) VALUES ('senha_obra',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(salt + ":" + (await pbkdf2(nova, salt))).run();
}
// link de criação da senha: aqui fica só o SHA-256 de um código aleatório de 256 bits (não dá para voltar ao código)
const CONVITE = "d4e52d70f3dca99316c0537e9c653bc92a1af337545c68db87da8481ad39ae6b", CONVITE_ATE = Date.parse("2027-01-03T03:00:00Z");
export async function conviteVale(env: Env, c: unknown) {
  if (typeof c !== "string" || c.length !== 64 || Date.now() > CONVITE_ATE) return false;
  if (!igual(hex(await crypto.subtle.digest("SHA-256", te.encode(c))), CONVITE)) return false;
  await prepara(env);
  return !(await env.DB.prepare("SELECT 1 AS x FROM cfg WHERE k=?").bind("obra_convite:" + CONVITE).first());
}
export async function usaConvite(env: Env) { // só o primeiro uso grava a linha
  const r = await env.DB.prepare("INSERT INTO cfg (k,v) VALUES (?,'1') ON CONFLICT(k) DO NOTHING").bind("obra_convite:" + CONVITE).run();
  return r.meta.changes === 1;
}
// segredo aleatório do site: sem ele, quem adivinhasse o hash poderia forjar o cookie
async function tokenObra(env: Env) {
  const h = await hashObra(env);
  await env.DB.prepare("INSERT INTO cfg (k,v) VALUES ('obra_segredo',?) ON CONFLICT(k) DO NOTHING").bind(hex(crypto.getRandomValues(new Uint8Array(32)).buffer)).run();
  const s = (await env.DB.prepare("SELECT v FROM cfg WHERE k='obra_segredo'").first<{ v: string }>())!.v;
  const k = await crypto.subtle.importKey("raw", te.encode(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, te.encode("granda-obras-v1:" + h)));
}
export async function adminObra(req: Request, env: Env) {
  const c = (req.headers.get("cookie") || "").split(/;\s*/).find((x) => x.startsWith(COOKIE + "="));
  return !!c && !!(await hashObra(env)) && igual(c.slice(COOKIE.length + 1), await tokenObra(env));
}
export const cookieObra = async (env: Env, maxAge: number) => `${COOKIE}=${maxAge ? await tokenObra(env) : ""}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

// no máximo 8 senhas erradas a cada 15 minutos por endereço de internet
const JANELA = 15 * 60 * 1000, LIMITE = 8;
const chaveIp = (req: Request) => "obra_erro:" + (req.headers.get("cf-connecting-ip") || "local");
export async function bloqueado(req: Request, env: Env) {
  await prepara(env);
  const r = await env.DB.prepare("SELECT v FROM cfg WHERE k=?").bind(chaveIp(req)).first<{ v: string }>();
  if (!r) return false; const [n, t] = r.v.split("|").map(Number);
  return n >= LIMITE && Date.now() - t < JANELA;
}
export async function contaErro(req: Request, env: Env) {
  const k = chaveIp(req), r = await env.DB.prepare("SELECT v FROM cfg WHERE k=?").bind(k).first<{ v: string }>();
  const [n, t] = r ? r.v.split("|").map(Number) : [0, 0], novo = Date.now() - t >= JANELA;
  await env.DB.prepare("INSERT INTO cfg (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, novo ? `1|${Date.now()}` : `${n + 1}|${t}`).run();
}
export async function zeraErros(req: Request, env: Env) { await env.DB.prepare("DELETE FROM cfg WHERE k=?").bind(chaveIp(req)).run(); }

// marcações feitas na versão do Claude até 26/12/2026: entram uma única vez
const EM = "2026-12-26T23:27:00.000Z";
const SEMENTE = ["belmira-14", ...Array.from({ length: 20 }, (_, i) => `starbucks-${i + 1}`)];
export async function semeia(env: Env) {
  await prepara(env);
  if (await env.DB.prepare("SELECT 1 AS x FROM cfg WHERE k='obra_semente'").first()) return;
  await env.DB.batch([
    ...SEMENTE.map((id) => env.DB.prepare("INSERT INTO docs (k,col,v) VALUES (?,'obra_situacao',?) ON CONFLICT(k) DO NOTHING").bind("obra_situacao/" + id, JSON.stringify({ v: "ok", em: EM }))),
    env.DB.prepare("INSERT INTO cfg (k,v) VALUES ('obra_semente','1') ON CONFLICT(k) DO NOTHING"),
  ]);
}
