/* Motor 3D da Cidade VUPT, em WebGL 2, sem bibliotecas. As lojas chegam em opt.lojas. */
export function CidadeVupt(root,opt){
opt=opt||{};
const cv=root.querySelector('canvas'),$=s=>root.querySelector('[data-c="'+s+'"]');
const gl=cv.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
if(!gl){return null}
/* ---------- matematica */
const I=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const mul=(a,b)=>{const o=[];for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
const T=(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1],SC=(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1];
const RY=a=>{const c=Math.cos(a),s=Math.sin(a);return[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]},RX=a=>{const c=Math.cos(a),s=Math.sin(a);return[1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]},RZ=a=>{const c=Math.cos(a),s=Math.sin(a);return[c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],nz=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]};
const persp=(f,a,n,r)=>{const t=1/Math.tan(f/2);return[t/a,0,0,0,0,t,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0]};
const orto=(s,n,r)=>[1/s,0,0,0,0,1/s,0,0,0,0,-2/(r-n),0,0,0,-(r+n)/(r-n),1];
const look=(e,c,u)=>{const z=nz(sub(e,c)),x=nz(cr(u,z)),y=cr(z,x);return{m:[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dt(x,e),-dt(y,e),-dt(z,e),1],x,y,z}};
const lerp=(a,b,t)=>a+(b-a)*t,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const lin=v=>Math.pow(v/255,2.2),CC={},cor=h=>CC[h]||(CC[h]=[1,3,5].map(i=>lin(parseInt(h.slice(i,i+2),16))));
let sd=11;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},pick=a=>a[Math.floor(rnd()*a.length)];
/* ---------- construtor de malha: pos3 nor3 cor3 mat1 uv2 */
class Malha{
constructor(){this.v=[];this.st=[];this.m=I()}
em(m,f){this.st.push(this.m);this.m=mul(this.m,m);f();this.m=this.st.pop();return this}
p(a){const m=this.m;return[m[0]*a[0]+m[4]*a[1]+m[8]*a[2]+m[12],m[1]*a[0]+m[5]*a[1]+m[9]*a[2]+m[13],m[2]*a[0]+m[6]*a[1]+m[10]*a[2]+m[14]]}
d(a){const m=this.m;return nz([m[0]*a[0]+m[4]*a[1]+m[8]*a[2],m[1]*a[0]+m[5]*a[1]+m[9]*a[2],m[2]*a[0]+m[6]*a[1]+m[10]*a[2]])}
vx(p,n,c,k,u,w){this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],k,u,w)}
tri(a,b,c,h,k=0){const q=cor(h);a=this.p(a);b=this.p(b);c=this.p(c);const n=nz(cr(sub(b,a),sub(c,a)));this.vx(a,n,q,k,0,0);this.vx(b,n,q,k,0,0);this.vx(c,n,q,k,0,0)}
quad(a,b,c,d,h,k=0,u=[0,0,1,1]){const q=cor(h);a=this.p(a);b=this.p(b);c=this.p(c);d=this.p(d);const n=nz(cr(sub(b,a),sub(d,a)));
this.vx(a,n,q,k,u[0],u[3]);this.vx(b,n,q,k,u[2],u[3]);this.vx(c,n,q,k,u[2],u[1]);this.vx(a,n,q,k,u[0],u[3]);this.vx(c,n,q,k,u[2],u[1]);this.vx(d,n,q,k,u[0],u[1])}
/* caixa: centro x,z; base y */
box(x,y,z,w,h,d,c,k=0){const a=x-w/2,b=x+w/2,e=y+h,f=z-d/2,g=z+d/2;
this.quad([a,y,g],[b,y,g],[b,e,g],[a,e,g],c,k);this.quad([b,y,f],[a,y,f],[a,e,f],[b,e,f],c,k);this.quad([b,y,g],[b,y,f],[b,e,f],[b,e,g],c,k);this.quad([a,y,f],[a,y,g],[a,e,g],[a,e,f],c,k);this.quad([a,e,g],[b,e,g],[b,e,f],[a,e,f],c,k);if(y>.4)this.quad([a,y,f],[b,y,f],[b,y,g],[a,y,g],c,k)}
/* caixa chanfrada */
rb(x,y,z,w,h,d,c,r=.18,k=0){const X=w/2,Z=d/2,s=[[X-r,Z],[X,Z-r],[X,r-Z],[X-r,-Z],[r-X,-Z],[-X,r-Z],[-X,Z-r],[r-X,Z]],t=[[X-r,Z-r],[X-r,Z-r],[X-r,r-Z],[X-r,r-Z],[r-X,r-Z],[r-X,r-Z],[r-X,Z-r],[r-X,Z-r]],P=(q,yy)=>[x+q[0],yy,z+q[1]];
for(let i=0;i<8;i++){const j=(i+1)%8;this.quad(P(s[i],y),P(s[j],y),P(s[j],y+h-r),P(s[i],y+h-r),c,k);this.quad(P(s[i],y+h-r),P(s[j],y+h-r),P(t[j],y+h),P(t[i],y+h),c,k)}
this.quad([x-X+r,y+h,z+Z-r],[x+X-r,y+h,z+Z-r],[x+X-r,y+h,z-Z+r],[x-X+r,y+h,z-Z+r],c,k);if(y>.4)this.quad([x-X,y,z-Z],[x+X,y,z-Z],[x+X,y,z+Z],[x-X,y,z+Z],c,k)}
cyl(x,y,z,r0,r1,h,c,n=16,k=0,cap=1){const q=cor(c),s=(r0-r1)/h;for(let i=0;i<n;i++){const a=i/n*6.28318,b=(i+1)/n*6.28318,A=[Math.sin(a),Math.cos(a)],B=[Math.sin(b),Math.cos(b)];
const p=[[x+A[0]*r0,y,z+A[1]*r0],[x+B[0]*r0,y,z+B[1]*r0],[x+B[0]*r1,y+h,z+B[1]*r1],[x+A[0]*r1,y+h,z+A[1]*r1]].map(v=>this.p(v)),na=this.d([A[0],s,A[1]]),nb=this.d([B[0],s,B[1]]);
[[0,na],[1,nb],[2,nb],[0,na],[2,nb],[3,na]].forEach(e=>this.vx(p[e[0]],e[1],q,k,0,0));
if(cap){if(r1>.01)this.tri([x,y+h,z],[x+A[0]*r1,y+h,z+A[1]*r1],[x+B[0]*r1,y+h,z+B[1]*r1],c,k);if(y>.4)this.tri([x,y,z],[x+B[0]*r0,y,z+B[1]*r0],[x+A[0]*r0,y,z+A[1]*r0],c,k)}}}
/* esfera achatavel, com corte lo..hi em -1..1 */
sph(x,y,z,rx,ry,rz,c,n=14,lo=-1,hi=1,k=0){const q=cor(c),m=Math.max(4,Math.round(n/2)),t0=Math.asin(lo),t1=Math.asin(hi),P=(i,j)=>{const t=lerp(t0,t1,j/m),a=i/n*6.28318,o=[Math.cos(t)*Math.sin(a),Math.sin(t),Math.cos(t)*Math.cos(a)];return[this.p([x+o[0]*rx,y+o[1]*ry,z+o[2]*rz]),this.d([o[0]/rx,o[1]/ry,o[2]/rz])]};
for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=P(i,j),b=P(i+1,j),e=P(i+1,j+1),f=P(i,j+1);[a,b,e,a,e,f].forEach(v=>this.vx(v[0],v[1],q,k,0,0))}}
tor(R,r,c,a0=0,a1=6.28318,n=28,k=0){const q=cor(c),m=10,P=(i,j)=>{const a=lerp(a0,a1,i/n),b=j/m*6.28318,o=[Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b)];return[this.p([Math.cos(a)*R+o[0]*r,Math.sin(a)*R+o[1]*r,o[2]*r]),this.d(o)]};
for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=P(i,j),b=P(i+1,j),e=P(i+1,j+1),f=P(i,j+1);[a,b,e,a,e,f].forEach(v=>this.vx(v[0],v[1],q,k,0,0))}}
/* telhado duas aguas; cumeeira no eixo x */
telha(x,y,z,w,h,d,c,o=.5,wall){const a=x-w/2-o,b=x+w/2+o,f=z+d/2+o,g=z-d/2-o,l=y-h*o/(d/2),e=.22;
this.quad([a,l,f],[b,l,f],[b,y+h,z],[a,y+h,z],c);this.quad([b,l,g],[a,l,g],[a,y+h,z],[b,y+h,z],c);this.quad([a,l-e,f],[b,l-e,f],[b,l,f],[a,l,f],c);this.quad([a,l-e,g],[b,l-e,g],[b,l,g],[a,l,g],c);
for(const s of[a,b]){this.quad([s,l-e,f],[s,l,f],[s,y+h,z],[s,y+h-e,z],c);this.quad([s,l-e,g],[s,l,g],[s,y+h,z],[s,y+h-e,z],c)}
if(wall)for(const s of[x-w/2,x+w/2])this.tri([s,y,z+d/2],[s,y,z-d/2],[s,y+h,z],wall)}
/* toldo listrado */
toldo(x,y,z,w,h,d,c1,c2,n=9){const s=w/n;for(let i=0;i<n;i++){const a=x-w/2+i*s,b=a+s,c=i%2?c2:c1;this.quad([a,y-h,z+d],[b,y-h,z+d],[b,y,z],[a,y,z],c);const m=(a+b)/2,q=y-h;
this.quad([a,q-.34,z+d],[b,q-.34,z+d],[b,q,z+d],[a,q,z+d],c);this.tri([a,q-.34,z+d],[m,q-.62,z+d],[b,q-.34,z+d],c)}}
placa(x,y,z,w,h,i,ry=0){this.em(mul(T(x,y,z),RY(ry)),()=>{const v0=i/16,v1=(i+1)/16;this.quad([-w/2,0,0],[w/2,0,0],[w/2,h,0],[-w/2,h,0],'#ffffff',2,[0,v0,1,v1])})}
vidro(x,y,z,w,h,fr='#ffffff',c='#9fd3e8'){this.box(x,y-.12,z,w+.24,h+.24,.16,fr);this.box(x,y,z+.03,w,h,.16,c,1)}
porta(x,z,w,h,c,g='#9fd3e8'){this.box(x,.3,z,w+.3,h+.15,.18,'#ffffff');this.box(x,.3,z+.05,w,h,.18,c);this.box(x,.3+h*.3,z+.09,w*.66,h*.6,.18,g,1);this.sph(x+w*.4,.3+h*.45,z+.2,.09,.09,.09,'#ffd24a',6)}
}
/* ---------- lojas: frente em z=0 virada para +z, fundo ate -10 */
const LO=[
{id:'sabor',n:'Sabor da Praça',cat:'Lanches',c1:'#e0303a',c2:'#a3121e',w:'#fff0db',m:'lanche',st:'Aberta até 23h'},
{id:'flor',n:'Ateliê Flor',cat:'Moda',c1:'#ef4f86',c2:'#b3245a',w:'#fff5f8',m:'moda',st:'Aberta até 18h'},
{id:'mercado',n:'Mercadinho Boa Vista',cat:'Mercado',c1:'#12a05a',c2:'#07663a',w:'#eef9ef',m:'mercado',st:'Aberta até 20h'},
{id:'acai',n:'Açaí da Serra',cat:'Açaí e sucos',c1:'#8a34a0',c2:'#561a65',w:'#f6eafa',m:'acai',st:'Aberta até 22h'},
{id:'papel',n:'Papel e Cor',cat:'Papelaria',c1:'#f7702f',c2:'#c0480f',w:'#fff3e8',m:'papel',st:'Abre amanhã às 8h'},
{id:'som',n:'Som e Cia',cat:'Eletrônicos',c1:'#2f6bf5',c2:'#1a3f9e',w:'#2a2f52',m:'som',st:'Aberta até 18h'},
{id:'casa',n:'Casa Firme',cat:'Construção',c1:'#1597c4',c2:'#0a6c8c',w:'#e9f4f7',m:'casa',st:'Aberta até 17h'},
{id:'vida',n:'Farmácia Vida',cat:'Farmácia',c1:'#13a68f',c2:'#08705f',w:'#ffffff',m:'farmacia',st:'Aberta até 22h'},
{id:'trigo',n:'Padaria Trigo Bom',cat:'Padaria',c1:'#d98a35',c2:'#8f5216',w:'#fbe9cc',m:'padaria',st:'Aberta até 20h'},
{id:'pet',n:'Pet Amigo',cat:'Pet shop',c1:'#ffc52e',c2:'#c98a00',w:'#e2f6f4',m:'pet',st:'Aberta até 18h'}];
if(opt.lojas)LO.splice(0,LO.length,...opt.lojas.slice(0,12));
const PLACAS=LO.map(l=>[l.n,l.c1,l.id==='pet'?'#19194c':'#ffffff']);while(PLACAS.length<12)PLACAS.push(['','#19194c','#ffffff']);PLACAS.push(...[['Sua loja aqui','#c5f808','#19194c'],['VUPT','#451fc1','#ffffff'],['Praça da Matriz','#19194c','#ffffff'],['Minha loja','#451fc1','#ffffff']]);
const arv=(b,x,z,s=1,t=0)=>{b.cyl(x,.2,z,.24*s,.17*s,1.9*s,'#7a4a2a',7);const g=t?['#2f8f3c','#3faa49','#59c159']:['#3a9a3e','#57b84a','#7bcf55'];b.sph(x,2.9*s,z,1.5*s,1.25*s,1.5*s,g[0],9);b.sph(x+.5*s,3.7*s,z+.3*s,1.1*s,.95*s,1.1*s,g[1],8);b.sph(x-.4*s,4.2*s,z-.1*s,.75*s,.65*s,.75*s,g[2],7)};
const palma=(b,x,z,s=1)=>{for(let i=0;i<5;i++)b.cyl(x+i*.09*s,.2+i*1.05*s,z,(.26-i*.025)*s,(.22-i*.025)*s,1.12*s,i%2?'#a8794a':'#94673b',7);const X=x+.42*s,Y=5.45*s;for(let i=0;i<8;i++)b.em(mul(T(X,Y,z),RY(i*.785)),()=>{b.quad([-.34*s,0,0],[.34*s,0,0],[.5*s,.55*s,1.4*s],[-.5*s,.55*s,1.4*s],'#3faa49');b.quad([-.5*s,.55*s,1.4*s],[.5*s,.55*s,1.4*s],[.05*s,-.35*s,2.9*s],[-.05*s,-.35*s,2.9*s],'#2f8f3c')});b.sph(X,Y-.2*s,z+.25*s,.24*s,.24*s,.24*s,'#8a5a2b',7)};
const vaso=(b,x,z,c)=>{b.cyl(x,.3,z,.34,.46,.7,c,10);b.sph(x,1.35,z,.6,.6,.6,'#3faa49',8)};
const mesa=(b,x,z,c)=>{b.cyl(x,.3,z,.07,.07,2.6,'#e9e6f5',6);b.cyl(x,1.05,z,.75,.75,.09,'#ffffff',12);for(let i=0;i<8;i++){const a=i*.7854,d=a+.7854,f=k=>[x+Math.sin(k)*1.6,2.35,z+Math.cos(k)*1.6];b.tri([x,3.1,z],f(a),f(d),i%2?'#ffffff':c)}for(const s of[-1,1]){b.cyl(x+s*1.15,.3,z,.3,.3,.5,c,9)}};
const GIG={ // esculturas de telhado
lanche(b){b.sph(0,1.55,0,2.3,1.7,2.3,'#eda24a',18,0,1);b.cyl(0,1.3,0,2.35,2.3,.26,'#d98a35',18);for(let i=0;i<9;i++){const a=i*.7,r=.5+(i%3)*.55;b.sph(Math.sin(a*2.3)*r,2.98-r*r*.28,Math.cos(a*2.3)*r,.13,.09,.13,'#fff3d8',6)}b.cyl(0,1.08,0,2.65,2.5,.2,'#6cc22d',11);b.box(0,.92,0,3.7,.14,3.7,'#ffc933');b.em(RY(.785),()=>b.box(0,.94,0,3.5,.12,3.5,'#ffd75e'));b.cyl(0,.5,0,2.4,2.45,.45,'#7a3b1c',18);b.cyl(0,-.1,0,2.05,2.3,.62,'#eda24a',18)},
moda(b){b.cyl(0,0,0,1.75,.42,2.3,'#ef4f86',18);b.cyl(0,2.3,0,.5,.5,.22,'#ffd3e2',14);b.cyl(0,2.5,0,.42,.72,1.15,'#ef4f86',14);for(const s of[-1,1])b.em(mul(T(s*.5,3.6,0),RZ(-s*.15)),()=>b.box(0,0,0,.16,.6,.2,'#ef4f86'));b.em(T(0,4.35,0),()=>b.tor(.32,.07,'#ffd24a',0,4.6,14))},
mercado(b){b.cyl(0,0,0,1.5,2.1,1.6,'#c98a4a',14);b.cyl(0,1.5,0,2.15,2.15,.22,'#a56a30',14);b.sph(-.8,1.95,.3,.8,.8,.8,'#e0303a',10);b.sph(.8,1.95,.5,.75,.75,.75,'#ff9a2b',10);b.sph(.1,2.15,-.6,.95,.95,.95,'#6cc22d',10);b.sph(.1,2.5,.6,.65,.65,.65,'#ffd24a',9);b.em(mul(T(-1,2.4,-.4),RZ(.5)),()=>b.cyl(0,0,0,.2,.14,1.9,'#e8c27a',8));b.em(T(0,1.5,0),()=>b.tor(1.95,.12,'#a56a30',0,3.14159,20))},
acai(b){b.cyl(0,0,0,1.5,2.45,1.7,'#ffffff',20);b.cyl(0,.55,0,1.86,2.1,.55,'#c5f808',20,0,0);b.sph(0,1.65,0,2.4,1.25,2.4,'#4b1550',18,0,1);for(let i=0;i<5;i++){const a=i*1.257;b.em(mul(T(Math.sin(a)*1.35,2.55,Math.cos(a)*1.35),mul(RY(a),RX(.6))),()=>{b.cyl(0,0,0,.42,.42,.2,'#fff0b8',12);b.cyl(0,.2,0,.16,.16,.03,'#e9cf6a',8)})}b.sph(0,2.95,0,.45,.55,.45,'#e0303a',10);b.em(mul(T(1.2,2.2,-.5),RZ(-.5)),()=>{b.cyl(0,0,0,.09,.09,2.2,'#ffd24a',8);b.sph(0,2.4,0,.32,.45,.14,'#ffd24a',8)})},
papel(b){for(const s of[-1,1])b.em(RZ(s*-.28),()=>{b.box(s*1.55,.2,0,3.1,.22,3.6,'#f7702f');b.box(s*1.5,.42,0,2.9,.4,3.3,'#ffffff');for(let i=0;i<4;i++)b.box(s*1.5,.83,-1.1+i*.72,2.1,.03,.12,'#9db7ee')})},
som(b){b.em(T(0,.8,0),()=>b.tor(2,.3,'#19194c',0,3.14159,24));for(const s of[-1,1])b.em(mul(T(s*2,.6,0),RZ(1.5708)),()=>{b.cyl(0,-.45,0,1.05,1.05,.9,'#2f6bf5',16);b.cyl(0,-.56,0,.8,.8,1.12,'#c5f808',16,3)})},
casa(b){b.cyl(0,0,0,1.6,1.6,2.7,'#dbe4ee',20);b.cyl(0,.55,0,1.64,1.64,1.4,'#1597c4',20,0,0);b.cyl(0,2.6,0,1.72,1.72,.2,'#b9c6d6',20);b.cyl(0,2.7,0,1.45,1.45,.14,'#ffc52e',20);for(let i=0;i<4;i++){const a=.2+i*.42;b.box(Math.sin(a)*1.68,2.7-1.1-(i%2)*.5,Math.cos(a)*1.68,.42,1.2+(i%2)*.5,.2,'#ffc52e')}b.em(mul(T(0,2.7,0),RY(.5)),()=>b.tor(1.72,.07,'#7e8a9c',0,3.14159,20))},
farmacia(b){b.box(0,0,0,.3,.6,.3,'#dfe8ee');b.rb(0,1.6,0,3.9,1.35,.8,'#19c9ac',.1,3);b.rb(0,.32,0,1.35,3.9,.82,'#19c9ac',.1,3)},
padaria(b){b.em(mul(T(0,1.1,0),RY(.25)),()=>{b.sph(0,0,0,3.1,1.35,1.4,'#d98a35',18);for(let i=-2;i<3;i++)b.em(mul(T(i*1.02,.98-Math.abs(i)*.16,0),mul(RY(.5),RZ(-i*.16))),()=>b.rb(0,0,0,.34,.36,1.7-Math.abs(i)*.3,'#fbe3be',.1))})},
pet(b){b.em(T(0,1.1,0),()=>{b.rb(0,-.42,0,3.4,.85,.8,'#ffffff',.2);for(const s of[-1,1])for(const u of[-1,1])b.sph(s*1.8,u*.45,0,.68,.68,.55,'#ffffff',12)})},
nada(){}};
function frente(b,o,W,H){b.toldo(0,H,.05,W,1.05,1.7,o.c1,'#ffffff',Math.round(W/1.15)|1)}
const MOD={
lanche(b,o){b.rb(0,.25,-5,12,4.6,9.6,o.w,.5);b.box(0,.25,-5,12.1,.7,9.7,o.c2);b.rb(0,4.7,-5,12.6,.9,10.2,o.c1,.25);b.box(0,5.05,.2,12.3,.16,.12,'#ffe9a8',3);b.vidro(-2.6,1.2,0,5.6,2.1);b.porta(3.4,0,1.9,3,o.c1);frente(b,o,11.6,4.55);b.rb(0,5.5,-.6,9.6,1.7,.5,o.c1,.15);b.placa(0,5.62,-.33,9.2,1.4,o.i);b.cyl(-2.6,5.6,-5.2,.35,.35,1.2,o.c2,10);b.em(T(-2.6,6.9,-5.2),()=>GIG[o.g||'lanche'](b));mesa(b,-4.2,3,o.c1);mesa(b,.2,3.1,o.c1)},
moda(b,o){b.rb(0,.25,-5,11.4,8.2,9.4,o.w,.35);b.rb(0,4.6,-5,11.9,.45,9.9,o.c1,.15);b.rb(0,8.3,-5,12,.5,10,o.c2,.15);b.vidro(-2.9,.75,0,4.6,3.3,o.c1);b.vidro(4.05,.75,0,2.2,3.3,o.c1);b.porta(1.35,0,1.8,3.2,o.c2);for(const x of[-3.6,0,3.6]){b.vidro(x,5.7,-.3,2,1.9,o.c1);b.box(x,5.5,.1,2.5,.16,.7,o.c1);for(let k=-2;k<3;k++)b.sph(x+k*.45,5.8,.25,.2,.2,.2,k%2?'#ffd24a':'#ef4f86',6)}
for(const x of[-4.2,-1.8]){b.cyl(x,.7,.5,.5,.16,1.2,x<-3?'#451fc1':'#ffc52e',10);b.cyl(x,1.9,.5,.16,.3,.6,x<-3?'#451fc1':'#ffc52e',10);b.sph(x,2.85,.5,.2,.26,.2,'#e7c3a4',8)}
b.toldo(0,5,.05,11,.8,1.3,o.c1,'#ffffff',11);b.rb(0,8.7,-1.2,8.6,1.6,.4,o.c1,.12);b.placa(0,8.82,-.98,8.2,1.35,o.i);b.em(T(0,8.8,-5.6),()=>GIG[o.g||'moda'](b));vaso(b,-5,1.2,o.c1);vaso(b,5,1.2,o.c1)},
mercado(b,o){b.rb(0,.25,-5,13.4,4.8,9.6,o.w,.2);b.box(0,.25,-5,13.5,1,9.7,o.c1);for(let i=0;i<10;i++){const a=i/10*3.14159,d=(i+1)/10*3.14159,P=(k,z)=>[Math.cos(k)*7,5+Math.sin(k)*2.6,z];b.quad(P(a,.5),P(d,.5),P(d,-10.3),P(a,-10.3),i%2?o.c1:o.c2);b.tri([0,5,.3],P(a,.3),P(d,.3),o.w);b.tri([0,5,-10],P(a,-10),P(d,-10),o.w)}
b.rb(0,5.15,.45,10.4,1.7,.35,o.c1,.12);b.placa(0,5.28,.65,10,1.4,o.i);b.vidro(-3.9,1.4,0,4,2.4);b.vidro(3.9,1.4,0,4,2.4);b.box(0,.3,.05,2.8,3.5,.2,'#ffffff');b.box(0,.3,.1,2.5,3.3,.2,'#9fd3e8',1);b.toldo(0,4.9,.05,13,.9,1.6,o.c1,'#ffffff',11);
const F=['#e0303a','#ff9a2b','#6cc22d','#ffd24a','#8a34a0'];for(let i=0;i<4;i++){const x=[-5.4,-3.5,3.5,5.4][i];b.em(mul(T(x,.3,1.7),RX(.25)),()=>{b.box(0,.35,0,1.6,.5,1.1,'#b77a3f');for(let k=0;k<6;k++)b.sph(-.5+(k%3)*.5,.95,-.25+Math.floor(k/3)*.5,.25,.25,.25,F[i],7)});b.box(x,.25,1.5,1.4,.5,.8,'#8f5a2a')}b.em(T(4.2,7.1,-4.6),()=>GIG[o.g||'mercado'](b))},
acai(b,o){b.cyl(0,.25,-4.6,5.2,5.2,1.25,o.c1,24);b.cyl(0,1.5,-4.6,5.5,5.5,.2,'#ffffff',24);for(let i=0;i<6;i++){const a=i*1.047+.52;b.cyl(Math.sin(a)*4.8,1.5,-4.6+Math.cos(a)*4.8,.16,.16,2.8,'#ffffff',8)}b.cyl(0,.3,-5.4,2.6,2.6,4,o.w,16);b.box(0,2,-2.75,2.4,1.5,.2,'#ffe7a3',1);
for(let i=0;i<18;i++){const a=i*.34907,d=a+.34907,c=i%2?'#ffffff':o.c1,P=(k,r,y)=>[Math.sin(k)*r,y,-4.6+Math.cos(k)*r];b.quad(P(a,6.5,4),P(d,6.5,4),P(d,2,5.7),P(a,2,5.7),c);b.quad(P(a,6.5,3.55),P(d,6.5,3.55),P(d,6.5,4),P(a,6.5,4),c)}b.cyl(0,5.6,-4.6,2.1,2.1,.4,o.c2,18);b.em(T(0,6,-4.6),()=>GIG[o.g||'acai'](b));b.rb(0,3.95,2.1,8.2,1.55,.3,o.c1,.12);b.placa(0,4.05,2.27,7.8,1.3,o.i);for(const x of[-3.4,-1.7,0,1.7,3.4]){const z=.3+(1-Math.abs(x)/4)*1.2;b.cyl(x,.3,z,.08,.08,.8,'#ffffff',6);b.cyl(x,1.05,z,.4,.4,.16,'#c5f808',10)}palma(b,-6.2,.6,.95);palma(b,6.1,-8.6,1.15)},
papel(b,o){b.rb(0,.25,-5.2,11.8,5.4,9,o.w,.25);b.box(0,.25,-5.2,11.9,.8,9.1,o.c1);const lp=(x,c)=>{b.cyl(x,.25,.3,.55,.55,4.9,c,6);b.cyl(x,5.15,.3,.55,.13,1.1,'#f3d2a4',6);b.cyl(x,5.95,.3,.2,.01,.42,'#19194c',6);b.cyl(x,.25,.3,.6,.6,.45,'#f58aa8',6);b.cyl(x,.7,.3,.6,.6,.2,'#c9d3e6',6)};lp(-5.4,'#ffc52e');lp(5.4,'#2f6bf5');b.vidro(-2.7,1.2,-.7,3.6,2.4,o.c1);b.vidro(3,1.2,-.7,2.8,2.4,o.c1);b.porta(.4,-.7,1.7,3,o.c2);b.toldo(0,4.35,-.65,9.6,.8,1.3,o.c1,'#ffffff',9);b.rb(0,4.75,-.4,9.4,1.6,.4,o.c1,.12);b.placa(0,4.87,-.17,9,1.35,o.i);b.em(T(0,6.1,-5.2),()=>GIG[o.g||'papel'](b));for(let i=0;i<4;i++)b.box(-3.6+i*.55,1.25,-.5,.42,.9+.25*(i%3),.3,['#e0303a','#2f6bf5','#ffc52e','#12a05a'][i])},
som(b,o){b.rb(0,.25,-5,11.6,4.4,9.4,o.w,.2);b.em(mul(T(.8,4.65,-5.2),RY(.09)),()=>{b.rb(0,0,0,11,3.8,8.8,o.c1,.2);b.box(0,.05,0,11.15,.14,8.95,'#5fe3ff',3);b.box(0,3.6,0,11.15,.14,8.95,'#5fe3ff',3);b.vidro(3.2,.9,4.42,2.9,1.9,'#19194c')});b.vidro(-2.6,.9,0,5.4,2.9,'#5fe3ff');b.vidro(4.2,.9,0,2.2,2.9,'#5fe3ff');b.porta(1.6,0,1.8,3.2,o.c2);b.box(-3.7,1.2,.3,1.7,1.1,.12,'#c5f808',3);b.box(-1.5,1.2,.3,1.1,1.7,.12,'#ff5c9a',3);b.rb(-1.2,5.75,-.45,7.4,1.5,.3,'#19194c',.1);b.placa(-1.2,5.85,-.28,7,1.25,o.i);b.box(0,4.45,.7,11.8,.18,1.6,'#19194c');b.box(0,4.4,1.5,11.8,.1,.08,'#5fe3ff',3);b.em(T(.8,8.5,-5.2),()=>GIG[o.g||'som'](b))},
casa(b,o){b.rb(0,.25,-5,13.2,5.2,9.6,o.w,.15);for(let i=0;i<12;i++)b.box(-6.05+i*1.1,.25,-.18,.12,5.2,.16,'#c7dce4');for(let i=0;i<3;i++){const z=-1.8-i*3.2;b.quad([-6.7,5.4,z-1.6],[6.7,5.4,z-1.6],[6.7,7.3,z+1.6],[-6.7,7.3,z+1.6],o.c1);b.quad([-6.7,5.4,z+1.6],[6.7,5.4,z+1.6],[6.7,7.3,z+1.6],[-6.7,7.3,z+1.6],'#bfe4f2',1);for(const x of[-6.7,6.7])b.tri([x,5.4,z-1.6],[x,5.4,z+1.6],[x,7.3,z+1.6],o.c2)}
b.box(-2.4,.3,.02,6,4,.2,'#ffc52e');for(let i=0;i<7;i++)b.box(-2.4,3.1+i*.17,.14,5.6,.1,.12,'#8b98a8');b.box(-2.4,.3,.08,5.6,2.75,.14,'#4a5568',1);b.porta(3.7,.02,1.7,3,o.c2);b.rb(0,5.2,.45,9.8,1.6,.35,o.c2,.12);b.placa(0,5.32,.64,9.4,1.35,o.i);
for(let i=0;i<9;i++)b.box(5-(i%3)*.75,.3+Math.floor(i/3)*.4,2.1,.7,.36,.45,i%2?'#c8553a':'#b3452c');b.cyl(-5.8,.3,1.7,.4,.4,2.6,'#c9d3e6',10);b.cyl(-5,.3,1.9,.4,.4,1.9,'#ffc52e',10);b.box(-3.6,5.4,-4.2,1.2,2,1.2,o.c2);b.em(T(-3.6,7.2,-4.2),()=>GIG[o.g||'casa'](b));b.em(mul(T(6.4,.3,.9),RX(-.16)),()=>{for(const x of[-.4,.4])b.box(x,0,0,.12,4.6,.12,'#ff9a2b');for(let i=1;i<8;i++)b.box(0,i*.56,0,.8,.1,.1,'#ff9a2b')})},
farmacia(b,o){b.rb(0,.25,-5,11.8,4.9,9.4,o.w,.7);b.rb(0,3.9,-4.9,12.2,1.4,9.8,o.c1,.7);b.box(0,3.82,-4.9,12.1,.12,9.7,'#8ff0dd',3);b.vidro(-3.1,.9,0,4.6,2.6,o.c1);b.vidro(3.9,.9,0,2.9,2.6,o.c1);b.box(.85,.3,.04,2,3.2,.2,'#ffffff');b.box(.85,.3,.1,1.8,3,.2,'#bfeee5',1);b.placa(0,3.98,.12,9.6,1.2,o.i);b.em(T(0,5.4,-4.4),()=>GIG[o.g||'farmacia'](b));vaso(b,-5.2,1.3,'#ffffff');vaso(b,5.3,1.3,'#ffffff');for(let i=0;i<5;i++)b.box(-4.8+i*.8,1.1,.18,.5,.5+.3*(i%2),.12,['#19c9ac','#ffffff','#ffc52e','#ef4f86','#2f6bf5'][i])},
padaria(b,o){b.rb(0,.25,-5,11,4.6,9.2,o.w,.12);for(let i=0;i<26;i++){const x=-5.3+(i*3.7)%10.6,y=.6+(i*1.3)%3.9;b.box(x,y,-.38,.8,.3,.1,'#e3b57c')}b.telha(0,4.8,-5,11,3.2,9.2,'#c8553a',.8,o.w);b.box(3.6,5.5,-7,1.2,3.8,1.2,'#b3452c');b.box(3.6,9.2,-7,1.5,.3,1.5,'#8f3520');b.vidro(-2.7,1.2,-.38,4.2,2.2,o.c2);b.porta(2.6,-.38,1.8,3,o.c2);b.toldo(0,4.4,-.3,10.4,1,1.6,o.c1,'#fff6e6',9);for(let i=0;i<4;i++)b.sph(-4.2+i*1,1.45,-.1,.42,.25,.25,'#d98a35',8);b.rb(0,4.75,.1,8.6,1.5,.35,o.c2,.12);b.placa(0,4.86,.29,8.2,1.25,o.i);b.em(T(-1.3,8,-5),()=>GIG[o.g||'padaria'](b));mesa(b,-4.6,2.7,o.c1);vaso(b,4.9,.9,'#c8553a')},
pet(b,o){b.rb(0,.25,-5,10.6,4.2,9.2,o.w,.15);b.em(mul(T(0,0,-5),RY(1.5708)),()=>b.telha(0,4.4,0,9.2,3.6,10.6,'#13a68f',.7));b.tri([-5.3,4.4,-.4],[5.3,4.4,-.4],[0,8,-.4],o.w);b.cyl(0,.3,-.7,0.01,.01,.01,o.w,4);b.em(mul(T(0,2.2,-.42),RX(1.5708)),()=>b.cyl(0,0,0,1.65,1.65,.16,'#ffffff',22));b.box(0,.3,-.34,3.3,1.95,.16,'#ffffff');b.em(mul(T(0,2.2,-.36),RX(1.5708)),()=>b.cyl(0,0,0,1.4,1.4,.16,'#7ad7e6',22,1));b.box(0,.3,-.28,2.8,1.95,.16,'#7ad7e6',1);b.vidro(-3.6,1.3,-.38,2,2,o.c1);b.vidro(3.6,1.3,-.38,2,2,o.c1);b.rb(0,4.35,.05,7.8,1.45,.3,o.c1,.12);b.placa(0,4.45,.22,7.4,1.22,o.i);b.sph(0,6.55,-.3,.42,.36,.14,'#ef4f86',10);for(let i=0;i<4;i++){const a=-.9+i*.6;b.sph(Math.sin(a)*.72,6.65+Math.cos(a)*.62,-.3,.18,.22,.12,'#ef4f86',8)}b.em(T(0,8.2,-5),()=>GIG[o.g||'pet'](b));
b.em(T(4.4,.3,1.6),()=>{b.sph(0,.75,0,.5,.45,.75,'#c98a4a',10);b.sph(0,1.35,.6,.42,.4,.42,'#c98a4a',10);b.sph(0,1.25,1,.2,.16,.18,'#19194c',7);for(const s of[-1,1]){b.sph(s*.36,1.45,.5,.13,.35,.2,'#7a4a2a',7);b.box(s*.25,0,.4,.2,.5,.2,'#c98a4a');b.box(s*.25,0,-.4,.2,.5,.2,'#c98a4a')}})}
};
/* ---------- casas do interior */
const PAR=['#ffd27d','#ff9f8a','#8fd3c8','#a7c7f7','#ffc1d4','#d5e58a','#f7e3c0','#c9b2f0','#ffb36b','#ffffff'],ESQ=['#c8553a','#2f6bf5','#12a05a','#8a34a0','#e0303a','#0a6c8c','#f7702f'];
function casinha(b,w){const c=pick(PAR),e=pick(ESQ),h=3.2+rnd()*.7,d=8,t=rnd();b.rb(0,.25,-d/2,w,h,d,c,.08);b.box(0,.25,-d/2,w+.08,.55,d+.08,e);
const dx=(rnd()<.5?-1:1)*w*.24;b.box(dx,.3,.02,1.25,2.35,.14,'#ffffff');b.box(dx,.3,.07,1,2.2,.14,e);b.vidro(-dx,1.25,0,1.6,1.3,'#ffffff','#7fb9d6');b.box(-dx,1,.15,2,.14,.4,e);
if(t<.42){b.telha(0,h+.25,-d/2,w,1.8,d,pick(['#c8553a','#b9492f','#d4694a']),.45,c)}
else if(t<.8){const p=.9+rnd()*.7;b.box(0,h+.2,-.15,w,p,.4,c);b.box(0,h+.2+p,-.12,w+.25,.2,.55,'#ffffff');const f=rnd();if(f<.35)b.tri([-w*.25,h+.4+p,.05],[w*.25,h+.4+p,.05],[0,h+1.4+p,.05],c),b.tri([-w*.25,h+.4+p,-.2],[w*.25,h+.4+p,-.2],[0,h+1.4+p,-.2],c);for(let i=-1;i<2;i++)b.box(i*w*.27,h+.2+p*.28,.1,w*.14,p*.45,.12,e);b.box(0,h+.2,-d/2-.2,w,.12,d-.5,'#c9b8a4')}
else{b.rb(0,h+.25,-d/2-.3,w,2.8,d-.6,c,.08);b.box(0,h+.2,-d/2,w+.3,.2,d+.4,'#ffffff');for(const s of[-1,1])b.vidro(s*w*.24,h+1,-.3,1.4,1.3,'#ffffff','#7fb9d6');b.telha(0,h+3.05,-d/2-.3,w,1.3,d-.6,'#c8553a',.4,c);b.box(0,h+.35,.45,w*.8,.7,.08,'#ffffff')}
if(rnd()<.3)b.cyl(w*.28,h+.4,-d+1.5,.7,.7,1.1,'#3f7fd0',12)}
/* ---------- shader */
const VS=`#version 300 es
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in float k;layout(location=4)in vec2 u;
uniform mat4 V,M,L;out vec3 w,N,C;out float K;out vec2 U;out vec4 S;
void main(){vec4 q=M*vec4(p,1.);w=q.xyz;N=mat3(M)*n;C=c;K=k;U=u;S=L*q;gl_Position=V*q;}`;
const FS=`#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 w,N,C;in float K;in vec2 U;in vec4 S;uniform vec3 E,D;uniform float Q,TM,FG;uniform sampler2DShadow H;uniform sampler2D A;uniform vec4 P[10];uniform vec3 TN;out vec4 o;
float sb(){vec3 q=S.xyz/S.w*.5+.5;if(q.x<.01||q.x>.99||q.y<.01||q.y>.99||q.z>1.)return 1.;float s=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)s+=texture(H,vec3(q.xy+vec2(i,j)*.00055,q.z-.0011));return s/9.;}
void main(){vec3 v=normalize(E-w),n=normalize(N);if(dot(n,v)<0.)n=-n;vec3 a=C*TN;int k=int(K+.5);if(k==2){a=pow(texture(A,U).rgb,vec3(2.2));}
float l=max(dot(n,D),0.);l*=l>0.?sb():0.;vec3 sun=mix(vec3(1.02,.92,.76),vec3(.10,.13,.30),Q),sky=mix(vec3(.40,.47,.62),vec3(.07,.075,.19),Q),gr=mix(vec3(.30,.27,.26),vec3(.05,.04,.10),Q);
vec3 c=a*(sun*l+mix(gr,sky,n.y*.5+.5));
if(Q>.02){vec3 g=vec3(0);for(int i=0;i<10;i++){vec3 d=P[i].xyz-w;float r=dot(d,d);g+=vec3(1.,.72,.38)*P[i].w*max(dot(n,normalize(d)),.12)*22./(6.+r*r*.022+r*.9);}c+=a*g*Q;}
if(k==1){vec3 r=reflect(-v,n);float f=pow(1.-max(dot(n,v),0.),2.5);vec3 sk=mix(vec3(.55,.8,1.),vec3(.95,.98,1.),smoothstep(.0,.7,fract(r.x*.35+r.y*.5+w.x*.03)));c=mix(mix(c,sk,.22+.5*f),vec3(1.25,.82,.36)*(.75+.25*sin(w.x*1.7+w.y)),Q*.9);}
if(k==2)c=mix(c,a*1.15,.25+.6*Q);if(k==3)c=mix(a*1.05+c*.25,a*1.7,Q);
float d=length(E-w),f=1.-exp(-pow(d*FG,2.));vec3 fc=mix(vec3(.72,.86,.97),vec3(.05,.045,.17),Q);c=mix(c,fc,f*.93);
c=c/(1.+max(max(c.r,c.g),c.b)*.12);float gy=dot(c,vec3(.3,.59,.11));c=mix(vec3(gy),c,1.06);o=vec4(pow(max(c,0.),vec3(1./2.2)),1.);}`;
const SV=`#version 300 es
layout(location=0)in vec3 p;uniform mat4 M,L;void main(){gl_Position=L*M*vec4(p,1.);}`,SF=`#version 300 es
precision highp float;out vec4 o;void main(){o=vec4(1);}`;
const CV=`#version 300 es
out vec2 u;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=p*2.-1.;gl_Position=vec4(u,.9999,1);}`,CF=`#version 300 es
precision highp float;in vec2 u;uniform vec3 X,Y,Z,D;uniform vec2 F;uniform float Q,TM;out vec4 o;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec3 d=normalize(X*u.x*F.x+Y*u.y*F.y-Z);float y=max(d.y,0.);vec3 a=mix(vec3(.80,.91,.98),vec3(.20,.52,.93),pow(y,.55)),b=mix(vec3(.24,.17,.45),vec3(.04,.04,.17),pow(y,.45));float s=max(dot(d,D),0.);a+=vec3(1.,.85,.55)*(pow(s,500.)*1.2+pow(s,14.)*.16);b+=vec3(.9,.92,1.)*(smoothstep(.9988,.9992,s)+pow(s,60.)*.12);
vec2 q=d.xz/(y+.12)*1.3+vec2(TM*.012,0);float c=smoothstep(.52,.78,ns(q)*.6+ns(q*2.3)*.4)*smoothstep(.02,.22,y);a=mix(a,vec3(1),c*.85);b=mix(b,vec3(.17,.15,.34),c*.5);if(Q>.1){vec2 g=floor(d.xy*170.+d.z*90.);b+=step(.9972,h(g))*(1.-c)*smoothstep(.05,.3,y)*.9;}o=vec4(mix(a,b,Q),1);}`;
const prog=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.linkProgram(p);const u={};return{p,u:n=>n in u?u[n]:(u[n]=gl.getUniformLocation(p,n))}};
const PR=prog(VS,FS),PS=prog(SV,SF),PC=prog(CV,CF);
const envia=(b,old)=>{const a=old||{vao:gl.createVertexArray(),bf:gl.createBuffer()};gl.bindVertexArray(a.vao);gl.bindBuffer(gl.ARRAY_BUFFER,a.bf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b.v),gl.STATIC_DRAW);[[3,0],[3,3],[3,6],[1,9],[2,10]].forEach((e,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,e[0],gl.FLOAT,false,48,e[1]*4)});a.n=b.v.length/12;b.v=null;return a};
const NS=2048,st=gl.createTexture(),sf=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,st);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,NS,NS,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]].forEach(e=>gl.texParameteri(gl.TEXTURE_2D,e[0],e[1]));gl.bindFramebuffer(gl.FRAMEBUFFER,sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,st,0);gl.drawBuffers([gl.NONE]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
/* placas em textura */
const at=gl.createTexture(),ac=document.createElement('canvas');ac.width=1024;ac.height=2048;
function letreiros(){const g=ac.getContext('2d');PLACAS.forEach((p,i)=>{const y=i*128;g.fillStyle=p[1];g.fillRect(0,y,1024,128);g.fillStyle=p[2];g.textAlign='center';g.textBaseline='middle';let s=104;do{g.font='800 '+s+'px Grandstander, Montserrat, sans-serif';s-=4}while(g.measureText(p[0]).width>940&&s>40);g.fillText(p[0],512,y+70)});gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,at);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,ac);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);const x=gl.getExtension('EXT_texture_filter_anisotropic');if(x)gl.texParameterf(gl.TEXTURE_2D,x.TEXTURE_MAX_ANISOTROPY_EXT,8)}
letreiros();if(document.fonts&&document.fonts.load)document.fonts.load('800 60px Grandstander').then(()=>{letreiros();acorda()}).catch(()=>{});
/* ---------- cidade */
const S=46,RW=11,HB=(S-RW)/2,vit=opt.modo==='vitrine',cen=new Malha(),COL=[],LUZ=[],ALVO=[];
const poste=(b,x,z)=>{b.cyl(x,.2,z,.12,.09,5,'#3a3a6a',7);b.sph(x,5.35,z,.36,.36,.36,'#fff0c0',9,-1,1,3);LUZ.push([x,5,z,1])};
const lote=(bx,bz,lado,off,z0,f,w,d)=>{const r=[0,1.5708,3.14159,-1.5708][lado];cen.em(mul(T(bx,0,bz),mul(RY(r),T(off,0,z0))),()=>f(cen));const c=Math.cos(r),s=Math.sin(r),X=off,Z=z0-d/2,cx=bx+X*c+Z*s,cz=bz-X*s+Z*c,h=lado%2;COL.push([cx-(h?d:w)/2,cz-(h?w:d)/2,cx+(h?d:w)/2,cz+(h?w:d)/2]);return[bx+off*c+(z0+HB-z0+RW/2)*s,bz-off*s+(HB+RW/2)*c,cx,cz]};
function monta(){
const b=cen;b.quad([-420,-.12,420],[420,-.12,420],[420,-.12,-420],[-420,-.12,-420],'#7fbb56');
for(let i=0;i<34;i++){const a=i/34*6.283+rnd()*.1,r=205+rnd()*60,h=26+rnd()*46;b.sph(Math.sin(a)*r,-6,Math.cos(a)*r,38+rnd()*26,h,38+rnd()*26,pick(['#5fa84e','#6db658','#4f9a4c','#79bf60']),9,0,1)}
const G=2.5*S+RW/2;b.quad([-G,-.02,G],[G,-.02,G],[G,-.02,-G],[-G,-.02,-G],'#4b4d63');
for(let k=-3;k<3;k++){const c=(k+.5)*S;for(let t=-G+4;t<G-2;t+=5){const near=((t%S+S*3.5)%S);if(near<7||near>S-7)continue;b.box(c,0,t,.22,.03,2.2,'#ffe07a');b.box(t,0,c,2.2,.03,.22,'#ffe07a')}
for(let q=-3;q<3;q++){const z=(q+.5)*S;for(let i=-3;i<4;i++){for(const s of[-1,1]){b.box(c+i*1.3,0,z+s*7,.7,.035,2.2,'#f4f2fb');b.box(z+s*7,0,c+i*1.3,2.2,.035,.7,'#f4f2fb')}}}}
let vago=0;
const mapa={'0,-1':['x',[3,0]],'0,1':['x',[2,8]],'-1,0':['z',[1,4]],'1,0':['z',[5,7]],'-1,-1':['x',[9,-1]],'1,1':['x',[6,-1]]};
for(let i=-2;i<3;i++)for(let j=-2;j<3;j++){const x=i*S,z=j*S;b.rb(x,-.02,z,HB*2,.26,HB*2,'#ddd3c4',.15);
if(!i&&!j){praca(x,z);continue}
const cd=mapa[i+','+j],F=15;b.box(x,.2,z,F*2-1,.05,F*2-1,'#86c257');
if(i===1&&j===-1){lote(x,z,2-2,0,F-4,igreja,11,20);for(const e of[[-11,8],[11,8],[-11,-2],[11,-2],[-11,-11],[11,-11]])arv(b,x+e[0],z+e[1],1+rnd()*.3);}
const poe=(lado,off,w)=>lote(x,z,lado,off,F,m=>casinha(m,w),w,8);
const loja=(lado,off,n)=>{if(n<0)n=LO.length>10?(vago++?11:10):-1;if(n<0||!LO[n]){const q=lote(x,z,lado,off,F,m=>{m.box(0,.25,-5,12,.06,9,'#d9cdb8');for(const s of[-5.5,5.5])m.box(s,.3,.2,.18,1.1,.18,'#ffffff');m.cyl(-2.6,.3,-2,.12,.12,3.2,'#19194c',7);m.cyl(2.6,.3,-2,.12,.12,3.2,'#19194c',7);m.rb(0,2.3,-2,7,1.7,.3,'#c5f808',.1);m.placa(0,2.45,-1.83,6.6,1.3,12)},2,2);return}const l=LO[n],q=lote(x,z,lado,off,F,m=>MOD[l.m](m,{...l,i:n}),12.4,10);l.x=q[0];l.z=q[1];l.cx=q[2];l.cz=q[3];l.dir=[0,1.5708,3.14159,-1.5708][lado]};
if(i===1&&j===-1){}
else if(cd){const ld=cd[0]==='x'?(j<0?0:2):(i<0?1:3);loja(ld,-7.6,cd[1][0]);loja(ld,7.6,cd[1][1]);const op=(ld+2)%4;for(const o of[-10,0,10])poe(op,o,8.6);arv(b,x-3,z,1);arv(b,x+4,z+1,1.2,1)}
else{for(const o of[-10.2,0,10.2]){if(rnd()<.93)poe(0,o,7.6+rnd()*1.6);if(rnd()<.93)poe(2,o,7.6+rnd()*1.6)}poe(1,0,7.5);poe(3,0,7.5);for(let k=0;k<3;k++)arv(b,x-5+k*5,z+(rnd()-.5)*6,.9+rnd()*.5,k%2)}
for(const e of[[-1,-1],[1,1]])poste(b,x+e[0]*(HB-.7),z+e[1]*(HB-.7));
for(const e of[[-1,.35],[1,-.35]]){if(rnd()<.6)arv(b,x+e[0]*(HB-1),z+e[1]*HB,.72)}}
for(let i=0;i<70;i++){const a=rnd()*6.283,r=G+8+rnd()*60;arv(b,Math.sin(a)*r*1.05,Math.cos(a)*r*1.05,1.1+rnd()*1.1,i%2)}}
function igreja(m){const c='#fdf6e6',e='#2f6bf5';m.rb(0,.25,-9,10,8,16,c,.1);m.em(mul(T(0,0,-9),RY(1.5708)),()=>m.telha(0,8.2,0,16,3.4,10,'#c8553a',.5));m.box(0,.25,-.6,10.4,8.2,.9,c);m.tri([-5.2,8.4,-.1],[5.2,8.4,-.1],[0,12,-.1],c);m.tri([-5.2,8.4,-1],[5.2,8.4,-1],[0,12,-1],c);for(const s of[-1,1]){m.rb(s*4.9,.25,-1.2,2.8,11,2.8,c,.08);m.box(s*4.9,11.2,-1.2,3.1,.3,3.1,e);m.cyl(s*4.9,11.5,-1.2,1.7,.05,3,e,4);m.vidro(s*4.9,8.4,.2,1,1.7,e);m.box(s*4.9,14.4,-1.2,.12,1.1,.12,'#ffd24a');m.box(s*4.9,14.9,-1.2,.6,.12,.12,'#ffd24a')}m.box(0,.3,-.1,2.6,4,.2,e);m.box(0,.3,0,2.2,3.7,.2,'#8f5216');for(const s of[-1,1])m.vidro(s*2.3,5.2,-.15,1.1,1.6,e);m.em(mul(T(0,8.6,0),RX(1.5708)),()=>m.cyl(0,0,0,1,1,.14,'#ffd24a',18,1));m.box(0,.2,1,6,.3,2,'#d8cfc0')}
function praca(x,z){const b=cen;b.box(x,.2,z,34,.06,34,'#86c257');for(const r of[0,1.5708])b.em(mul(T(x,0,z),RY(r)),()=>b.box(0,.22,0,5,.07,34.4,'#f1e4cf'));b.cyl(x,.2,z,9,9,.12,'#f1e4cf',28);b.cyl(x,.3,z,4.6,4.6,.8,'#ffffff',24);b.cyl(x,.9,z,4.1,4.1,.22,'#59c7ea',24,1);b.cyl(x,1,z,1.9,1.4,1.4,'#ffffff',14);COL.push([x-3.6,z-3.6,x+3.6,z+3.6]);
/* a esmeralda da cidade */b.em(T(x,2.4,z),()=>{const n=6,R=1.7,h=[0,1.4,4.6,5.8],r=[.3,R,R,.75];for(let q=0;q<3;q++)for(let i=0;i<n;i++){const a=i/n*6.283,d=(i+1)/n*6.283,P=(k,l)=>[Math.sin(k)*r[l],h[l],Math.cos(k)*r[l]];b.quad(P(a,q),P(d,q),P(d,q+1),P(a,q+1),i%2?'#12c777':'#0aa35e',3)}b.cyl(0,5.8,0,.75,.01,.02,'#7df5bd',6,3)});
for(const e of[[-1,-1],[1,-1],[-1,1],[1,1]]){arv(b,x+e[0]*12.6,z+e[1]*12.6,1.35);arv(b,x+e[0]*7.6,z+e[1]*13.4,.95,1);poste(b,x+e[0]*4.2,z+e[1]*15.6);b.em(mul(T(x+e[0]*7.8,.25,z+e[1]*7.8),RY(Math.atan2(-e[0],-e[1]))),()=>{b.box(0,.45,0,2.6,.14,.8,'#b77a3f');b.box(0,.85,-.38,2.6,.6,.12,'#b77a3f');for(const s of[-1,1])b.box(s,0,0,.16,.45,.7,'#3a3a6a')})}
const Q=[[-15.6,-4.2],[15.6,-4.2],[15.6,4.2],[-15.6,4.2]],bc=['#e0303a','#ffc52e','#2f6bf5','#c5f808','#ef4f86','#12a05a'];for(const q of Q)b.cyl(x+q[0],.2,z+q[1],.1,.08,6.4,'#ffffff',6);
for(const e of[[Q[0],Q[1]],[Q[3],Q[2]]])for(let i=0;i<22;i++){const t=(i+.5)/22,X=x+lerp(e[0][0],e[1][0],t),Z=z+lerp(e[0][1],e[1][1],t),Y=6.5-Math.sin(t*3.1416)*1.5,s=.42;b.tri([X-s,Y,Z],[X+s,Y,Z],[X,Y-1,Z],bc[i%6])}
b.box(x,.2,z+16.6,8,.05,.1,'#ffffff');b.em(T(x-12.6,.2,z+16.4),()=>{b.box(-2.3,0,0,.16,2,.16,'#3a3a6a');b.box(2.3,0,0,.16,2,.16,'#3a3a6a');b.rb(0,1.2,0,5.4,1.1,.2,'#19194c',.08);b.placa(0,1.27,.12,5,.95,14)})}
/* moto, carros e gente */
function mMoto(){const b=new Malha();b.rb(0,.62,-.1,.5,.34,1.7,'#ff7a2f',.1);b.rb(0,.9,-.45,.46,.2,1,'#19194c',.08);b.em(mul(T(0,.75,.75),RX(-.35)),()=>{b.box(0,-.2,0,.14,1.15,.14,'#ffffff');b.box(0,.95,0,1,.1,.1,'#19194c');b.sph(0,.75,.14,.17,.17,.12,'#fff6c8',8,-1,1,3)});b.rb(0,.55,.42,.42,.5,.14,'#ff7a2f',.05);b.box(0,.55,-.95,.5,.1,.5,'#ff7a2f');
b.rb(0,1.12,-1.05,.98,.92,.92,'#c5f808',.1);b.em(T(0,1.3,-1.53),()=>{for(const s of[-1,1])b.em(mul(T(s*.12,.24,0),RZ(-s*.42)),()=>b.box(0,-.26,0,.14,.56,.05,'#451fc1'))});b.box(0,1.95,-1.05,.7,.06,.7,'#8fb500');b.sph(0,.95,-1.3,.1,.08,.06,'#ff3b3b',6,-1,1,3);
b.em(mul(T(0,1.05,-.32),RX(.12)),()=>{b.rb(0,0,0,.56,.78,.4,'#7f5bf0',.12);for(const s of[-1,1]){b.em(mul(T(s*.33,.62,.05),RX(-1.15)),()=>b.rb(0,-.02,0,.17,.72,.17,'#7f5bf0',.05));b.em(mul(T(s*.2,.02,.1),RX(1.25)),()=>b.rb(0,-.02,0,.21,.62,.21,'#19194c',.05));b.box(s*.22,-.55,.62,.17,.6,.19,'#19194c')}b.sph(0,1.12,.06,.33,.35,.35,'#ffffff',14);b.sph(0,1.1,.17,.29,.2,.28,'#19194c',12);b.box(0,1.42,.03,.12,.05,.5,'#451fc1')});return envia(b)}
function mRoda(){const b=new Malha();b.em(mul(T(0,0,0),RZ(1.5708)),()=>{b.cyl(0,-.09,0,.42,.42,.18,'#15152c',16);b.cyl(0,-.1,0,.22,.22,.2,'#c9c5e0',10)});for(let i=0;i<3;i++)b.em(RX(i*1.047),()=>b.box(0,-.36,0,.21,.72,.06,'#c9c5e0'));return envia(b)}
function mCarro(c){const b=new Malha();b.rb(0,.32,0,1.8,.75,3.9,c,.2);b.rb(0,1.02,-.2,1.55,.7,2.1,c,.25);b.box(0,1.12,-.2,1.62,.42,1.7,'#1d2744',1);b.box(0,1.12,-.2,1.3,.42,2.16,'#1d2744',1);for(const s of[-1,1]){b.sph(s*.6,.75,1.93,.18,.13,.07,'#fff6c8',7,-1,1,3);b.sph(s*.62,.75,-1.94,.16,.1,.06,'#ff3b3b',7,-1,1,3);for(const z of[-1.2,1.2])b.em(mul(T(s*.86,.36,z),RZ(1.5708)),()=>{b.cyl(0,-.12,0,.36,.36,.24,'#15152c',12);b.cyl(0,-.14,0,.17,.17,.28,'#c9c5e0',8)})}return envia(b)}
function mGente(c,p){const b=new Malha();b.rb(0,.72,0,.5,.75,.3,c,.1);b.sph(0,1.72,0,.24,.27,.24,p,10);b.sph(0,1.82,-.03,.26,.22,.26,'#2a1b16',9,-.1,1);for(const s of[-1,1]){b.box(s*.13,0,0,.18,.74,.2,'#2c3a6b');b.em(mul(T(s*.33,1.42,0),RZ(s*.15)),()=>b.box(0,-.6,0,.13,.62,.15,p))}return envia(b)}
function mRisco(){const b=new Malha();b.box(0,0,0,.09,.09,2.6,'#c5f808',3);return envia(b)}
function mAnel(){const b=new Malha();b.em(RX(1.5708),()=>b.tor(1.9,.13,'#c5f808',0,6.283,26,3));b.cyl(0,.1,0,.01,.5,1,'#c5f808',8,3);return envia(b)}
/* ---------- estado */
let noite=opt.noite?1:0,nAlvo=noite,mt=null,rd,cr_=[],gt=[],rs,an,est,modo='rua',sel=-1;
const J={x:0,z:0,a:0,v:0,lean:0,boost:0,auto:null},CAM={yaw:0,pit:.9,dist:120,p:[0,20,30],t:[0,0,0],ini:1},tec={},joy={x:0,y:0,on:0};
if(vit){
 let o={...LO[opt.loja||0],i:opt.loja||0,...(opt.cores||{})};
 const vt=()=>{sd=5;const b=new Malha();b.cyl(0,-.5,-4,15,15,.5,'#86c257',44);b.cyl(0,-1.4,-4,13.6,15,.9,'#8a5a3a',44);b.box(0,-.02,1.9,25,.08,4.6,'#ddd3c4');b.box(0,0,5.7,22,.06,3.2,'#4b4d63');for(let i=-2;i<3;i++)b.box(i*3.6,.03,5.7,1.8,.05,.2,'#ffe07a');MOD[o.m](b,o);arv(b,-9.6,-6,1.25);arv(b,9.8,-9,1.1,1);LUZ.length=0;poste(b,-8.6,3.2);poste(b,8.6,3.2);est=envia(b,est)};vt();CAM.yaw=opt.yaw==null?.55:opt.yaw;CAM.pit=opt.pit||.3;CAM.dist=opt.dist||31;
 var troca=n=>{o={...o,...n};if(n.nome!=null){PLACAS[15]=[n.nome||'Minha loja',o.c1,'#ffffff'];o.i=15;letreiros()}else if(n.c1&&o.i===15){PLACAS[15][1]=o.c1;letreiros()}else if(n.c1){PLACAS[15]=[o.n,o.c1,'#ffffff'];o.i=15;letreiros()}vt();acorda()};
}else{
 monta();est=envia(cen);mt=mMoto();rd=mRoda();rs=mRisco();an=mAnel();
 ['#e0303a','#ffffff','#2f6bf5','#ffc52e','#8a93a8','#12a05a'].forEach((c,i)=>{const m=mCarro(c),bi=[-1,0,1,-2,1,0][i],bj=[0,1,-1,1,1,-2][i];cr_.push({m,bi,bj,t:i*37,v:6+i%3*1.3,h:HB+3,r:2.4})});
 const pc=['#ef4f86','#c5f808','#2f6bf5','#ff9a2b','#8a34a0','#ffffff','#12a05a'],pp=['#8a5a3c','#c68863','#5a3524','#e7c3a4'];const gm=pc.map((c,i)=>mGente(c,pp[i%4]));
 for(let i=0;i<20;i++)gt.push({m:gm[i%7],bi:(i%3)-1,bj:(Math.floor(i/3)%3)-1,t:i*31,v:(i%2?1:-1)*(1.1+i%3*.25),h:HB-1.3,r:.5,g:1});
 J.x=opt.x==null?-23:opt.x;J.z=opt.z==null?-13:opt.z;J.a=opt.a==null?2.62:opt.a;
}
/* anda no contorno do quarteirao */
const volta=o=>{const h=o.h,p=8*h,k=((o.t%p)+p)%p,s=Math.floor(k/(2*h)),f=k-s*2*h-h,q=[[f,h,1.5708],[h,-f,3.14159],[-f,-h,-1.5708],[-h,f,0]][s];return[o.bi*S+q[0],o.bj*S+q[1],q[2]+(o.v<0?3.14159:0)]};
/* rota pelas ruas */
function rota(tx,tz){const G=[];for(let i=0;i<6;i++)for(let j=0;j<6;j++)G.push([(i-2.5)*S,(j-2.5)*S]);const na=(x,z)=>{const gx=(Math.round(x/S-.5)+.5)*S,gz=(Math.round(z/S-.5)+.5)*S;return Math.abs(x-gx)<Math.abs(z-gz)?[cl(gx,-2.5*S,2.5*S),z]:[x,cl(gz,-2.5*S,2.5*S)]};const a=na(J.x,J.z),b=na(tx,tz);G.push(a,b);const n=G.length,D=Array(n).fill(1e9),pr=Array(n).fill(-1),ok=Array(n).fill(0);D[36]=0;const eq=(u,v)=>Math.abs(u-v)<.6;
const lig=(p,q)=>{const dx=Math.abs(p[0]-q[0]),dz=Math.abs(p[1]-q[1]);if(!(eq(p[0],q[0])||eq(p[1],q[1]))||dx+dz>S+.6)return 0;const rx=(p[0]/S-.5),rz=(p[1]/S-.5),on=eq(p[0],q[0])?Math.abs(rx-Math.round(rx))<.02:Math.abs(rz-Math.round(rz))<.02;return on?dx+dz+.01:0};
for(;;){let u=-1;for(let i=0;i<n;i++)if(!ok[i]&&(u<0||D[i]<D[u]))u=i;if(u<0||D[u]>1e8)break;ok[u]=1;for(let v=0;v<n;v++){const w=lig(G[u],G[v]);if(w&&D[u]+w<D[v]){D[v]=D[u]+w;pr[v]=u}}}
const r=[];for(let u=37;u>=0;u=pr[u])r.unshift(G[u]);if(!r.length||D[37]>1e8)return[a,b];return r}
/* ---------- entrada */
let ul=performance.now(),uso=ul,vivo=true;const acorda=()=>{uso=performance.now();if(!vivo){vivo=true;ul=uso;requestAnimationFrame(quadro)}};
const KM={ArrowUp:'f',KeyW:'f',ArrowDown:'t',KeyS:'t',ArrowLeft:'e',KeyA:'e',ArrowRight:'d',KeyD:'d',Space:'b',ShiftLeft:'b'};
const kd=e=>{if(/INPUT|TEXTAREA|SELECT/.test((e.target||{}).tagName||''))return;const k=KM[e.code];if(k&&!vit){if(e.code!=='Space'||e.target===document.body||e.target===cv)e.preventDefault();tec[k]=1;if(k!=='b')J.auto=null;acorda()}},ku=e=>{const k=KM[e.code];if(k)tec[k]=0};
addEventListener('keydown',kd);addEventListener('keyup',ku);addEventListener('blur',()=>{for(const k in tec)tec[k]=0});
const pts=new Map();let mv=0,pd=0;
const gui={id:-1,x:0,y:0},soltou=id=>{if(id===gui.id){gui.id=-1;joy.on=joy.x=joy.y=0;if(opt.aoGuiar)opt.aoGuiar(null)}};cv.style.touchAction='none';cv.addEventListener('pointerdown',e=>{try{cv.setPointerCapture(e.pointerId)}catch(x){}pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===1){gui.id=e.pointerId;gui.x=e.clientX;gui.y=e.clientY}mv=0;pd=0;acorda()});
cv.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];mv+=Math.abs(dx)+Math.abs(dy);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const a=[...pts.values()],d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);if(pd)CAM.dist=cl(CAM.dist*pd/d,vit?18:45,vit?52:190);pd=d}else if(modo==='rua'&&!vit){const g0=e.pointerId===gui.id?gui:null;if(g0&&(joy.on||Math.hypot(e.clientX-g0.x,e.clientY-g0.y)>12)){let x=(e.clientX-g0.x)/70,y=(e.clientY-g0.y)/70;const l=Math.hypot(x,y);if(l>1.7)J.boost=Math.max(J.boost,.25);if(l>1){x/=l;y/=l}if(!joy.on&&opt.aoComecar)opt.aoComecar();joy.on=1;joy.x=x;joy.y=y;J.auto=null;if(opt.aoGuiar)opt.aoGuiar(g0.x,g0.y,x,y)}}else{CAM.yaw-=dx*.007;CAM.pit=cl(CAM.pit+dy*.005,vit?.08:.35,1.4);CAM.gira=performance.now()}acorda()});
const pu=e=>{if(pts.has(e.pointerId)&&mv<9&&!vit)toque(e);pts.delete(e.pointerId);soltou(e.pointerId);pd=0};cv.addEventListener('pointerup',pu);cv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);soltou(e.pointerId)});
cv.addEventListener('wheel',e=>{if(modo==='alto'||vit){e.preventDefault();CAM.dist=cl(CAM.dist*(1+e.deltaY*.001),vit?18:45,vit?52:190);acorda()}},{passive:false});
function toque(e){const r=cv.getBoundingClientRect(),u=((e.clientX-r.left)/r.width)*2-1,v=1-((e.clientY-r.top)/r.height)*2,c=ult;const d=nz([0,1,2].map(i=>c.x[i]*u*c.fx+c.y[i]*v*c.fy-c.z[i]));let bt=1e9,bi=-1;LO.forEach((l,i)=>{const lo=[l.cx-6.5,0,l.cz-6.5],hi=[l.cx+6.5,10,l.cz+6.5];let a=0,b=1e9;for(let k=0;k<3;k++){const t0=(lo[k]-c.e[k])/d[k],t1=(hi[k]-c.e[k])/d[k];a=Math.max(a,Math.min(t0,t1));b=Math.min(b,Math.max(t0,t1))}if(a<b&&a<bt){bt=a;bi=i}});if(bi>=0)escolhe(bi,1)}
const jb=$('joy'),jk=$('knob');if(jb){const mvj=e=>{const r=jb.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/R*1.3,y=(e.clientY-r.top-R)/R*1.3;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}joy.x=x;joy.y=y;jk.style.transform='translate('+x*30+'px,'+y*30+'px)';J.auto=null;acorda()},fim=()=>{joy.on=joy.x=joy.y=0;jk.style.transform=''};jb.style.touchAction='none';jb.addEventListener('pointerdown',e=>{joy.on=1;try{jb.setPointerCapture(e.pointerId)}catch(x){}mvj(e);e.preventDefault()});jb.addEventListener('pointermove',e=>joy.on&&mvj(e));jb.addEventListener('pointerup',fim);jb.addEventListener('pointercancel',fim)}
const bo=$('vupt');if(bo){bo.addEventListener('pointerdown',()=>{J.boost=1.6;acorda()});bo.addEventListener('click',()=>{J.boost=1.6;acorda()})}
const tx=(s,t)=>{const e=$(s);if(e&&e.textContent!==t)e.textContent=t};
function setModo(m){modo=m;if(m==='alto'){CAM.yaw=.5;CAM.pit=.88;CAM.dist=cv.clientWidth<600?165:125}tx('alto-t',m==='alto'?'Voltar à moto':'Ver do alto');acorda()}
const ba=$('alto');if(ba)ba.addEventListener('click',()=>setModo(modo==='alto'?'rua':'alto'));
const bn=$('noite');if(bn)bn.addEventListener('click',()=>{nAlvo=nAlvo?0:1;tx('noite-t',nAlvo?'Dia':'Noite');acorda()});tx('noite-t',nAlvo?'Dia':'Noite');
function escolhe(i,t){sel=i;const l=LO[i];if(opt.aoEscolher)opt.aoEscolher(i);tx('ln',l.n);tx('ls',l.cat+' · '+l.st);const c=$('card');if(c)c.style.visibility='visible';const g=$('logo');if(g){g.style.background=l.c1;g.textContent=l.n[0]}root.querySelectorAll('[data-loja]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.loja===i?'true':'false'));if(t)acorda()}
function vai(i){escolhe(i);const l=LO[i];J.auto=rota(l.x,l.z);J.dest=i;setModo('rua')}
root.querySelectorAll('[data-loja]').forEach(b=>b.addEventListener('click',()=>vai(+b.dataset.loja)));
const bi_=$('ir');if(bi_)bi_.addEventListener('click',()=>sel>=0&&vai(sel));const bf=$('fecha');if(bf)bf.addEventListener('click',()=>{$('card').style.visibility='hidden';sel=-1;J.nao=perto()});
const perto=()=>{let k=-1,m=15;LO.forEach((l,i)=>{const d=Math.hypot(l.x-J.x,l.z-J.z);if(d<m){m=d;k=i}});return k};
/* etiquetas em html */
const et=$('etq'),EL=[];if(et)LO.forEach((l,i)=>{const b=document.createElement('button');b.type='button';b.textContent=l.n;b.style.cssText='position:absolute;left:0;top:0;border:0;border-radius:999px;background:#fff;color:#19194C;font:700 13px Montserrat,sans-serif;padding:7px 12px;white-space:nowrap;cursor:pointer;box-shadow:0 3px 0 '+l.c1+';will-change:transform';b.addEventListener('click',()=>escolhe(i,1));et.appendChild(b);EL.push(b)});
/* mini mapa */
const mm=$('mapa');function mapa(){if(!mm)return;const g=mm.getContext('2d'),w=mm.width,k=w/(5.4*S),X=v=>w/2+v*k;g.fillStyle='#7fbb56';g.fillRect(0,0,w,w);g.fillStyle='#5b5d78';g.fillRect(X(-2.5*S-5),X(-2.5*S-5),(5*S+10)*k,(5*S+10)*k);for(let i=-2;i<3;i++)for(let j=-2;j<3;j++){g.fillStyle=i||j?'#efe8da':'#7bcf55';g.fillRect(X(i*S-HB),X(j*S-HB),HB*2*k,HB*2*k)}if(J.auto){g.strokeStyle='#c5f808';g.lineWidth=w/45;g.beginPath();g.moveTo(X(J.x),X(J.z));J.auto.forEach(p=>g.lineTo(X(p[0]),X(p[1])));g.stroke()}LO.forEach((l,i)=>{g.fillStyle=l.c1;g.beginPath();g.arc(X(l.cx),X(l.cz),w/(i===sel?24:34),0,7);g.fill()});g.save();g.translate(X(J.x),X(J.z));g.rotate(-J.a+3.14159);g.fillStyle='#451fc1';g.strokeStyle='#fff';g.lineWidth=w/70;g.beginPath();g.moveTo(0,-w/18);g.lineTo(w/26,w/24);g.lineTo(-w/26,w/24);g.closePath();g.fill();g.stroke();g.restore()}
/* ---------- quadro */
let ult={},tm=0;const des=(PG,m,M,t)=>{if(PG===PR&&t)gl.uniform3fv(PG.u('TN'),t);gl.uniformMatrix4fv(PG.u('M'),false,M);gl.bindVertexArray(m.vao);gl.drawArrays(gl.TRIANGLES,0,m.n);if(PG===PR&&t)gl.uniform3f(PG.u('TN'),1,1,1)};
function anda(d){
 let f=(tec.f?1:0)-(tec.t?1:0),g=(tec.e?1:0)-(tec.d?1:0);
 if(joy.on||joy.x||joy.y){const l=Math.hypot(joy.x,joy.y);if(l>.15){const alvo=CAM.az+Math.atan2(-joy.x,-joy.y);let da=Math.atan2(Math.sin(alvo-J.a),Math.cos(alvo-J.a));g=cl(da*1.7,-1,1);f=l*(Math.abs(da)>2.2?.45:1)}}
 if(J.auto){const p=J.auto[0],dx=p[0]-J.x,dz=p[1]-J.z,D=Math.hypot(dx,dz),fim=J.auto.length<2;if(D<(fim?1.6:3.2)){J.auto.shift();if(!J.auto.length){J.auto=null;J.v=0;const l=LO[J.dest];J.mira=Math.atan2(l.cx-J.x,l.cz-J.z)+.3;escolhe(J.dest)}}else{const al=Math.atan2(dx,dz),da=Math.atan2(Math.sin(al-J.a),Math.cos(al-J.a));g=cl(da*2.6,-1.5,1.5);f=Math.abs(da)>.6?.4:fim&&D<12?.4:1}}
 if(f||g||J.auto)J.mira=null;if(tec.b)J.boost=Math.max(J.boost,.25);J.boost=Math.max(0,J.boost-d);const mx=J.boost>0?30:16;
 J.v+=((f>0?f*mx:f*7)-J.v)*Math.min(1,d*(f?2.1:2.6)*(J.boost>0?1.6:1));J.a+=g*d*2.3*cl(Math.abs(J.v)/5,0,1)*(J.v<0?-1:1);J.lean+=(g*cl(J.v/16,0,1)*-.32-J.lean)*Math.min(1,d*7);
 J.x+=Math.sin(J.a)*J.v*d;J.z+=Math.cos(J.a)*J.v*d;for(const c of COL){const nx=cl(J.x,c[0],c[2]),nzz=cl(J.z,c[1],c[3]),dx=J.x-nx,dz=J.z-nzz,q=Math.hypot(dx,dz);if(q<1.1){if(q<.001){J.x-=Math.sin(J.a)*1;J.z-=Math.cos(J.a)*1}else{J.x=nx+dx/q*1.1;J.z=nzz+dz/q*1.1}J.v*=.86}}const G=2.5*S+4;J.x=cl(J.x,-G,G);J.z=cl(J.z,-G,G);
 const k=perto();if(k!==J.nao)J.nao=-2;if(k>=0&&k!==sel&&k!==J.nao&&!J.auto)escolhe(k)}
function quadro(t){
 const d=Math.min(.05,Math.max(0,(t-ul)/1000));ul=t;tm+=d;desenha(d);
 const lim=opt.sempre?1e12:(opt.pausa||7000);if(performance.now()-uso>lim&&!J.auto){vivo=false;return}requestAnimationFrame(quadro)}
function desenha(d){
 const dp=Math.min(devicePixelRatio||1,opt.dpr||1.75),w=Math.round(cv.clientWidth*dp)||300,h=Math.round(cv.clientHeight*dp)||300;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 noite+=(nAlvo-noite)*Math.min(1,d*3||0);if(Math.abs(nAlvo-noite)<.004)noite=nAlvo;const asp=w/h,fv=asp<.8?1.02:asp<1.2?.85:.72;let e,c;
 if(vit){if(!pts.size&&performance.now()-(CAM.gira||0)>2500&&!opt.parado){const y=.35+Math.sin(tm*.4)*.55;CAM.yaw+=Math.atan2(Math.sin(y-CAM.yaw),Math.cos(y-CAM.yaw))*Math.min(1,d*1.5)};const k=CAM.dist*(asp<1?1/Math.pow(asp,.75):1);c=[0,opt.cy==null?3.7:opt.cy,-3.6];e=[c[0]+Math.sin(CAM.yaw)*Math.cos(CAM.pit)*k,c[1]+Math.sin(CAM.pit)*k,c[2]+Math.cos(CAM.yaw)*Math.cos(CAM.pit)*k]}
 else if(modo==='alto'){anda(d);c=[0,0,0];e=[Math.sin(CAM.yaw)*Math.cos(CAM.pit)*CAM.dist,Math.sin(CAM.pit)*CAM.dist,Math.cos(CAM.yaw)*Math.cos(CAM.pit)*CAM.dist]}
 else{anda(d);if(CAM.az==null)CAM.az=J.a;if(!pts.size||joy.on){const az=J.mira==null?J.a:J.mira;let q=Math.atan2(Math.sin(az-CAM.az),Math.cos(az-CAM.az));CAM.az+=q*Math.min(1,d*(joy.on?1.1:2.6))}const pr=J.mira!=null,kk=pr?1:asp<.8?1.22:1,dd=pr?13.5:(13.5+J.v*.12)*kk,hh=pr?8.6:(opt.alt||7.6)*kk;c=[J.x+Math.sin(CAM.az)*7,J.mira!=null?(asp<.8?2.4:4):asp<.8?1.2:3.1,J.z+Math.cos(CAM.az)*7];e=[J.x-Math.sin(CAM.az)*dd,hh,J.z-Math.cos(CAM.az)*dd]}
 if(!vit){const s=CAM.ini||!d?1:Math.min(1,d*6);for(let i=0;i<3;i++){CAM.p[i]=lerp(CAM.p[i],e[i],s);CAM.t[i]=lerp(CAM.t[i],c[i],s)}CAM.ini=0;e=CAM.p.slice();c=CAM.t.slice()}
 const V=look(e,c,[0,1,0]),PJ=persp(fv,asp,.5,700),VP=mul(PJ,V.m),fy=Math.tan(fv/2),fx=fy*asp;ult={x:V.x,y:V.y,z:V.z,fx,fy,e};
 const D=nz([lerp(.55,-.45,noite),lerp(.78,.85,noite),lerp(.52,.35,noite)]),ce=vit?[0,0,-3]:modo==='alto'?[0,0,0]:[J.x+Math.sin(CAM.az)*24,0,J.z+Math.cos(CAM.az)*24],ex=vit?19:modo==='alto'?135:50,Ls=mul(orto(ex,1,420),look([ce[0]+D[0]*200,ce[1]+D[1]*200,ce[2]+D[2]*200],ce,[0,1,0]).m);
 const cena=G=>{des(G,est,I());if(vit)return;
  const y=Math.sin(tm*18)*.02*Math.min(1,Math.abs(J.v)/6),B=mul(T(J.x,y+(Math.abs((J.x%S+S*3.5)%S-S/2)<HB&&Math.abs((J.z%S+S*3.5)%S-S/2)<HB?0:0),J.z),mul(RY(J.a),RZ(J.lean)));des(G,mt,mul(B,SC(1.25,1.25,1.25)));J.rot=(J.rot||0)+J.v*d*.9;for(const z of[1.05,-.95])des(G,rd,mul(B,mul(T(0,.52,z*1.25),mul(RX(J.rot),SC(1.25,1.25,1.25)))));
  cr_.forEach(o=>{if(G===PR)o.t+=o.v*d;const p=volta(o);des(G,o.m,mul(T(p[0],0,p[1]),RY(p[2])))});gt.forEach(o=>{if(G===PR)o.t+=o.v*d;const p=volta(o);des(G,o.m,mul(T(p[0],.24+Math.abs(Math.sin(o.t*3.2))*.09,p[1]),RY(p[2])))});
  if(G===PR){if(J.boost>0||J.v>19)for(let i=0;i<7;i++){const s=(tm*3+i*.37)%1;des(G,rs,mul(B,mul(T((i%2?1:-1)*(.8+(i*.31)%1),.5+(i*.47)%1.9,-2-s*5),SC(1,1,1-s*.6))))}if(sel>=0&&(J.auto||modo==='alto')){const l=LO[sel];des(G,an,mul(T(l.x,.25+Math.abs(Math.sin(tm*2.5))*.5,l.z),SC(1,1,1)))}}};
 gl.enable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,sf);gl.viewport(0,0,NS,NS);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(PS.p);gl.uniformMatrix4fv(PS.u('L'),false,Ls);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,3);cena(PS);gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.depthMask(false);gl.useProgram(PC.p);gl.uniform3fv(PC.u('X'),V.x);gl.uniform3fv(PC.u('Y'),V.y);gl.uniform3fv(PC.u('Z'),V.z);gl.uniform3fv(PC.u('D'),D);gl.uniform2f(PC.u('F'),fx,fy);gl.uniform1f(PC.u('Q'),noite);gl.uniform1f(PC.u('TM'),tm);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
 gl.useProgram(PR.p);gl.uniformMatrix4fv(PR.u('V'),false,VP);gl.uniformMatrix4fv(PR.u('L'),false,Ls);gl.uniform3fv(PR.u('E'),e);gl.uniform3fv(PR.u('D'),D);gl.uniform1f(PR.u('Q'),noite);gl.uniform1f(PR.u('FG'),vit?.0001:modo==='alto'?.0016:.0043);gl.uniform3f(PR.u('TN'),1,1,1);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,st);gl.uniform1i(PR.u('H'),0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,at);gl.uniform1i(PR.u('A'),1);
 const F=vit||modo==='alto'?[0,0,0]:ce,lz=LUZ.slice().sort((a,b)=>Math.hypot(a[0]-F[0],a[2]-F[2])-Math.hypot(b[0]-F[0],b[2]-F[2])).slice(0,10),fl=[];for(let i=0;i<10;i++)fl.push(...(lz[i]||[0,0,0,0]));gl.uniform4fv(PR.u('P'),fl);cena(PR);
 if(et){const W=cv.clientWidth,Hh=cv.clientHeight,ord=LO.map((l,i)=>{const p=[l.cx,modo==='alto'?12:11.5,l.cz],q=VP[3]*p[0]+VP[7]*p[1]+VP[11]*p[2]+VP[15];return{i,q,x:((VP[0]*p[0]+VP[4]*p[1]+VP[8]*p[2]+VP[12])/q*.5+.5)*W,y:(.5-(VP[1]*p[0]+VP[5]*p[1]+VP[9]*p[2]+VP[13])/q*.5)*Hh}}).sort((a,b)=>a.q-b.q),pt=[];ord.forEach(o=>{const b=EL[o.i],ww=b.offsetWidth||120;let ok=o.q>4&&(modo==='alto'||o.q<75)&&o.x>ww/2&&o.x<W-ww/2&&o.y>(W<600?120:110)&&o.y<Hh-(W<600?190:150)&&(modo==='alto'||pt.length<3);if(ok)for(const p of pt)if(Math.abs(p[0]-o.x)<(p[2]+ww)/2+6&&Math.abs(p[1]-o.y)<36)ok=false;if(ok)pt.push([o.x,o.y,ww]);b.style.visibility=ok?'visible':'hidden';if(ok)b.style.transform='translate('+(o.x-ww/2).toFixed(1)+'px,'+(o.y-32).toFixed(1)+'px)'})}
 if(mm)mapa()}
new ResizeObserver(()=>acorda()).observe(cv);
if(!vit)J.nao=perto();if(opt.sel!=null)escolhe(opt.sel);if(opt.modo==='alto')setModo('alto');desenha(0);requestAnimationFrame(quadro);
return{troca,vai,fecha:()=>{sel=-1;J.nao=perto()},vupt:()=>{J.boost=1.6;acorda()},setModo,escolhe,noite:v=>{nAlvo=v?1:0;noite=nAlvo;acorda()},foto:()=>{desenha(0)},J,CAM,LO,acorda,girar:v=>{CAM.yaw+=v;CAM.gira=performance.now();acorda()},fim:()=>{vivo=false;opt.sempre=0;removeEventListener('keydown',kd);removeEventListener('keyup',ku);const x=gl.getExtension('WEBGL_lose_context');if(x)x.loseContext()}};
}
