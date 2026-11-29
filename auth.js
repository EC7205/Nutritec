const DOMINIO='@itcelaya.edu.mx';
const $=id=>document.getElementById(id);
const show=(t,cls)=>{const m=$('msg');m.textContent=t;m.className='msg '+cls};

(async () => {
  const session = await Auth.getSession();
  if (session) location.href='inicio.html';
})();

function buscarControl(correo){
  const pre=correo.split('@')[0].toUpperCase();
  return /^[A-Z]?\d{8}$/.test(pre)?pre:null;
}

$('formLogin')?.addEventListener('submit', async e=>{
  e.preventDefault();
  const correo=$('correo').value.trim().toLowerCase(), pw=$('pw').value;
  const {data, error} = await Auth.signIn(correo, pw);
  if (error) return show('Correo o contraseña incorrectos.','err');
  const user = data.user;
  // verificar perfil
  const users = await Users.all();
  const u = users.find(x=>x.id===user.id || x.correo===correo);
  if (!u) {
    // crear perfil si no existe (tras confirmar correo)
    const control = (correo.split('@')[0]||'').toUpperCase();
    const {error: insErr} = await sb().from('alumno').insert({
      no_control: control,
      user_id: user.id,
      nombre_completo: control,
      correo_institucional: correo,
      contrasena: pw
    });
    if (insErr) return show('Error al crear perfil: '+insErr.message,'err');
  }
  Session.set(user.id);
  location.href='inicio.html';
});

$('formReg')?.addEventListener('submit', async e=>{
  e.preventDefault();
  const correo=$('correo').value.trim().toLowerCase(), nombre=$('nombre').value.trim(),
        controlInput=$('control').value.trim().toUpperCase(),
        pw=$('pw').value, pw2=$('pw2').value;
  if(!correo.endsWith(DOMINIO)) return show('Usa tu correo institucional ('+DOMINIO+').','err');
  if(!controlInput) return show('Ingresa tu número de control.','err');
  if(pw.length<6) return show('La contraseña necesita al menos 6 caracteres.','err');
  if(pw!==pw2) return show('Las contraseñas no coinciden.','err');
  const {data: exists} = await sb().from('alumno').select('no_control').eq('no_control', controlInput).single();
  if (exists) return show('Ya existe una cuenta con ese número de control.','err');
  const {data, error} = await Auth.signUp(correo, pw, nombre, controlInput);
  if (error) return show(error.message||'Error al registrar.','err');
  if (!data.session) {
    show('Cuenta creada. Revisa tu correo para confirmar y luego inicia sesión.','ok');
    return;
  }
  Notifs.add(data.user.id,'ℹ️','¡Bienvenido a Nutritec!','Ya puedes agendar tu primera cita con el nutriólogo.');
  show('Cuenta creada. Redirigiendo…','ok');
  setTimeout(()=>location.href='index.html',1000);
});