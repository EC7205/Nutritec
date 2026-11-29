window.addEventListener('appReady', async (e) => {
  const {ctrl, toast} = e.detail;
  const cont=document.getElementById('lista');
  async function pintar(){
    const l=Notifs.list(ctrl);
    const rel=f=>{const d=Math.floor((Date.now()-new Date(f))/864e5);return d<1?'Hoy':d===1?'Ayer':`Hace ${d} días`};
    cont.innerHTML=l.length?l.map(n=>`<div class="n ${n.leida?'read':''}" data-id="${n.id}"><span class="ic">${n.icon}</span><div class="t"><b>${n.title}</b><br><small>${n.text}</small></div><small>${rel(n.fecha)}</small><span class="dot"></span></div>`).join(''):'<p class="empty">No tienes notificaciones.</p>';
    cont.querySelectorAll('.n').forEach(el=>el.onclick=()=>{const x=Notifs.list(ctrl);const n=x.find(n=>n.id==el.dataset.id);if(n)n.leida=true;Notifs.save(ctrl,x);pintar()});
  }
  pintar();
});