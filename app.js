// Layout compartido, sesión y racha.
const SessionGet = Session.get();
if(!SessionGet) location.href='index.html';

async function initApp(){
  const session = await Auth.getSession();
  if(!session){ Session.clear(); location.href='index.html'; return null; }
  const ctrl = session.user.id;
  Session.set(ctrl);
  const users = await Users.all();
  const user = users.find(u=>u.id===ctrl || u.correo===session.user.email);
  if(!user){ Session.clear(); location.href='index.html'; return null; }
  if(!user.rol) user.rol = (user.correo||'').startsWith('admin')?'admin':(user.correo||'').startsWith('nutri')?'nutriologo':'alumno';
  if(typeof user.puntos!=='number') user.puntos=0;
  if(!user.grupo) user.grupo='';

  const page=document.body.dataset.page;
  const fechaLarga=(iso,hora)=>{const d=new Date(iso+'T00:00');const s=d.toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'});return s[0].toUpperCase()+s.slice(1)+(hora?' · '+hora:'')};
  const toast=t=>{const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.append(e);setTimeout(()=>e.remove(),2500)};

  // racha
  const hoyStr=new Date().toISOString().slice(0,10);
  const r=await Racha.get(ctrl);
  if(r.ult!==hoyStr){const ayer=new Date(Date.now()-864e5).toISOString().slice(0,10);r.n=r.ult===ayer?r.n+1:1;r.ult=hoyStr;await Racha.set(ctrl,r)}
  const racha=r.n;

  const esAdmin=user.rol==='admin', esNutri=user.rol==='nutriologo', esAlumno=user.rol==='alumno';
  const nav=[
   ['inicio','🏠','Inicio','inicio.html'],
   ['citas','📅','Gestión de citas','agendar.html'],
   ...(esAlumno ? [['formulario','📝','Mi perfil','formulario.html']] : [['estudiantes','👥','Estudiantes','estudiantes.html']]),
   ['lince','🐾','Lince Racha','lince.html'],
   ['puntos','⭐','Puntos y recompensas','puntos.html'],
   ['reportes','📊','Reportes y estadísticas','reportes.html'],
   ['seguridad','🔒','Seguridad y privacidad','seguridad.html'],
   ...(esAdmin ? [['usuarios','👤','Gestión de usuarios','usuarios.html']] : [])
  ];
  const navItems=nav.filter(n=>{
    if(n[0]==='seguridad') return esAdmin;
    if(n[0]==='reportes') return esAdmin||esNutri;
    return true;
  });
  document.getElementById('sidebar').innerHTML=
   `<div class="brand"><img class="mascot" src="logo.png" alt="" onerror="this.remove()"><b>Nutritec</b><small>Nutrición y Bienestar</small></div>`+
   navItems.map(n=>`<a href="${n[3]}" class="${n[0]===page?'on':''}"><span>${n[1]}</span>${n[2]}</a>`).join('')+
   `<a href="notificaciones.html" class="${page==='notif'?'on':''}"><span>🔔</span>Notificaciones</a>`+
   `<button id="salir"><span>🚪</span>Cerrar sesión</button><img class="mascot" src="lince.png" alt="" onerror="this.remove()">`;
  document.getElementById('topbar').innerHTML=
   `<button id="menuToggle" class="menu-toggle" aria-label="Abrir menú">☰</button>`+
   `<div class="school">🎓 Tecnológico de Celaya</div><div class="right"><a class="notif-bell" href="notificaciones.html" title="Notificaciones">🔔</a><span class="racha">🔥 Racha Lince: <b>${racha}</b> día${racha>1?'s':''}</span><span class="role-badge">${user.rol}</span><div class="avatar" title="${user.nombre}">${user.nombre[0].toUpperCase()}</div></div>`;
  document.getElementById('salir').onclick=async ()=>{ Session.clear(); await Auth.signOut(); location.href='index.html'; };
  const mt=document.getElementById('menuToggle'); if(mt) mt.onclick=()=>document.getElementById('sidebar').classList.toggle('open');

  window.appContext = { ctrl, user, page, fechaLarga, toast, racha, esAdmin, esNutri };

  // Inicio
  if(page==='inicio'){
    document.getElementById('nombre').textContent=user.nombre.split(' ')[0];
    const hoy=new Date().toISOString().slice(0,10);
    const citas=await Citas.all();
    const misCitas=citas.filter(c=>c.control===ctrl);
    const estudiantes=users.filter(u=>u.rol==='alumno'||!u.rol).length;
    const puntosTot=users.reduce((s,u)=>s+(u.puntos||0),0);
    const statsEl=document.getElementById('stats');
    if(esAdmin||esNutri){
      const pendientes=citas.filter(c=>!c.estado||c.estado==='programada').length;
      const confirmadas=citas.filter(c=>c.estado==='asistida').length;
      const proximas=citas.filter(c=>(!c.estado||c.estado==='programada')&&c.fecha>=hoy).length;
      const atendidas=citas.filter(c=>c.estado==='asistida').length;
      const canceladas=citas.filter(c=>c.estado==='cancelada').length;
      const inasistencias=citas.filter(c=>c.estado==='inasistida').length;
      statsEl.innerHTML=
       `<div class="stat-card"><h4>Citas pendientes</h4><div class="val">${pendientes}</div></div>`+
       `<div class="stat-card"><h4>Citas confirmadas</h4><div class="val">${confirmadas}</div></div>`+
       `<div class="stat-card"><h4>Citas próximas</h4><div class="val">${proximas}</div></div>`+
       `<div class="stat-card"><h4>Estudiantes registrados</h4><div class="val">${estudiantes}</div></div>`+
       `<div class="stat-card"><h4>Citas atendidas</h4><div class="val">${atendidas}</div></div>`+
       `<div class="stat-card"><h4>Citas canceladas</h4><div class="val">${canceladas}</div></div>`+
       `<div class="stat-card"><h4>Inasistencias</h4><div class="val">${inasistencias}</div></div>`+
       `<div class="stat-card"><h4>Puntos acumulados</h4><div class="val">${puntosTot}</div></div>`;
    } else {
      const programadas=citas.filter(c=>c.control===ctrl&&(!c.estado||c.estado==='programada')).length;
      const asistidas=citas.filter(c=>c.control===ctrl&&c.estado==='asistida').length;
      const porcentaje=citas.filter(c=>c.control===ctrl).length?Math.round(asistidas/citas.filter(c=>c.control===ctrl).length*100):0;
      statsEl.innerHTML=
       `<div class="stat-card"><h4>Mis citas programadas</h4><div class="val">${programadas}</div></div>`+
       `<div class="stat-card"><h4>Estudiantes registrados</h4><div class="val">${estudiantes}</div></div>`+
       `<div class="stat-card"><h4>Mis puntos</h4><div class="val">${user.puntos||0}</div></div>`+
       `<div class="stat-card"><h4>Mi asistencia</h4><div class="val">${porcentaje}%</div></div>`;
    }
    const act=[];
    citas.slice(-5).reverse().forEach(c=>{
      const u=users.find(x=>x.id===c.control||x.control===c.control);
      act.push(`📅 ${u?u.nombre:c.control} agendó cita el ${fechaLarga(c.fecha,c.hora)}`);
    });
    (await Actividades.list()).slice(-5).reverse().forEach(a=>{
      act.push(`✅ ${a.usuario} completó ${a.actividad} (+${a.puntos} pts)`);
    });
    document.getElementById('actividad').innerHTML=act.length?act.map(a=>`<li>${a}</li>`).join(''):'<li class="empty">Sin actividad reciente.</li>';
    const nivel=Math.floor((user.puntos||0)/50)+1;
    document.getElementById('linceNivel').textContent=nivel;
    document.getElementById('linceRacha').textContent=racha;
    const msgs=['¡Sigue así!','Tu constancia suma.','Cada cita cuenta.','¡Vas por buen camino!'];
    document.getElementById('linceMsg').textContent=msgs[racha%msgs.length];
    const prox=misCitas.filter(c=>c.fecha>=hoy).sort((a,b)=>(a.fecha+a.hora).localeCompare(b.fecha+b.hora))[0];
    document.getElementById('proxima').innerHTML=prox
     ?`<div><h3>Tus próximas citas</h3><span>${fechaLarga(prox.fecha)}<br>${prox.hora}</span></div><a class="btn out" href="agendar.html">Ver detalles</a>`
     :`<div><h3>Tus próximas citas</h3><span>Aún no tienes citas agendadas.</span></div><a class="btn out" href="agendar.html">Agendar ahora</a>`;
  }

  window.dispatchEvent(new CustomEvent('appReady', {detail:{ctrl,user,page,fechaLarga,toast,racha,esAdmin,esNutri}}));
  return {ctrl,user,page,fechaLarga,toast,racha,esAdmin,esNutri};
}

initApp();