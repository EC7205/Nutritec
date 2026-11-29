// Servidor local de pruebas: sirve el sitio y guarda los datos en data/datos.json
const http=require('http'),fs=require('fs'),path=require('path');
const PORT=3000,ROOT=__dirname,FILE=path.join(ROOT,'data','datos.json');
fs.mkdirSync(path.dirname(FILE),{recursive:true});
if(!fs.existsSync(FILE))fs.writeFileSync(FILE,'{}');
const leer=()=>{try{return JSON.parse(fs.readFileSync(FILE,'utf8'))}catch{return {}}};
const guardar=d=>fs.writeFileSync(FILE,JSON.stringify(d,null,2));
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon'};

http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(u.pathname==='/api/db'){
    const key=u.searchParams.get('key');
    if(req.method==='GET'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(leer()[key]??null))}
    if(req.method==='PUT'){
      let b='';req.on('data',c=>b+=c);
      return req.on('end',()=>{try{const d=leer();d[key]=JSON.parse(b);guardar(d);res.writeHead(204);res.end()}catch{res.writeHead(400);res.end()}});
    }
    res.writeHead(405);return res.end();
  }
  let p=decodeURIComponent(u.pathname);if(p==='/')p='/index.html';
  const full=path.join(ROOT,p);
  if(!full.startsWith(ROOT)||/^[\\/](data|server\.js)/.test(p)){res.writeHead(403);return res.end('Prohibido')}
  fs.readFile(full,(e,buf)=>{
    if(e){res.writeHead(404);return res.end('No encontrado')}
    res.writeHead(200,{'Content-Type':MIME[path.extname(full)]||'application/octet-stream'});res.end(buf);
  });
}).listen(PORT,()=>console.log(`Nutritec en http://localhost:${PORT}\nDatos en: ${FILE}`));
