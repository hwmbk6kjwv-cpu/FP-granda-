// liga a página do checklist ao servidor do site (mesma interface que a versão do Claude usava)
(() => {
  const erro = (s) => Object.assign(new Error('servidor ' + s), { status: s, code: s === 401 ? 'sessao' : 'unavailable' });
  const pede = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw erro(r.status); return r.status === 204 ? null : r.json(); };
  // fotos e gravações: até 4 tentativas, com limite de tempo em cada uma
  const insiste = async (u, o, aviso, limite = 20000) => {
    for (let i = 0; ; i++) {
      const c = new AbortController(), t = setTimeout(() => c.abort(), limite);
      try { return await pede(u, { ...o, signal: c.signal }); }
      catch (e) { if (i === 3 || (e.status && e.status < 500 && e.status !== 429)) throw e; aviso?.(); await new Promise((r) => setTimeout(r, 1500 * (i + 1))); }
      finally { clearTimeout(t); }
    }
  };
  const ouvintes = [], dados = {}, texto = {};
  let vez = 0;
  const avisa = (c) => ouvintes.filter((o) => o.c === c).forEach((o) => o.f({ docs: dados[c].map((d) => ({ id: d.id, exists: true, data: () => d.data })), metadata: { fromCache: false } }));
  const poe = (c, ds) => { const t = JSON.stringify(ds); if (texto[c] === t) return; texto[c] = t; dados[c] = ds; avisa(c); };
  async function busca() { const v = vez; try { const r = await pede('/api/obra-db', { cache: 'no-store' }); if (v === vez) for (const c of ['situacao', 'obs', 'fotos']) poe(c, r[c]); } catch {} }
  const troca = (c, id, d) => { vez++; if (dados[c]) poe(c, [...dados[c].filter((x) => x.id !== id), ...(d ? [{ id, data: d }] : [])]); };
  const doc = (p) => { const [c, id] = p.split('/'), u = '/api/obra-db?doc=' + encodeURIComponent(p); return {
    set: async (d) => { vez++; await insiste(u, { method: 'PUT', body: JSON.stringify(d) }); troca(c, id, d); },
    delete: async () => { vez++; await insiste(u, { method: 'DELETE' }); troca(c, id, null); } }; };
  const db = { doc, collection: (c) => ({ onSnapshot: (f) => { ouvintes.push({ c, f }); if (dados[c]) avisa(c); }, add: (d) => doc(c + '/' + crypto.randomUUID()).set(d) }) };
  const assets = { upload: (b, aviso) => insiste('/api/obra-foto', { method: 'POST', body: b }, aviso, 90000), delete: (id) => pede('/api/obra-foto?id=' + id, { method: 'DELETE' }) };
  const user = { canEdit: async () => (await pede('/api/obra-login', { cache: 'no-store' })).ok };
  window.claude = { use: async (n) => ({ db, assets, user })[n] || null };
  window.obraEntrar = async (dados) => { const r = await fetch('/api/obra-login', { method: 'POST', body: JSON.stringify(dados) }); return r.json(); };
  window.obraAcesso = () => pede('/api/obra-login', { cache: 'no-store' });
  window.obraSair = () => fetch('/api/obra-login', { method: 'DELETE' }).catch(() => {});
  busca(); setInterval(() => { if (!document.hidden) busca(); }, 15000);
  addEventListener('pageshow', (e) => { if (e.persisted) busca(); }); addEventListener('online', busca);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) busca(); });
})();
