// Depth in pixels, positive into the surface. All spatial scales follow the short side.
function relief(p,w,h,{color='#aca8a3',depth=55,texture=65,soft=20,invert=false,angle=-.8,seed=13,material=0}={}){
 const n=w*h,s=Math.min(w,h)/1000, z=new Float32Array(n), tmp=new Float32Array(n)
 const rgb=color.slice(1).match(/../g).map(x=>parseInt(x,16))
 const dx=Math.cos(angle),dy=Math.sin(angle),amount=depth*.32*s
 for(let i=0,j=0;i<n;i++,j+=4){
   let l=(p[j]*.27+p[j+1]*.62+p[j+2]*.11)/255
   z[i]=amount*(invert?l:1-l)*p[j+3]/255
 }
 // Separable box passes approximate a rounded bevel.
 function blur(a,b,len,rows,step,stride,r){
   for(let y=0;y<rows;y++){
     let k=y*stride,sum=a[k]*r
     for(let x=0;x<=r;x++)sum+=a[k+Math.min(x,len-1)*step]
     for(let x=0;x<len;x++){
       b[k+x*step]=sum/(2*r+1)
       sum+=a[k+Math.min(len-1,x+r+1)*step]-a[k+Math.max(0,x-r)*step]
     }
   }
 }
 let r=Math.round((.78+soft*soft*.0016)*s)
 if(r)for(let i=0;i<2;i++){
   blur(z,tmp,w,h,1,w,r);blur(tmp,z,h,w,w,1,r)
 }
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const noise=new Float32Array(n)
 function octave(size,amp,stretch=1){
   let u=Math.max(1,size*s*stretch),v=Math.max(1,size*s),cols=Math.ceil(w/u)+1
   let field=new Float32Array(cols*(Math.ceil(h/v)+1))
   for(let i=0;i<field.length;i++)field[i]=(rand()-.5)*amp
   for(let y=0,i=0;y<h;y++){
     let b=y/v|0,t=y/v-b;t*=t*(3-2*t)
     for(let x=0;x<w;x++,i++){
       let a=x/u|0,k=b*cols+a,f=x/u-a;f*=f*(3-2*f)
       noise[i]+=((1-f)*field[k]+f*field[k+1])*(1-t)+((1-f)*field[k+cols]+f*field[k+cols+1])*t
     }
   }
 }
 switch(material){
   case 1: octave(1,.36);octave(3,.84);octave(8,1.4,2);octave(24,2,3);octave(96,4,2);break
   case 2: octave(1,.24);octave(3,.26);octave(9,.48);octave(33,1.7);octave(80,2.6);break
   case 3: octave(1,.08);octave(5,.18,5);octave(12,.72,6);octave(55,2.4);break
   default: octave(1,.58);octave(2,.56);octave(5,.58);octave(13,.74);octave(36,1.2);octave(100,2)
 }
 // Air pockets with raised rims
 for(let m=0;m<[1800,450,180,45][material]*n/(1e6*s*s);m++){
   let cx=rand()*w,cy=rand()*h,R=(.6+4*rand()**5)*s
   for(let y=Math.max(0,Math.floor(cy-R));y<Math.min(h,cy+R);y++)
    for(let x=Math.max(0,Math.floor(cx-R));x<Math.min(w,cx+R);x++){
      let d=((x-cx)**2+(y-cy)**2)/R**2
      if(d<1)noise[y*w+x]+=(1-d)*(1-2*d)*R*1.8/s
    }
 }
 const strength=texture*.01
 for(let i=0;i<n;i++){
   let q=noise[i]
   tmp[i]=z[i]+q*s*strength
 }
 const radii=[1,2,4,7,11,17,25,36].map(t=>[Math.round(t*s*dx),Math.round(t*s*dy),t*s])
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
   let a=i-(x>0),b=i+(x<w-1),c=i-(y>0?w:0),d=i+(y<h-1?w:0)
   let gx=(tmp[b]-tmp[a])*.5,gy=(tmp[d]-tmp[c])*.5
   let diffuse=(.67+gx*dx+gy*dy)/Math.sqrt(1+gx*gx+gy*gy)
   let shadow=0
   for(let j=0;j<radii.length;j++){
     let [u,v,t]=radii[j]
     if(x+u<0||x+u>=w||y+v<0||y+v>=h)break
     shadow=Math.max(shadow,(tmp[i]-tmp[i+u+v*w]-.68*t)/(s*2+t*.35))
   }
   let value=(.46+.83*Math.max(-.22,diffuse))*(1-.53*Math.min(1,shadow))*
     (1-.46*Math.min(1,z[i]/(20*s)))-.046*noise[i]*strength
   if(material===3)value+=.22*Math.pow(Math.max(0,diffuse)/1.204,24)
   for(let k=0;k<3;k++)p[i*4+k]=rgb[k]*value+Math.max(0,value-1)*(255-rgb[k])*.8
   p[i*4+3]=255
 }
 return p
}
if(typeof module!='undefined')module.exports=relief
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=({data:{img,opts}})=>{
   relief(img.data,img.width,img.height,opts)
   self.postMessage(img,[img.data.buffer])
 }
}


