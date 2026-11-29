const sb = () => window.supabaseClient;

const Session = {
  get:()=>localStorage.getItem('nt_session'),
  set:c=>localStorage.setItem('nt_session',c),
  clear:()=>localStorage.removeItem('nt_session')
};

function mapAlumno(r){ return { ...r, rol:'alumno', id: r.user_id || r.no_control, control: r.no_control, nombre: r.nombre_completo, correo: r.correo_institucional, puntos: r.puntos||0 }; }
function mapNutri(r){ return { ...r, rol:'nutriologo', id: r.id_nut, control: r.id_nut, nombre: r.nombre, correo: r.correo, puntos: 0 }; }
function mapAdmin(r){ return { ...r, rol:'admin', id: r.id_admin, control: r.id_admin, nombre: r.nombre, correo: r.correo, puntos: 0 }; }

const Users = {
  async all(){
    if(!sb()) return [];
    const [a,n,al] = await Promise.all([
      sb().from('admin').select('*'),
      sb().from('nutriologo').select('*'),
      sb().from('alumno').select('*')
    ]);
    // calcular puntos de alumno desde actividad
    const {data: acts} = await sb().from('actividad').select('no_control,puntos');
    const puntosMap = {};
    (acts||[]).forEach(a=>{ if(a.no_control) puntosMap[a.no_control]=(puntosMap[a.no_control]||0)+(a.puntos||0); });
    const alumnos = (al.data||[]).map(r=>{ const m=mapAlumno(r); m.puntos=puntosMap[r.no_control]||0; return m; });
    return [...(a.data||[]).map(mapAdmin), ...(n.data||[]).map(mapNutri), ...alumnos];
  },
  async find(id){
    const users = await Users.all();
    return users.find(u=>(u.id||u.control)===id) || null;
  },
  async save(users){
    const admins = users.filter(u=>u.rol==='admin').map(u=>({ id_admin: u.id_admin||u.id||u.control, nombre: u.nombre, correo: u.correo, contrasena: u.pw }));
    const nutris = users.filter(u=>u.rol==='nutriologo').map(u=>({ id_nut: u.id_nut||u.id||u.control, nombre: u.nombre, correo: u.correo, contrasena: u.pw }));
    const alumnos = users.filter(u=>u.rol==='alumno').map(u=>({ no_control: u.no_control||u.control, user_id: u.user_id||u.id||u.control, nombre_completo: u.nombre, correo_institucional: u.correo, contrasena: u.pw }));
    if(admins.length) await sb().from('admin').upsert(admins, {onConflict:'id_admin'});
    if(nutris.length) await sb().from('nutriologo').upsert(nutris, {onConflict:'id_nut'});
    if(alumnos.length) await sb().from('alumno').upsert(alumnos, {onConflict:'no_control'});
  },
  async update(user){
    const users = await Users.all();
    const idx = users.findIndex(u=>(u.id||u.control)===(user.id||user.control));
    if(idx>=0) users[idx]=user;
    await Users.save(users);
  }
};

const Citas = {
  async all(){
    if(!sb()) return [];
    const {data} = await sb().from('citas').select('*');
    return (data||[]).map(r=>({ ...r, id: r.id_cita, control: r.no_control, estado: r.estado || 'programada' }));
  },
  async save(list){
    if(!sb()) return;
    let defaultNutri = null;
    try {
      const {data} = await sb().from('nutriologo').select('id_nut').limit(1).single();
      defaultNutri = data?.id_nut || null;
    } catch(e){}
    const rows = list.map(c=>({
      id_cita: c.id_cita || c.id,
      no_control: c.no_control || c.control,
      id_nut: c.id_nut || defaultNutri,
      lugar: c.lugar || null,
      fecha: c.fecha,
      hora: c.hora,
      razon: c.razon || '',
      estado: c.estado || 'programada'
    }));
    await sb().from('citas').upsert(rows, {onConflict:'id_cita'});
  }
};

const Notifs = {
  async list(userId){
    if(!sb()) return [];
    const {data} = await sb().from('notificacion').select('*').eq('user_id', userId).order('fecha', {ascending:false});
    return (data||[]).map(r=>({id:r.id, icon:r.icon, title:r.title, text:r.text, fecha:r.fecha, leida:r.leida}));
  },
  async add(userId,icon,title,text){
    if(!sb()) return;
    await sb().from('notificacion').insert({user_id:userId, icon, title, text});
  },
  async save(userId,l){
    if(!sb()) return;
    for(const n of l){
      await sb().from('notificacion').update({leida:n.leida}).eq('id', n.id);
    }
  }
};

const Racha = {
  async get(userId){
    if(!sb()) return {n:0,ult:null};
    const {data} = await sb().from('racha').select('*').eq('user_id', userId).single();
    if(!data) return {n:0,ult:null};
    return {n:data.n, ult:data.ult};
  },
  async set(userId, r){
    if(!sb()) return;
    await sb().from('racha').upsert({user_id:userId, n:r.n, ult:r.ult}, {onConflict:'user_id'});
  }
};

const Actividades = {
  async list(){
    if(!sb()) return [];
    const {data} = await sb().from('actividad').select('*').order('fecha', {ascending:false});
    return data||[];
  },
  async add(usuario, actividad, puntos, userId, noControl){
    if(!sb()) return;
    await sb().from('actividad').insert({user_id:userId, no_control:noControl, usuario, actividad, puntos});
  }
};

const Bloqueos = {
  async list(idNut, fecha){
    if(!sb()) return [];
    const {data} = await sb().from('bloqueo').select('hora').eq('id_nut', idNut).eq('fecha', fecha);
    return (data||[]).map(r=>r.hora);
  },
  async add(idNut, fecha, hora){
    if(!sb()) return;
    await sb().from('bloqueo').insert({id_nut:idNut, fecha, hora});
  },
  async remove(idNut, fecha, hora){
    if(!sb()) return;
    await sb().from('bloqueo').delete().eq('id_nut', idNut).eq('fecha', fecha).eq('hora', hora);
  }
};

const Disponibilidad = {
  async list(idNut){
    if(!sb()) return [];
    const {data} = await sb().from('disponibilidad').select('*').eq('id_nut', idNut);
    return data||[];
  },
  async set(idNut, items){
    if(!sb()) return;
    await sb().from('disponibilidad').delete().eq('id_nut', idNut);
    if(items.length){
      await sb().from('disponibilidad').insert(items.map(it=>({id_nut:idNut, dia_semana:it.dia, hora:it.hora})));
    }
  }
};

const Auth = {
  async signUp(correo, pw, nombre, control){
    const {data, error} = await sb().auth.signUp({email:correo, password:pw});
    if(error) return {data:null, error};
    const user = data.user;
    if(!user) return {data:null, error:{message:'No se pudo crear el usuario'}};
    // crear alumno
    const {error: insErr} = await sb().from('alumno').insert({
      no_control: control,
      user_id: user.id,
      nombre_completo: nombre,
      correo_institucional: correo,
      contrasena: pw
    });
    if(insErr) return {data, error: insErr};
    return {data, error:null};
  },
  async signIn(correo, pw){
    return sb().auth.signInWithPassword({email:correo, password:pw});
  },
  async signOut(){ return sb().auth.signOut(); },
  async getUser(){ const {data:{user}} = await sb().auth.getUser(); return user; },
  async getSession(){ const {data:{session}} = await sb().auth.getSession(); return session; }
};