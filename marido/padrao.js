/* Padrão de Dignidade do Trabalho — módulo dos painéis (requer integracao.js) */
(async()=>{
const sess=obterSessao(); if(!sess) return;
const page=location.pathname.split('/').pop().replace('.html','');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const api=async(a,d={})=>(await callBackend('padrao_'+a,d)).id;
const val=i=>document.getElementById(i).value.trim();
const card=html=>{const d=document.createElement('div');d.className='card full-width';d.innerHTML=html;document.querySelector('.container').appendChild(d);return d;};
const falha=e=>alert('Não foi possível concluir: '+e.message);

const MANIFESTO={
painel_profissional:['Meu compromisso como profissional',[
'Aprender, produzir com qualidade e refazer o que for falha minha.',
'Trabalhar com segurança e cuidar de ferramentas e materiais.',
'Ensinar quem está começando.',
'Saber antes da obra o que farei, quanto receberei, quando e como serei avaliado.',
'Ter registrada toda obra concluída, como prova da minha experiência.']],
painel_do_cliente:['Meu compromisso como cliente',[
'Informar o serviço com clareza e combinar preço e prazo antes do início.',
'Pagar em dia o que foi combinado.',
'Oferecer condições seguras, água, banheiro e respeito.',
'Avaliar com honestidade, sem culpar o profissional por falta de material ou mudança de escopo.',
'Reconhecer que dignidade no trabalho também depende de quem contrata.']]};

if(MANIFESTO[page]){
  const [t,itens]=MANIFESTO[page];
  const m=card(`<h2>Manifesto pela Dignidade do Trabalho</h2><p>Quem constrói tem o direito de viver com dignidade e de enxergar um caminho para crescer.</p><h3>${t}</h3><ul>${itens.map(i=>`<li>${i}</li>`).join('')}</ul><p><small>Adesão voluntária. Não é contrato de trabalho nem tabela de preços.</small></p><button class="btn-primary">Aderir ao manifesto</button> <a href="padrao_dignidade.html" target="_blank">Ler o padrão completo</a>`);
  const b=m.querySelector('button');
  b.onclick=()=>api('aderir',{email:sess.email,tipo:sess.tipo}).then(()=>{b.textContent='Adesão registrada';b.disabled=true}).catch(falha);
}

if(page==='painel_profissional'){
  const c=card('<h2>Meus certificados de obra</h2><div>Carregando…</div>').querySelector('div');
  try{const l=await api('meus_certificados',{email:sess.email});
    c.innerHTML=l.length?l.map((x,i)=>`<p><b>${esc(x.obra)}</b> · ${esc(x.funcao)} · ${esc(x.fim)} <button class="btn-primary btn-sm" data-i="${i}">Imprimir / PDF</button></p>`).join(''):'Nenhum certificado aprovado ainda.';
    c.onclick=e=>{const x=l[e.target.dataset.i];if(!x)return;const w=window.open('');
      w.document.write(`<meta charset="utf-8"><body style="font-family:serif;border:6px double #14365c;padding:40px;text-align:center"><h1>Certificado de Conclusão e Desempenho Profissional</h1><p>Certificamos que <b>${esc(x.nome)}</b> atuou como <b>${esc(x.funcao)}</b> na obra <b>${esc(x.obra)}</b>, de ${esc(x.inicio)} a ${esc(x.fim)}.</p><p>${esc(x.atividades)}</p><p>Situação do prazo: ${esc(x.prazo)}</p><p>Supervisor/mestre: ${esc(x.supervisorEmail)} · Empresa: ${esc(x.empresaNome)}</p><p><small>Código ${esc(x.codigo)}. Comprova experiência prática; não é diploma nem habilitação legal.</small></p>`);w.document.close();w.print();};
  }catch(e){c.textContent='Certificados indisponíveis: '+e.message;}
  const s=await api('sou_supervisor',{email:sess.email}).catch(()=>[]);
  if(s.length) card('<h2>Supervisor / mestre de obra</h2><a class="btn-primary" href="painel_supervisor.html">Abrir meu painel de supervisor</a>');
}

if(page==='painel_empresa'){
  const r=await callBackend('buscar_empresa_por_email',{email:sess.email}).catch(falha); const emp=r&&r.id; if(!emp)return;
  const tabs=document.querySelector('.tabs'),ref=document.getElementById('tab-servicos');
  const tab=document.createElement('div');tab.className='tab';tab.textContent='🤝 Padrão de Dignidade';tabs.appendChild(tab);
  const box=document.createElement('div');box.className='tab-content';
  box.innerHTML=`<h3>Supervisor / mestre de obra</h3><p><input id="pdEmail" type="email" placeholder="E-mail do profissional cadastrado"> <input id="pdObra" placeholder="Nome da obra"> <button class="btn-primary btn-sm" id="pdAdd">Designar</button></p><h3>Certificados aguardando aprovação</h3><div id="pdPend">Carregando…</div><p><a href="regulamento_padrao.pdf" target="_blank">Regulamento e manifesto (PDF)</a></p><iframe src="padrao_dignidade.html" title="Padrão de Dignidade" style="width:100%;height:80vh;border:0"></iframe>`;
  ref.parentNode.appendChild(box);
  tabs.addEventListener('click',e=>{const meu=e.target===tab;if(meu){document.querySelectorAll('.tab,.tab-content').forEach(x=>x.classList.remove('active'));tab.classList.add('active');box.classList.add('active');}else if(e.target.closest('.tab')){tab.classList.remove('active');box.classList.remove('active');}});
  const pend=box.querySelector('#pdPend');
  const listar=()=>api('pendentes',{empresaId:emp.id}).then(l=>pend.innerHTML=l.length?l.map(x=>`<p><b>${esc(x.nome)}</b> · ${esc(x.funcao)} · ${esc(x.obra)} · ${esc(x.prazo)}<br>${esc(x.atividades)}<br><button class="btn-success btn-sm" data-c="${x.codigo}">Aprovar e emitir</button></p>`).join(''):'Nada pendente.').catch(e=>pend.textContent=e.message);
  pend.onclick=e=>{if(e.target.dataset.c)api('aprovar',{codigo:e.target.dataset.c,empresaId:emp.id}).then(listar).catch(falha);};
  box.querySelector('#pdAdd').onclick=()=>api('designar',{empresaId:emp.id,empresaNome:emp.nome||emp.razaoSocial||sess.email,email:val('pdEmail'),obra:val('pdObra')}).then(()=>alert('Supervisor designado.')).catch(falha);
  listar();
}
})();
