let HORAS=['09:00 a.m.','10:00 a.m.','11:00 a.m.','12:00 p.m.'];
let mes, selFecha=null, selHora=null, editando=null;

window.addEventListener('appReady', async (e) => {
  const {ctrl, user, toast, fechaLarga} = e.detail;
  window.ctrl=ctrl; window.user=user; window.toast=toast; window.fechaLarga=fechaLarga;
  // cargar nutriólogos
  const nutris = (await Users.all()).filter(u=>u.rol==='nutriologo'||u.rol==='admin');
  const nutriSel = document.getElementById('nutriSel');
  nutriSel.innerHTML = nutris.map(n=>`<option value="${n.id}">${n.nombre}</option>`).join('');
  if(!nutris.length) nutriSel.innerHTML = '<option value="">Sin nutriólogos</option>';
  const hoy=new Date(); hoy.setHours(0,0,0,0);
  mes=new Date(hoy.getFullYear(),hoy.getMonth(),1);
  const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const btnOk=document.getElementById('confirmar');

  async function defaultNutriId(){ try { const {data}=await sb().from('nutriologo').select('id_nut').limit(1).single(); return data?.id_nut||null; } catch(e){ return null; } }

  function pintarCal(){
    const t=mes.toLocaleDateString('es-MX',{month:'long',year:'numeric'});
    document.getElementById('mesTitulo').textContent=t[0].toUpperCase()+t.slice(1);
    let h=['Lu','Ma','Mi','Ju','Vi','Sá','Do'].map(d=>`<div class="dn">${d}</div>`).join('');
    const off=(mes.getDay()+6)%7,dias=new Date(mes.getFullYear(),mes.getMonth()+1,0).getDate();
    h+='<span></span>'.repeat(off);
    for(let i=1;i<=dias;i++){
      const d=new Date(mes.getFullYear(),mes.getMonth(),i),dis=d<hoy||d.getDay()===0||d.getDay()===6;
      h+=`<button ${dis?'disabled':''} data-f="${iso(d)}" class="${iso(d)===selFecha?'sel':''}">${i}</button>`;
    }
    document.getElementById('cal').innerHTML=h;
    document.querySelectorAll('#cal button:not(:disabled)').forEach(b=>b.onclick=()=>{selFecha=b.dataset.f;selHora=null;pintarCal();pintarHorasAsync()});
  }
  async function pintarHorasAsync(){
    const box=document.getElementById('slots');
    btnOk.disabled=!selHora;
    if(!selFecha){box.innerHTML='<p class="empty">Elige un día para ver los horarios.</p>';return}
    const idNutSel = nutriSel.value;
    const ocupadas=(await Citas.all()).filter(c=>c.fecha===selFecha&&(!c.estado||c.estado==='programada')&&(idNutSel?c.id_nut===idNutSel:true)).map(c=>c.hora);
    const idNut = nutriSel.value;
    const bloq = idNut ? await Bloqueos.list(idNut, selFecha) : [];
    // disponibilidad del nutriólogo para ese día
    const dispo = idNut ? await Disponibilidad.list(idNut) : [];
    const dia = new Date(selFecha+'T00:00').getDay();
    const horasDisponibles = dispo.filter(d=>d.dia_semana===dia).map(d=>d.hora);
    const usarDispo = dispo.length>0;
    box.innerHTML=HORAS.map(x=>{
      const disabled = ocupadas.includes(x) || bloq.includes(x) || (usarDispo && !horasDisponibles.includes(x));
      return `<button class="slot ${x===selHora?'sel':''}" ${disabled?'disabled':''} data-h="${x}">${x}${bloq.includes(x)?' (bloqueado)':''}${(usarDispo && !horasDisponibles.includes(x))?' (no disponible)':''}</button>`;
    }).join('');
    box.querySelectorAll('.slot').forEach(b=>b.onclick=()=>{selHora=b.dataset.h;pintarHorasAsync()});
    const bc=document.getElementById('bloqueo');
    if(user.rol==='admin'||user.rol==='nutriologo'){
      bc.innerHTML=selHora?`<button class="btn out" id="btnBloq" style="width:100%;justify-content:center">Bloquear/liberar ${selHora}</button>`:'';
      const bb=document.getElementById('btnBloq');
      if(bb) bb.onclick=async ()=>{
        const idNut=await defaultNutriId();
        if(!idNut) return;
        const existing=await Bloqueos.list(idNut, selFecha);
        if(existing.includes(selHora)){ await Bloqueos.remove(idNut, selFecha, selHora); toast('Horario liberado'); }
        else { await Bloqueos.add(idNut, selFecha, selHora); toast('Horario bloqueado'); }
        pintarHorasAsync();
      };
    } else bc.innerHTML='';
  }

  async function misCitas(){
    const all=await Citas.all();
    const l=all.filter(c=>c.control===ctrl&&(!c.estado||c.estado==='programada')&&c.fecha>=iso(hoy)).sort((a,b)=>a.fecha.localeCompare(b.fecha));
    document.getElementById('mine').innerHTML=l.length?l.map(c=>`<li><span>${fechaLarga(c.fecha,c.hora)}</span>
      <span><button class="x" data-id="${c.id}" data-act="cancel">Cancelar</button> <button class="x" data-id="${c.id}" data-act="edit" style="color:#1e3a8a">Modificar</button></span></li>`).join(''):'<li class="empty">No tienes citas próximas.</li>';
    document.querySelectorAll('#mine .x').forEach(b=>b.onclick=async ()=>{
      const all2=await Citas.all();
      const c=all2.find(c=>c.id==b.dataset.id);
      if(b.dataset.act==='cancel'){
        if(!confirm('¿Cancelar esta cita?')) return;
        c.estado='cancelada'; await Citas.save(all2);
        Notifs.add(ctrl,'❌','Cita cancelada','Cancelaste tu cita del '+fechaLarga(c.fecha,c.hora)+'.');
        toast('Cita cancelada'); misCitas(); pintarHorasAsync(); historial(); gestion();
      } else {
        editando=c.id;
        selFecha=c.fecha; selHora=c.hora;
        pintarCal(); pintarHorasAsync();
        toast('Selecciona nueva fecha/hora y confirma');
      }
    });
  }
  async function historial(){
    const all=await Citas.all();
    const l=all.filter(c=>c.control===ctrl&&(c.estado==='asistida'||c.estado==='cancelada'||c.fecha<iso(hoy))).sort((a,b)=>b.fecha.localeCompare(a.fecha));
    document.getElementById('hist').innerHTML=l.length?l.map(c=>`<li><span>${fechaLarga(c.fecha,c.hora)}</span><span class="badge ${c.estado==='asistida'?'ok':c.estado==='cancelada'?'err':'warn'}">${c.estado||'programada'}</span></li>`).join(''):'<li class="empty">Sin historial.</li>';
  }
  async function gestion(){
    const panel=document.getElementById('gestion');
    if(!(user.rol==='admin'||user.rol==='nutriologo')){panel.style.display='none';return}
    panel.style.display='block';
    const all=await Citas.all();
    const q=(document.getElementById('filtroCitas')?.value||'').toLowerCase();
    let l=all.sort((a,b)=>a.fecha.localeCompare(b.fecha));
    if(q) l=l.filter(c=>{
      const u=Users.all().then(us=>us.find(x=>x.id===c.control||x.control===c.control));
      // sync fallback: name not available sync; filter by control/date/estado
      return (c.control||'').toLowerCase().includes(q)||c.fecha.includes(q)||(c.estado||'programada').includes(q);
    });
    const users=await Users.all();
    document.getElementById('todas').innerHTML=l.length?`<table class="table"><thead><tr><th>Estudiante</th><th>Fecha</th><th>Hora</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>`+
    l.map(c=>{
      const u=users.find(x=>x.id===c.control||x.control===c.control);
      return `<tr><td>${u?u.nombre:c.control}</td><td>${c.fecha}</td><td>${c.hora}</td><td><span class="badge ${c.estado==='asistida'?'ok':c.estado==='cancelada'?'err':'warn'}">${c.estado||'programada'}</span></td><td>
        <button class="x" data-id="${c.id}" data-act="asistida" style="color:#16a34a">Asistió</button>
        <button class="x" data-id="${c.id}" data-act="inasistida" style="color:#9b2c20">No asistió</button>
      </td></tr>`;
    }).join('')+`</tbody></table>`:'<p class="empty">Sin citas.</p>';
    document.querySelectorAll('#todas .x').forEach(b=>b.onclick=async ()=>{
      const all2=await Citas.all();
      const c=all2.find(x=>x.id==b.dataset.id); if(!c) return;
      if(b.dataset.act==='asistida'){
        if(!confirm('¿Confirmar asistencia?')) return;
        c.estado='asistida'; await Citas.save(all2);
        const u=users.find(x=>x.id===c.control||x.control===c.control);
        if(u){ u.puntos=(u.puntos||0)+10; await Users.update(u); }
        await Actividades.add(u?u.nombre:c.control, 'Asistencia a cita', 10, c.control, c.control);
        Notifs.add(c.control,'✅','Asistencia confirmada','Tu asistencia a la cita del '+fechaLarga(c.fecha,c.hora)+' fue confirmada (+10 pts).');
        toast('Asistencia confirmada'); gestion(); historial();
      } else {
        if(!confirm('¿Marcar inasistencia?')) return;
        c.estado='inasistida'; await Citas.save(all2);
        Notifs.add(c.control,'❌','Inasistencia registrada','Se registró inasistencia a la cita del '+fechaLarga(c.fecha,c.hora)+'.');
        toast('Inasistencia registrada'); gestion(); historial();
      }
    });
  }

  document.getElementById('prev').onclick=()=>{mes=new Date(mes.getFullYear(),mes.getMonth()-1,1);pintarCal()};
  document.getElementById('next').onclick=()=>{mes=new Date(mes.getFullYear(),mes.getMonth()+1,1);pintarCal()};
  btnOk.onclick=async ()=>{
    if(!selFecha||!selHora) return toast('Selecciona fecha y hora');
    const all=await Citas.all();
    if(!editando && all.some(c=>c.control===ctrl&&c.fecha===selFecha&&(!c.estado||c.estado==='programada'))) return toast('Ya tienes una cita ese día');
    const nutriId = nutriSel.value;
    if(editando){
      const c=all.find(x=>x.id==editando);
      if(!c) return;
      if(all.some(x=>x.id!=editando&&x.fecha===selFecha&&x.hora===selHora&&(!x.estado||x.estado==='programada'))) return toast('Horario ocupado');
      c.fecha=selFecha; c.hora=selHora; c.estado='programada';
      await Citas.save(all);
      Notifs.add(ctrl,'📅','Cita modificada','Tu cita se reprogramó al '+fechaLarga(selFecha,selHora)+'.');
      toast('Cita modificada'); editando=null;
    } else {
      if(all.some(c=>c.fecha===selFecha&&c.hora===selHora&&(!c.estado||c.estado==='programada'))) return toast('Horario ocupado');
      all.push({id:Date.now(),control:ctrl,no_control:ctrl,id_nut:nutriId,fecha:selFecha,hora:selHora,razon:'',estado:'programada'});
      await Citas.save(all);
      Notifs.add(ctrl,'📅','Recordatorio de cita','Tu cita es el '+fechaLarga(selFecha,selHora)+'.');
      toast('¡Cita confirmada!');
    }
    selHora=null; pintarHorasAsync(); misCitas(); historial(); gestion();
  };
  // Disponibilidad para nutriólogos/admin
  if(user.rol==='nutriologo'||user.rol==='admin'){
    document.getElementById('dispo').style.display='block';
    const days=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
    const daysDiv=document.getElementById('dispoDays');
    const hoursDiv=document.getElementById('dispoHours');
    daysDiv.innerHTML = days.map((d,i)=>`<label style="margin-right:8px"><input type="checkbox" class="dispo-day" value="${i}"> ${d}</label>`).join('');
    hoursDiv.innerHTML = HORAS.map(h=>`<label style="margin-right:8px"><input type="checkbox" class="dispo-hour" value="${h}"> ${h}</label>`).join('');
    // cargar actual
    const myId = user.id;
    const cur = await Disponibilidad.list(myId);
    document.querySelectorAll('.dispo-day').forEach(cb=>{ cb.checked = cur.some(c=>c.dia_semana==cb.value); });
    document.querySelectorAll('.dispo-hour').forEach(cb=>{ cb.checked = cur.some(c=>c.hora===cb.value); });
    document.getElementById('saveDispo').onclick = async ()=>{
      const selDays = [...document.querySelectorAll('.dispo-day:checked')].map(cb=>parseInt(cb.value));
      const selHours = [...document.querySelectorAll('.dispo-hour:checked')].map(cb=>cb.value);
      const items = [];
      selDays.forEach(d=> selHours.forEach(h=> items.push({dia:d, hora:h})));
      await Disponibilidad.set(myId, items);
      toast('Disponibilidad guardada');
      pintarHorasAsync();
    };
  }
  pintarCal(); pintarHorasAsync(); misCitas(); historial(); gestion();
  document.getElementById('filtroCitas')?.addEventListener('input',gestion);
  document.getElementById('nutriSel')?.addEventListener('change', ()=>{ pintarHorasAsync(); });
});

// expose async pintarHoras? already inside. no-op
