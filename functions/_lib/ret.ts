// Acesso separado do sistema de Retalhos (Setor de Cortes): senha própria, cookie próprio.
// A senha da Granda (Fichas de Produção) também entra, como administrador, e é ela que cria/troca a senha do setor.
import { Env, prepara, senhaConfere, autorizado } from "./auth";
const COOKIE = "granda_ret";
const te = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (s: string) => new Uint8Array(s.match(/../g)!.map((h) => parseInt(h, 16)));
const igual = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
async function pbkdf2(senha: string, salt: string) {
  const k = await crypto.subtle.importKey("raw", te.encode(senha), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unhex(salt), iterations: 100000 }, k, 256));
}
export async function hashRet(env: Env): Promise<string | null> {
  await prepara(env);
  const r = await env.DB.prepare("SELECT v FROM cfg WHERE k='senha_ret'").first<{ v: string }>();
  return (r && r.v) || null;
}
export async function senhaRetConfere(env: Env, senha: string) {
  const h = await hashRet(env); if (!h) return false;
  const [salt, x] = h.split(":"); return igual(await pbkdf2(String(senha || ""), salt), x);
}
export async function trocaSenhaRet(env: Env, nova: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  await env.DB.prepare("INSERT INTO cfg (k,v) VALUES ('senha_ret',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(salt + ":" + (await pbkdf2(nova, salt))).run();
}
async function tokenRet(env: Env) {
  const base = (await hashRet(env)) || "sem-senha-setor";
  const k = await crypto.subtle.importKey("raw", te.encode(base), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, te.encode("granda-retalhos-v1")));
}
export async function autorizadoRet(req: Request, env: Env) {
  if (await autorizado(req, env)) return true; // quem entra nas Fichas de Produção também acessa os retalhos
  const c = (req.headers.get("cookie") || "").split(/;\s*/).find((x) => x.startsWith(COOKIE + "="));
  if (!c || !(await hashRet(env))) return false;
  return igual(c.slice(COOKIE.length + 1), await tokenRet(env));
}
export const cookieRet = async (env: Env, maxAge: number) => `${COOKIE}=${maxAge ? await tokenRet(env) : ""}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
export { senhaConfere };
