/* Entrada única com três portas: Cliente, Profissional e Empresa (requer integracao.js) */
(()=>{
const btn=document.getElementById('btnAuth'),mail=document.getElementById('authEmail'),senha=document.getElementById('authSenha'),msg=document.getElementById('authMsg');
if(!btn||!mail||!senha)return;
const PERFIS={cliente:['👤 Cliente','painel_do_cliente.html'],profissional:['🔧 Profissional','painel_profissional.html'],empresa:['🏢 Empresa','painel_empresa.html']};
let perfil=null;
const barra=document.createElement('div');barra.style.cssText='display:flex;gap:6px;margin-bottom:12px';
const aviso=t=>{msg.textContent=t};
const escolher=p=>{perfil=p;[...barra.children].forEach(b=>{const on=b.dataset.p===p;b.style.background=on?'#2b4c7c':'#fff';b.style.color=on?'#fff':'#2b4c7c';b.setAttribute('aria-pressed',on)});btn.textContent='Entrar como '+p;aviso('')};
for(const [p,[nome]] of Object.entries(PERFIS)){const b=document.createElement('button');b.type='button';b.dataset.p=p;b.textContent=nome;b.style.cssText='flex:1;padding:10px 4px;border:1px solid #2b4c7c;border-radius:12px;font-size:.8rem';b.onclick=()=>escolher(p);barra.appendChild(b);}
mail.before(barra);

const abrir=(email,id)=>{salvarSessao(email,perfil,id);location.href=PERFIS[perfil][1]};

// 1ª tentativa: senha cadastrada no Marido
async function pelaSenhaDoMarido(email,s){
  const r=await callBackend(perfil==='empresa'?'autenticar_empresa':'autenticar',{email,senha:s});
  const u=r.precisaEscolher?r[perfil]:(r.tipo===perfil?r.usuario:null);
  return u&&u.id;
}
// 2ª tentativa: senha do ALMAFLUXO (mesmo e-mail)
async function pelaSenhaAlmafluxo(email,s){
  const r=await(await fetch('/proxy/central',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'login',email,senha:s})})).json();
  const sessionToken=r.sessionToken||r.token||(r.usuario&&r.usuario.sessionToken);
  if(!r.ok||!sessionToken)return {erro:'E-mail ou senha incorretos.'};
  const u=(await callBackend('sessao_central',{email,sessionToken})).id.perfis[perfil];
  return u?{id:u.id}:{erro:'Este e-mail ainda não tem cadastro de '+perfil+'.'};
}
btn.onclick=async()=>{
  const email=mail.value.trim().toLowerCase(),s=senha.value;
  if(!perfil)return aviso('Escolha acima: Cliente, Profissional ou Empresa.');
  if(!email||!s)return aviso('Preencha e-mail e senha.');
  btn.disabled=true;aviso('Entrando…');
  try{
    const id=await pelaSenhaDoMarido(email,s).catch(()=>null);
    if(id)return abrir(email,id);
    const r=await pelaSenhaAlmafluxo(email,s);
    if(r.id)return abrir(email,r.id);
    aviso(r.erro);
  }catch(e){aviso(e.message)}finally{btn.disabled=false}
};
senha.onkeydown=e=>{if(e.key==='Enter')btn.click()};

// Link direto: marido_aluguel.html?entrar=empresa
const pedido=new URLSearchParams(location.search).get('entrar');
if(PERFIS[pedido]){document.getElementById('authModal').style.display='flex';escolher(pedido);}
})();
