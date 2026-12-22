// Wyłącznie lokalne QA: prywatny arkusz jest zastąpiony fikcyjnymi danymi w pamięci.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {harness} from './support/google-fixture.mjs';
const fixture=harness();
const requests=[];
const root=resolve('.');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png'};
createServer(async(req,res)=>{
  try {
    const requestUrl=new URL(req.url,'http://localhost');
    const pathname=requestUrl.pathname;
    if(pathname==='/test-api' && req.method==='POST') {
      let body='';for await(const chunk of req) {body+=chunk;if(body.length>500000)throw Error('Too large');}
      const data=JSON.parse(body);
      const scenario=requestUrl.searchParams.get('scenario');
      requests.push({scenario,people:data.people});
      if(scenario==='slow')await new Promise(resolve=>setTimeout(resolve,2000));
      if(scenario==='network'){req.socket.destroy();return;}
      if(scenario==='http'){res.writeHead(503);res.end('Unavailable');return;}
      if(scenario==='json'){res.writeHead(200,{'Content-Type':'application/json'});res.end('not json');return;}
      const failures={version:{ok:false,version:7,code:'VERSION'},setup:{ok:false,version:8,code:'SETUP'},fields:{ok:false,version:8,code:'FIELDS',personIndex:0,fields:['firstName','email']},save:{ok:false,version:8,code:'SAVE'},count:{ok:true,version:8,count:999}};
      if(failures[scenario]){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(failures[scenario]));return;}
      res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(fixture.send(data.people,data)));return;
    }
    if(pathname==='/test-records') {res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(fixture.tables.Zgloszenia));return;}
    if(pathname==='/test-state') {res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({requests,records:fixture.tables}));return;}
    const file=resolve(root,'.'+(pathname==='/'?'/index.html':decodeURIComponent(pathname)));
    if(!file.startsWith(root+sep))throw Error('Invalid path');
    let body=await readFile(file);
    if(pathname==='/config.js'){
      const scenario=new URL(req.headers.referer||'http://localhost').searchParams.get('scenario');
      const supported=['slow','network','http','json','version','setup','fields','save','count'];
      const endpoint=supported.includes(scenario)?'/test-api?scenario='+scenario:'/test-api';
      body=body.toString().replace(/appsScriptUrl:\s*'[^']*'/,"appsScriptUrl: '"+endpoint+"'");
    }
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(body);
  }catch {res.writeHead(400);res.end('Bad request');}
}).listen(4180,'127.0.0.1',()=>console.log('Testy UI: http://127.0.0.1:4180 (dowolni goście, dopisywanie do arkusza w pamięci)'));
