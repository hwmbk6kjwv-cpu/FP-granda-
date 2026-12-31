// Resumo das observações em PDF (A4), feito no próprio aparelho. Recebe os dados prontos da página.
(() => {
  let lib;
  const carrega = () => lib ||= new Promise((ok, ruim) => { const s = document.createElement('script'); s.src = 'jspdf.umd.min.js'; s.onload = ok; s.onerror = () => { lib = null; s.remove(); ruim(new Error('pdf')); }; document.head.append(s); });
  const limpa = (s) => String(s ?? '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/•/g, '-').replace(/[^\n\x20-\x7e\xa0-\xff]/g, '').trim();
  async function figura(src, max) {
    const im = new Image(); im.src = src; await im.decode();
    const e = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * e)); c.height = Math.max(1, Math.round(im.naturalHeight * e));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    return { d: c.toDataURL('image/jpeg', 0.82), l: c.width, a: c.height };
  }
  const COR = { ok: [25, 135, 55], pend: [31, 99, 196], canc: [93, 100, 112], and: [255, 184, 28], sem: [214, 35, 0], nada: [217, 202, 181] }, TINTA = [80, 35, 20], SUAVE = [122, 85, 69];
  // baixa e reduz várias imagens ao mesmo tempo; a que falhar fica de fora
  async function figuras(lista, passo) {
    const m = new Map(), fila = [...new Map(lista.map((x) => [x.src, x])).values()], q = fila.length; let feitas = 0;
    await Promise.all(Array.from({ length: 5 }, async () => { for (let x; (x = fila.shift());) { try { m.set(x.src, await figura(x.src, x.max)); } catch { try { m.set(x.src, await figura(x.src, x.max)); } catch {} } passo?.(++feitas, q); } }));
    return m;
  }
  // relatório completo: um item embaixo do outro, com referência, fotos da obra, situação e observação
  async function completo(pdf, o, y, k, passo) {
    const { M, L, FIM, letra, cabe } = k, img = await figuras(o.itens.flatMap((i) => [...(i.ref ? [{ src: i.ref, max: 640 }] : []), ...i.fotos.map((f, n) => ({ src: f.src, max: n ? 500 : 1000 }))]), passo);
    // quadro com o total de cada situação
    let x = M; letra(10, true);
    for (const s of o.resumo) { const tx = limpa(`${s.nome}: ${s.n}`), w = pdf.getTextWidth(tx) + 7; if (x + w > M + L) { x = M; y += 9; } pdf.setFillColor(...COR[s.s]); pdf.roundedRect(x, y - 1, w, 7, 1.5, 1.5, 'F'); pdf.setTextColor(...(s.s === 'and' || s.s === 'nada' ? TINTA : [255, 255, 255])); pdf.text(tx, x + 3.5, y + 3.8); x += w + 3; }
    y += 13;
    const V = 6, FL = (L - 8 - V) / 2, FA = 56;
    for (const it of o.itens) {
      letra(9.5, true); const sw = pdf.getTextWidth(limpa(it.situacao)) + 6;
      letra(13, true); const tit = pdf.splitTextToSize(limpa(`${it.n}. ${it.titulo}`), L - 14 - sw);
      letra(11, false); let obs = it.obs ? pdf.splitTextToSize(limpa(it.obs), L - 10) : []; const sobra = obs.length > 14 ? obs.splice(14) : [];
      const extra = it.fotos.slice(1).filter((f) => img.get(f.src)), PF = 5, linhas = Math.ceil(extra.length / PF);
      const topo = 8 + tit.length * 5.4 + 3, alto = topo + 2 + FA + 6 + (linhas ? 5 + linhas * 33 : 0) + (obs.length ? 7 + obs.length * 5 + 2 : 0) + 2;
      if (y + alto > FIM) { pdf.addPage(); y = 14; }
      pdf.setDrawColor(...(COR[it.s] || COR.nada)); pdf.setLineWidth(0.5); pdf.roundedRect(M, y, L, alto, 2.5, 2.5, 'S');
      pdf.setFillColor(...(COR[it.s] || COR.nada)); pdf.rect(M, y + 2.5, 2, alto - 5, 'F');
      letra(13, true); pdf.text(tit, M + 5, y + 8);
      pdf.setFillColor(...(COR[it.s] || COR.nada)); pdf.roundedRect(M + L - sw - 3, y + 3, sw, 7, 1.5, 1.5, 'F');
      letra(9.5, true, it.s === 'and' || it.s === 'nada' ? TINTA : [255, 255, 255]); pdf.text(limpa(it.situacao), M + L - sw, y + 7.8);
      let t = y + 8 + (tit.length - 1) * 5.4 + 5; letra(9.5, false, SUAVE); pdf.text(limpa(it.medida), M + 5, t);
      t = y + topo + 2;
      [[it.ref, 'Referência', 'Sem foto no pedido'], [it.fotos[0]?.src, it.fotos[0] ? `Foto da obra, ${it.fotos[0].legenda}` : 'Foto da obra', 'Sem foto da obra']].forEach(([src, nome, vazio], c) => {
        const fx = M + 5 + c * (FL + V), f = src && img.get(src);
        if (f) cabe(f, fx, t, FL, FA); else { pdf.setFillColor(250, 244, 234); pdf.rect(fx, t, FL, FA, 'F'); letra(10, false, SUAVE); pdf.text(src ? 'A foto não carregou' : vazio, fx + FL / 2, t + FA / 2, { align: 'center' }); }
        letra(8.5, false, SUAVE); pdf.text(limpa(nome), fx, t + FA + 4);
      });
      t += FA + 6;
      if (linhas) { letra(9, true, SUAVE); pdf.text('Fotos anteriores', M + 5, t + 3); t += 5; extra.forEach((f, n) => { const w = (L - 10 - 4 * 3) / PF, fx = M + 5 + (n % PF) * (w + 3), fy = t + Math.floor(n / PF) * 33; cabe(img.get(f.src), fx, fy, w, 27); letra(7.5, false, SUAVE); pdf.text(limpa(f.legenda), fx, fy + 30.5, { maxWidth: w }); }); t += linhas * 33; }
      if (obs.length) { letra(9.5, true, SUAVE); pdf.text('Observação', M + 5, t + 4); letra(11, false); pdf.text(obs, M + 5, t + 9.5, { lineHeightFactor: 1.29 }); }
      y += alto + 5;
      const r = sobra.length ? (letra(11, false), pdf.splitTextToSize(sobra.join(' '), L)) : [];
      while (r.length) { pdf.addPage(); letra(11, true); pdf.text(limpa(`${it.n}. ${it.titulo} (continuação)`), M, 18, { maxWidth: L }); letra(11, false); const p = r.splice(0, 48); pdf.text(p, M, 30, { lineHeightFactor: 1.29 }); y = 30 + p.length * 5 + 4; }
    }
  }
  // o = { nome, os, end, logos: [src], total, prontos, itens: [{ n, titulo, medida, s, situacao, obs, obsEm, foto, legenda }] }
  window.resumoPdf = async (o, passo) => {
    await carrega();
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }), M = 14, L = 210 - 2 * M, FIM = 280;
    const letra = (t, neg, cor = TINTA) => { pdf.setFont('helvetica', neg ? 'bold' : 'normal'); pdf.setFontSize(t); pdf.setTextColor(...cor); };
    const cabe = (f, x, y, l, a) => { const e = Math.min(l / f.l, a / f.a), w = f.l * e, h = f.a * e; pdf.addImage(f.d, 'JPEG', x + (l - w) / 2, y + (a - h) / 2, w, h, undefined, 'FAST'); };
    let lx = M;
    for (const src of o.logos) { try { const f = await figura(src, 500), w = Math.min(44, 17 * f.l / f.a); cabe(f, lx, 10, w, 17); lx += w + 6; } catch {} }
    pdf.setFillColor(...COR.sem); pdf.rect(0, 31, 210, 2, 'F');
    letra(20, true); pdf.text(o.completo ? 'Relatório da obra' : 'Resumo das observações', M, 44);
    if (o.completo) { letra(30, true, COR.ok); pdf.text(o.pct, 210 - M, 47, { align: 'right' }); }
    letra(14, true); pdf.text(limpa(o.nome), M, 52);
    letra(10, false, SUAVE);
    const sub = pdf.splitTextToSize(limpa(`OS ${o.os}${o.completo ? ` · Entrega ${o.entrega}` : ''} · ${o.end}`), L); pdf.text(sub, M, 58);
    let y = 58 + sub.length * 4.6;
    const cont = pdf.splitTextToSize(limpa(`${o.completo ? '' : `${o.itens.length} ${o.itens.length > 1 ? 'itens com observação' : 'item com observação'} · `}${o.prontos} de ${o.total} itens finalizados${o.extras || ''} · Gerado em ${o.gerado}`), L); pdf.text(cont, M, y); y += (cont.length - 1) * 4.6;
    y += 7;
    const FL = 78, FA = 62, TX = M + FL + 10, TL = 210 - M - TX - 4;
    let i = 0;
    if (o.completo) await completo(pdf, o, y, { M, L, FIM, letra, cabe }, passo);
    else for (const it of o.itens) {
      passo?.(++i, o.itens.length);
      let f = null; if (it.foto) try { f = await figura(it.foto, 1100); } catch {}
      letra(13, true); const tit = pdf.splitTextToSize(limpa(`${it.n}. ${it.titulo}`), TL);
      letra(12, false); let obs = pdf.splitTextToSize(limpa(it.obs), TL);
      const antes = 9 + tit.length * 5.4 + (it.medida ? 5.5 : 0) + 19, max = Math.floor((FIM - 20 - antes - 12) / 5.4);
      const sobra = obs.length > max ? obs.splice(max) : [];
      const alto = Math.max(FA + 15, antes + obs.length * 5.4 + 10);
      if (y + alto > FIM) { pdf.addPage(); y = 16; }
      pdf.setDrawColor(...COR.nada); pdf.setLineWidth(0.4); pdf.roundedRect(M, y, L, alto, 3, 3, 'S');
      pdf.setFillColor(...(COR[it.s] || COR.nada)); pdf.rect(M, y + 3, 2, alto - 6, 'F');
      if (f) cabe(f, M + 5, y + 4, FL, FA);
      else { pdf.setFillColor(250, 244, 234); pdf.rect(M + 5, y + 4, FL, FA, 'F'); letra(10, false, SUAVE); pdf.text(it.foto ? 'A foto não carregou' : 'Sem foto', M + 5 + FL / 2, y + 4 + FA / 2, { align: 'center' }); }
      if (f) { letra(8.5, false, SUAVE); pdf.text(limpa(it.legenda), M + 5, y + FA + 9); }
      let t = y + 9; letra(13, true); pdf.text(tit, TX, t); t += tit.length * 5.4;
      if (it.medida) { letra(9.5, false, SUAVE); pdf.text(limpa(it.medida), TX, t); t += 5.5; }
      letra(9.5, true, it.s === 'and' || it.s === 'nada' ? TINTA : [255, 255, 255]); const sw = pdf.getTextWidth(limpa(it.situacao)) + 6;
      pdf.setFillColor(...(COR[it.s] || COR.nada)); pdf.roundedRect(TX, t - 2, sw, 7, 1.5, 1.5, 'F'); pdf.text(limpa(it.situacao), TX + 3, t + 2.8); t += 13;
      letra(9.5, true, SUAVE); pdf.text('Observação', TX, t); t += 6;
      letra(12, false); pdf.text(obs, TX, t, { lineHeightFactor: 1.275 }); t += obs.length * 5.4;
      if (it.obsEm) { letra(8.5, false, SUAVE); pdf.text(limpa(it.obsEm), TX, t); }
      y += alto + 5;
      if (sobra.length) { // observação muito longa: continua em largura total
        letra(12, false); const r = pdf.splitTextToSize(sobra.join(' '), L);
        while (r.length) { pdf.addPage(); letra(11, true); pdf.text(limpa(`${it.n}. ${it.titulo} (continuação)`), M, 18, { maxWidth: L }); letra(12, false); const p = r.splice(0, 45); pdf.text(p, M, 30, { lineHeightFactor: 1.275 }); y = 30 + p.length * 5.4 + 4; }
      }
    }
    const n = pdf.getNumberOfPages();
    for (let p = 1; p <= n; p++) { pdf.setPage(p); letra(8.5, false, SUAVE); pdf.text(limpa(`Granda Comunicação Visual · Checklist de obra · ${o.nome}`), M, 290); pdf.text(`${p}/${n}`, 210 - M, 290, { align: 'right' }); }
    return pdf.output('blob');
  };
})();
