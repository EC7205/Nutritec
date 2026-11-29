window.addEventListener('appReady', async (e) => {
  const {user} = e.detail;
  document.getElementById('f-nombre').textContent=user.nombre;
  document.getElementById('f-correo').textContent=user.correo;
  document.getElementById('f-control').textContent=user.control||'Pendiente';
});