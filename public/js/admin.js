const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const CATS=['library','home','words','speaking','listening','reading','grammar','writing','videos'];
const select=id=>`<label>কোন section-এ দেখাবে<select id="${id}">${CATS.map(c=>`<option>${c}</option>`).join('')}</select></label>`;
$('#main').innerHTML=`<label>Admin password<input id="pw" type="password"></label>
<form class="card" id="up"><h2>File upload (PDF, audio, video, image, text)</h2>${select('c1')}<label>Title<input id="t1"></label><input id="file" type="file" required accept=".pdf,.mp3,.m4a,.wav,.ogg,.mp4,.webm,.txt,.jpg,.png"><progress id="bar" value="0" max="1"></progress><button class="main">Upload</button></form>
<form class="card" id="note"><h2>Reading, প্রশ্ন, word বা video link যোগ করুন</h2>${select('c2')}<label>Title<input id="t2" required></label><label>লেখা<textarea id="body" rows="6"></textarea></label><label>Link (https)<input id="url" type="url"></label><button class="main">Save</button></form><div id="list"></div>`;
const head=()=>({'x-admin-password':$('#pw').value});
async function load(){const x=await(await fetch('/api/items')).json();$('#list').innerHTML=x.map(i=>`<div class="card"><b>${esc(i.title)}</b> (${esc(i.category)}) <button data-del="${esc(i.id)}">মুছুন</button></div>`).join('')}
$('#up').onsubmit=e=>{e.preventDefault();const f=$('#file').files[0],x=new XMLHttpRequest();
 x.open('POST','/api/upload?'+new URLSearchParams({name:f.name,title:$('#t1').value,category:$('#c1').value}));
 x.setRequestHeader('x-admin-password',$('#pw').value);
 x.upload.onprogress=v=>{$('#bar').value=v.loaded/v.total};
 x.onload=()=>{if(x.status===200){$('#up').reset();load();alert('Upload হয়েছে')}else alert('হয়নি: '+x.responseText)};
 x.onerror=()=>alert('Server-এ পৌঁছানো যায়নি');x.send(f)};
$('#note').onsubmit=async e=>{e.preventDefault();const r=await fetch('/api/items',{method:'POST',headers:head(),body:JSON.stringify({kind:'note',category:$('#c2').value,title:$('#t2').value,text:$('#body').value,url:$('#url').value})});if(r.ok){$('#note').reset();load();alert('Save হয়েছে')}else alert('হয়নি। Password দেখুন।')};
$('#list').onclick=async e=>{const id=e.target.dataset.del;if(!id||!confirm('মুছে ফেলবেন?'))return;const r=await fetch('/api/items?id='+id,{method:'DELETE',headers:head()});if(r.ok)load();else alert('Password দেখুন')};
load();
