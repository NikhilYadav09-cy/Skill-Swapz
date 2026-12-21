// Spring keeps the actual session in an HttpOnly cookie. Only the current
// CSRF token and signed-in email are needed by this page.
let accountSession;
const authChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('skillswap-session') : null;
async function getSession(){
  const response = await fetch('/api/auth/session', {cache:'no-store'});
  if(!response.ok) throw new Error('Could not check your session.');
  return response.json();
}
function protectedHeaders(type){
  return {'Content-Type':type,[accountSession.header]:accountSession.token};
}
function reloadAccount(){
  document.body.hidden=true;
  history.replaceState(null,'','/');
  location.reload();
}
if(authChannel) authChannel.onmessage=reloadAccount;
window.addEventListener('pageshow',event=>{if(event.persisted) reloadAccount();});
document.addEventListener('visibilitychange',async()=>{
  if(document.hidden || !accountSession) return;
  try {
    const latest=await getSession();
    if(latest.email!==accountSession.email || latest.authenticated!==accountSession.authenticated) {
      reloadAccount();
    }
  } catch { /* A temporary network error can be retried on submit. */ }
});
async function signOut(){
  try{
    const result=await fetch('/api/auth/logout',{method:'POST',headers:protectedHeaders('application/json')});
    if(result.ok){
      authChannel?.postMessage('sign-out');
      reloadAccount();
    } else if (result.status===403 || result.status===401) {
      reloadAccount();
    } else throw new Error();
  }catch{toast('Could not sign out. Check your connection and try again.');}
}
function initials(size=39) {
  const letters=db.profile.name.trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase();
  return `<span class="avatar monogram size-${size}" aria-hidden="true">${escapeHTML(letters)}</span>`;
}
const eye = visible => `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>${visible?'<path d="M3 3l18 18"/>':''}</svg>`;

function accountPage(create=false, email='', info=''){
  document.body.classList.add('guest');
  document.title = (create?'Create account':'Sign in')+' · SkillSwap';
  main.innerHTML=`<section class="access">
    <div class="access-theme">
      <div class="access-heading">
        <div class="brand"><img src="assets/mark.svg" alt="" width="42" height="42">SkillSwap</div>
        <h1>Learn a skill.<br><span>Share yours.</span></h1>
        <p>Trade a Java lesson for video editing, or use your credits to try something new.</p>
      </div>
      <img class="access-art" src="assets/campus.webp" width="1942" height="809" alt="">
    </div>
    <div class="access-right">
      <div class="login-card">
        <h2>${create?'Create your account':'Welcome back'}</h2>
        <p>${create?'Join SkillSwap with 20 free credits.':'Sign in to find your next skill swap.'}</p>
        <form id="accessForm" class="form" method="post">
          ${create?'<label>Full name<input required autocomplete="name" name="name" maxlength="42" placeholder="Your name"></label>':''}
          <label>Email address<input required type="email" name="email" maxlength="254" autocapitalize="none" spellcheck="false" autocomplete="username" placeholder="you@college.edu"></label>
          <label for="secret">Password</label>
          <div class="password-row">
            <input id="secret" required type="password" name="password" maxlength="256" autocomplete="${create?'new-password':'current-password'}" placeholder="${create?'Create a password':'Enter your password'}" ${create?'aria-describedby="passwordGuide"':''}>
            <button class="iconbtn reveal" type="button" aria-label="Show password">${eye(false)}</button>
          </div>
          ${create?'<small id="passwordGuide">Use at least 12 characters, up to 72 UTF-8 bytes.</small><label>Confirm password<input type="password" required maxlength="256" name="confirm" autocomplete="new-password" placeholder="Repeat your password"></label>':''}
          <div role="status" aria-live="polite" id="accessStatus"></div>
          <button class="primary full" id="submitAccess" type="submit">${create?'Create account':'Sign in'}</button>
        </form>
        <div class="switch-auth">${create?'Already have an account?':'New to SkillSwap?'} <button class="text-btn" id="alternate">${create?'Sign in':'Create account'}</button></div>
      </div>
    </div></section>`;
  const form=$('#accessForm'), status=$('#accessStatus'), submit=$('#submitAccess'), toggle=$('#alternate');
  const fields=form.elements;
  fields.email.value=email;
  status.textContent=info;
  const fail=message=>{status.className='problem';status.textContent=message;};
  toggle.onclick=()=>{accountPage(!create,fields.email.value);$('#accessForm input').focus();};
  $('.reveal').onclick=e=>{
    const show=fields.password.type==='password';
    fields.password.type=show?'text':'password';
    e.currentTarget.setAttribute('aria-label',show?'Hide password':'Show password');
    e.currentTarget.innerHTML=eye(show);
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(submit.disabled) return;
    const email=fields.email.value.trim(), password=fields.password.value;
    if(create){
      if(!fields.namedItem('name').value.trim()) return fail('Please enter your full name.');
      if(!password.trim() || Array.from(password).length<12 || new TextEncoder().encode(password).length>72)
        return fail('Use at least 12 characters and at most 72 UTF-8 bytes.');
      if(password!==fields.confirm.value) return fail('The passwords don’t match. Try again.');
    }
    status.textContent='';
    submit.disabled=toggle.disabled=true;
    submit.textContent=create?'Creating account…':'Signing in…';
    try{
      const response=await fetch('/api/auth/'+(create?'register':'login'),{
        method:'POST',
        headers:protectedHeaders(create?'application/json':'application/x-www-form-urlencoded'),
        body:create?JSON.stringify({name:fields.namedItem('name').value.trim(),email,password}):new URLSearchParams({email,password})
      });
      if(response.status===403){
        accountSession=await getSession();
        if(accountSession.authenticated) return reloadAccount();
        return fail('This form expired. Please submit it again.');
      }
      if(!response.ok){
        const details=await response.json().catch(()=>({}));
        return fail(details.message||'Could not complete this request. Please try again.');
      }
      form.reset();
      if(create){
        accountPage(false,email,'Account created. Sign in to choose your skills.');
        $('#secret').focus();
      }else{
        authChannel?.postMessage('sign-in');
        reloadAccount();
      }
    }catch{fail('The server is unavailable. Please try again.');}
    finally{submit.disabled=toggle.disabled=false; submit.textContent=create?'Create account':'Sign in';}
  };
}
