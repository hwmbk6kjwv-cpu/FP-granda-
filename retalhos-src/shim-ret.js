/* ===== Retalhos online: banco e downloads pelo servidor do site, com acesso separado do Setor de Cortes ===== */
(function(){
  const api=async(p,o)=>{const r=await fetch(p,Object.assign({credentials:'same-origin'},o||{}));if(r.status===401){tela('entrar');throw Object.assign(new Error('sessão expirada'),{code:'not_granted'})}
    if(!r.ok){let t='';try{t=(await r.json()).erro}catch(e){}throw Object.assign(new Error(t||('erro '+r.status)),{code:'http_'+r.status})}return r};
  let logado;const pronto=new Promise(res=>{logado=res});
  const css='position:fixed;inset:0;z-index:9999;background:#1a409d;display:flex;align-items:center;justify-content:center;padding:20px;font-family:Inter,system-ui,sans-serif';
  const inp='width:100%;box-sizing:border-box;padding:12px;border:1px solid #ccd;border-radius:10px;font-size:16px;margin-top:10px';
  const btn='width:100%;margin-top:12px;padding:13px;border:0;border-radius:10px;background:#e6007e;color:#fff;font-weight:700;font-size:16px';
  function tela(modo){let d=document.getElementById('grLogin');if(d)d.remove();d=document.createElement('div');d.id='grLogin';
    const criar=modo==='criar',trocar=modo==='trocar';
    d.innerHTML=`<div style="${css}"><form style="background:#fff;border-radius:16px;padding:26px 22px;width:100%;max-width:370px;box-shadow:0 10px 40px #0004">
      <img src="setor.svg" alt="Setor de Cortes Granda" style="height:64px;display:block;margin:0 auto 14px">
      <div style="font-weight:700;font-size:18px;text-align:center;margin-bottom:4px">${criar?'Criar senha do Setor de Cortes':trocar?'Trocar senha do Setor de Cortes':'Retalhos de chapa'}</div>
      <div style="color:#666;font-size:13px;text-align:center;margin-bottom:6px">${criar||trocar?'Precisa da senha da Granda (administrador). A senha nova é a que a equipe do setor vai usar.':'Digite a senha do Setor de Cortes'}</div>
      ${criar||trocar?`<input type="password" name="a" placeholder="Senha da Granda" autocomplete="current-password" style="${inp}"><input type="password" name="n" placeholder="Nova senha do setor" autocomplete="new-password" style="${inp}">`
        :`<input type="password" name="s" placeholder="Senha" autocomplete="current-password" style="${inp}">`}
      <button style="${btn}">${criar||trocar?'Salvar senha':'Entrar'}</button>
      ${criar||trocar?'<button type="button" class="x" style="width:100%;margin-top:8px;padding:11px;border:1px solid #ccd;border-radius:10px;background:#fff;font-size:15px">Agora não</button>':''}
      <div class="m" style="color:#c92a2a;font-size:13px;text-align:center;margin-top:10px"></div></form></div>`;
    document.body.appendChild(d);const f=d.querySelector('form'),m=f.querySelector('.m');(f.s||f.a).focus();
    const x=f.querySelector('.x');if(x)x.onclick=()=>{d.remove();logado()};
    f.onsubmit=async e=>{e.preventDefault();m.style.color='#666';m.textContent='Aguarde…';
      const body=criar||trocar?{admin:f.a.value,nova:f.n.value}:{senha:f.s.value};
      const r=await fetch('/api/ret-login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const j=await r.json().catch(()=>({}));
      m.style.color='#c92a2a';if(!r.ok){m.textContent=j.erro||'Senha incorreta.';return}
      if(criar||trocar){m.style.color='#0a7a3d';m.textContent='Senha do setor salva.';setTimeout(()=>{d.remove();logado()},900);return}
      if(j.admin&&!j.temSenha){tela('criar');return}
      location.reload()}}
  window.addEventListener('DOMContentLoaded',async()=>{try{const r=await fetch('/api/ret-login');const j=await r.json().catch(()=>({}));
    if(r.ok){if(j.admin&&!j.temSenha)tela('criar');else logado()}else tela('entrar')}catch(e){tela('entrar')}});
  // ---------- banco ----------
  const ouvintes=new Set();const atualizaTodos=()=>ouvintes.forEach(f=>f());
  const snap=(id,data)=>({id,exists:data!=null,data:()=>data});
  function colRef(name){if(name!=='retalhos')throw new Error('coleção não permitida');return{doc:id=>docRef(id),
    onSnapshot(cb,err){let last='';const tick=async()=>{try{const r=await api('/api/ret-db');const raw=await r.text();if(raw!==last){last=raw;cb({docs:JSON.parse(raw).map(x=>snap(x.id,x.data)),metadata:{fromCache:false}})}}catch(e){err&&e.code!=='not_granted'&&err(e)}};
      ouvintes.add(tick);tick();const h=setInterval(()=>{if(!document.hidden)tick()},8000);return()=>{clearInterval(h);ouvintes.delete(tick)}}}}
  function docRef(id){const u='/api/ret-db?id='+encodeURIComponent(id);return{id,
    async get(){const j=await (await api(u)).json();return snap(id,j.data)},
    async set(data){await api(u,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(data)});atualizaTodos()},
    async update(data){await api(u,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify(data)});atualizaTodos()},
    async delete(){await api(u,{method:'DELETE'});atualizaTodos()}}}
  const db={collection:colRef};
  // ---------- downloads ----------
  const downloads={async save({filename,data}){const blob=data instanceof Blob?data:new Blob([data]);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename||'arquivo';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(url);a.remove()},4000);return{status:'saved'}}};
  const NS={db,downloads};
  window.claude={use:async n=>{await pronto;return NS[n]||null}};
  window.GRANDA_RET={
    async importar(){await api('/api/ret-db?importar=1',{method:'POST'});atualizaTodos()},
    async sair(){await fetch('/api/ret-login',{method:'DELETE'});location.reload()},
    senha(){tela('trocar')}};
})();
