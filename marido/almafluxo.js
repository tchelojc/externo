/* Entrar no Marido com o cadastro ALMAFLUXO (requer integracao.js) */
(()=>{
const d=document.createElement('details');d.style.cssText='position:fixed;right:12px;bottom:12px;z-index:999;background:#fff;color:#123;padding:10px;border-radius:10px;box-shadow:0 4px 16px #0004';
d.innerHTML='<summary>Entrar com ALMAFLUXO</summary><form><p><input type="email" placeholder="E-mail" required></p><p><input type="password" placeholder="Senha" required></p><button>Entrar</button><div></div></form>';
document.body.appendChild(d);
const f=d.querySelector('form'),st=f.querySelector('div');
const paginas={cliente:'painel_do_cliente.html',profissional:'painel_profissional.html',empresa:'painel_empresa.html'};
f.onsubmit=async e=>{e.preventDefault();const [i,s]=f.querySelectorAll('input'),email=i.value.trim().toLowerCase();st.textContent='Entrando…';
try{
  const r=await(await fetch('/proxy/central',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'login',email,senha:s.value})})).json();
  const sessionToken=r.sessionToken||r.token||(r.usuario&&r.usuario.sessionToken);
  if(!r.ok||!sessionToken)throw new Error(r.error||'E-mail ou senha incorretos.');
  const perfis=(await callBackend('sessao_central',{email,sessionToken})).id.perfis;
  st.textContent=Object.keys(perfis).length?'Escolha o perfil:':'Você ainda não tem perfil no Marido. Faça o cadastro com este mesmo e-mail.';
  for(const [tipo,u] of Object.entries(perfis)){const b=document.createElement('button');b.type='button';b.textContent=tipo;b.onclick=()=>{salvarSessao(email,tipo,u.id);location.href=paginas[tipo]};st.appendChild(b);}
}catch(err){st.textContent=err.message}};
})();
