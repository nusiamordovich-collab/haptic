'use strict'
const $=id=>document.getElementById(id),art=$('art'),area=$('area')
let en=false,page='',photos=[],current,preview=false,timer,dirty=true
let W=1600,H=1200,opts={seed:13,angle:-.8},lang=s=>s.split('|')[+en]??s
function tell(s){$('notice').textContent=lang(s);$('message').showModal()}
function language(english){
 en=english
 document.documentElement.lang=en?'en':'ru'
 for(let el of document.querySelectorAll('[data-t]'))el.textContent=lang(el.dataset.t)
 $('ru').classList.toggle('active',!en);$('en').classList.toggle('active',en)
 $('back').textContent=page==='home'?'haptic':lang('вернуться|go back')
 $('width').ariaLabel=lang('ширина|width');$('height').ariaLabel=lang('высота|height')
 if(page==='library')gallery()
}
$('ru').onclick=()=>language(false);$('en').onclick=()=>language(true)
function route(){
 version++
 if(preview)fullscreen(false)
 for(let d of document.querySelectorAll('dialog'))d.close()
 page=location.hash.slice(1)
 if(!['create','about','library'].includes(page))page='home'
 $('grid').replaceChildren();$('large').removeAttribute('src')
 for(let m of document.querySelectorAll('main'))m.hidden=m.id!==page
 document.body.classList.toggle('edit',page==='create')
 language(en);resize();window.scrollTo(0,0)
}
function resize(){
 area.style.setProperty('--ratio',H/W)
 const f=Math.min(area.clientWidth/W,area.clientHeight/H)
 $('frame').style.width=W*f+'px';$('frame').style.height=H*f+'px'
}
window.onresize=resize
for(let id of ['width','height'])$(id).onchange=()=>{
 let w=Math.round(+$('width').value),h=Math.round(+$('height').value)
 if(Math.min(w,h)<64||Math.max(w,h)>4096||w*h>9437184)
   tell('от 64 до 4096 пикселей на сторону, всего до 9 437 184 пикселей|64 to 4096 pixels per side, up to 9,437,184 pixels total')
 else{W=w;H=h}
 $('width').value=W;$('height').value=H;resize();update()
}
function dims(p){
 const f=Math.min(W/p.img.width,H/p.img.height)*p.scale/100
 return [p.img.width*f,p.img.height*f]
}
let job
function render(f=1,background=false){
 clearTimeout(timer)
 job?.terminate();job=null
 if(!photos.length)return
 const canvas=background?document.createElement('canvas'):art
 canvas.width=Math.round(W*f);canvas.height=Math.round(H*f)
 let ctx=canvas.getContext('2d',{willReadFrequently:true})
 for(let p of photos){
   let [w,h]=dims(p)
   ctx.setTransform(f,0,0,f,p.x*canvas.width,p.y*canvas.height)
   ctx.rotate(p.rotation*Math.PI/180)
   ctx.drawImage(p.img,-w/2,-h/2,w,h)
 }
 let img=ctx.getImageData(0,0,canvas.width,canvas.height)
 if(background&&location.protocol!=='file:'&&window.Worker){
   job=new Worker('relief.js')
   job.onmessage=({data})=>{
     art.width=data.width;art.height=data.height
     art.getContext('2d').putImageData(data,0,0)
     dirty=false;job.terminate();job=null
   }
   job.onerror=()=>render()
   job.postMessage({img,opts},[img.data.buffer])
   return
 }
 if(background){art.width=canvas.width;art.height=canvas.height;ctx=art.getContext('2d')}
 relief(img.data,art.width,art.height,opts)
 ctx.putImageData(img,0,0)
 dirty=f!==1
}
let pending=false
function update(){
 job?.terminate();job=null
 dirty=true;clearTimeout(timer)
 if(!pending){
   pending=true
   requestAnimationFrame(()=>{
     pending=false
     if(!dirty||!photos.length)return
     render(Math.min(1,580/Math.max(W,H)))
     if(dirty)timer=setTimeout(()=>render(1,true),270)
   })
 }
}
function select(p){
 current=p
 $('upload').hidden=!!p
 for(let el of [art,$('add'),$('layers')])el.hidden=!p
 resize()
 if(!p)return
 $('layer').replaceChildren(...photos.map((item,i)=>new Option(String(i+1),i,false,item===p)))
 for(let id of ['scale','rotation'])$(id).value=p[id]
}
$('layer').onchange=e=>select(photos[e.target.value])
$('remove').onclick=()=>{current.img.close();photos.splice(photos.indexOf(current),1);select(photos.at(-1));update()}
for(let id of ['scale','rotation'])$(id).oninput=e=>{current[id]=+e.target.value;update()}
$('upload').onclick=$('add').onclick=()=>$('files').click()
$('files').onchange=async e=>{
 let files=[...e.target.files];e.target.value=''
 for(let file of files){
   try{
     let b=new Uint8Array(await file.slice(0,12).arrayBuffer())
     if(!['image/jpeg','image/webp','image/avif'].includes(file.type)||b[0]===137)throw Error()
     let img=await createImageBitmap(file)
     if(img.width>4096||img.height>4096){
       let f=4096/Math.max(img.width,img.height)
       const small=await createImageBitmap(img,{resizeWidth:Math.round(img.width*f),resizeHeight:Math.round(img.height*f)})
       img.close();img=small
     }
     photos.push({img,x:.5,y:.5,scale:photos.length?60:100,rotation:0})
     select(photos.at(-1));update()
   }catch{tell('выберите фотографию jpeg, webp или avif|choose a jpeg, webp or avif photo')}
 }
}
let drag
function point(e){
 let r=art.getBoundingClientRect()
 return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]
}
art.onpointerdown=e=>{
 if(preview||!e.isPrimary)return
 let [x,y]=point(e)
 let p=photos.findLast(p=>{
   let a=p.rotation*Math.PI/180,u=(x-p.x)*W,v=(y-p.y)*H,[w,h]=dims(p)
   return Math.abs(u*Math.cos(a)+v*Math.sin(a))<=w/2&&Math.abs(v*Math.cos(a)-u*Math.sin(a))<=h/2
 })
 if(p){select(p);drag=[x-p.x,y-p.y];art.setPointerCapture(e.pointerId)}
}
art.onpointermove=e=>{
 if(!drag||!art.hasPointerCapture(e.pointerId))return
 let [x,y]=point(e)
 current.x=Math.min(1,Math.max(0,x-drag[0]));current.y=Math.min(1,Math.max(0,y-drag[1]));update()
}
art.onlostpointercapture=()=>drag=null
function fullscreen(on){
 preview=on;document.body.classList.toggle('preview',on);resize()
 if(on)area.requestFullscreen?.().catch(()=>{})
 else if(document.fullscreenElement)document.exitFullscreen()
}
$('full').onclick=()=>fullscreen(true)
area.addEventListener('click',e=>{if(preview){e.stopPropagation();fullscreen(false)}},true)
document.onfullscreenchange=()=>{if(!document.fullscreenElement)fullscreen(false);resize()}
document.onkeydown=e=>{if(e.key==='Escape'&&preview)fullscreen(false)}
const presets=[['#aca8a3',55,65,20],['#77797d',63,73,25],['#b97255',65,62,39],['#94a080',73,58,54]]
const controls=['color','depth','texture','soft']
const mats=[...$('materials').children]
mats.forEach((el,m)=>el.onclick=()=>{
 opts.material=m
 mats.forEach(b=>b.classList.toggle('chosen',b===el))
 controls.forEach((id,k)=>$(id).value=opts[id]=presets[m][k])
 update()
})
for(let id of controls)$(id).oninput=e=>{opts[id]=id==='color'?e.target.value:+e.target.value;update()}
$('invert').onchange=e=>{opts.invert=e.target.checked;update()}
$('random').onclick=()=>{opts.seed=Math.random()*4294967296>>>0;update()}
const light=$('light')
function turn(a){
 opts.angle=a
 light.firstChild.style.left=(50+50*Math.cos(a))+'%'
 light.firstChild.style.top=(50+50*Math.sin(a))+'%'
 light.setAttribute('aria-valuenow',Math.round((a*180/Math.PI%360+360)%360))
 update()
}
light.onpointerdown=e=>{light.setPointerCapture(e.pointerId);light.onpointermove(e)}
light.onpointermove=e=>{
 if(light.hasPointerCapture(e.pointerId)){
   let r=light.getBoundingClientRect()
   turn(Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2))
 }
}
light.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();turn(opts.angle+(/Right|Down/.test(e.key)?.1:-.1))}}
mats[0].click();turn(opts.angle)
function ready(){
 if(!photos.length){tell('сначала загрузите фото|upload a photo first');return false}
 if(dirty)render()
 return true
}
$('download').onclick=()=>{
 if(!ready())return
 art.toBlob(blob=>{
   let a=document.createElement('a')
   a.href=URL.createObjectURL(blob);a.download='haptic.png';document.body.append(a);a.click();a.remove()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 })
}

let version=0
async function gallery(){
 const id=++version
 const grid=$('grid'),status=$('status')
 grid.replaceChildren()
 status.textContent=lang('загрузка…|loading…')
 try{
   const r=await fetch('gallery.json',{cache:'no-cache'})
   if(!r.ok)throw Error()
   const files=await r.json()
   if(id!==version)return
   const works=files.map(path=>/^\/?(work-(\d{3,6})\.(?:png|jpe?g|webp))$/i.exec(path))
     .filter(Boolean).sort((a,b)=>Number(a[2])-Number(b[2]))
   status.textContent=works.length?'':lang('в библиотеке пока нет работ|the library is empty')
   for(const [,file,num] of works){
     const fig=document.createElement('figure'),btn=document.createElement('button')
     const img=new Image(),caption=document.createElement('figcaption')
     const author=lang('Настя Мордович|Nastya Mordovich')
     img.alt=lang('работа |work ')+num
     img.loading='lazy'
     img.src=file
     btn.onclick=()=>{$('large').src=img.src;$('large').alt=img.alt;$('viewer').showModal()}
     caption.textContent=num+'  '+author
     btn.append(img);fig.append(btn,caption);grid.append(fig)
   }
 }catch{
   if(id===version)status.textContent=location.protocol==='file:'?
     lang('библиотека доступна на GitHub Pages|the library is available on GitHub Pages'):
     lang('не удалось загрузить библиотеку. обновите страницу позже|could not load the library. please refresh later')
 }
}
$('viewer').onclick=()=>$('viewer').close()
window.onhashchange=route;route()
