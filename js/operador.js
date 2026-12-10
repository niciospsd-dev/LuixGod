/* OPERADOR 3D — LuixGod
   Reconstrói o volume do Luis a partir das 5 vistas da imagem de turnaround:
   1. separa o fundo branco e acha cada vista (frente, 3/4, lado, costas, outro 3/4);
   2. para cada fatia de altura, intersecta as silhuetas (casco visual) e mede o raio em 144 direções;
   3. monta a malha e pinta com as próprias fotos projetadas, misturadas conforme o ângulo da câmera.
   Sem bibliotecas: WebGL2 puro. */
(()=>{
  const cv=document.getElementById('op3d');if(!cv)return;
  const stage=cv.closest('.op'),hero=document.getElementById('hero');
  const angEl=document.getElementById('opAngle');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const QA=36,KK=36;                       // 3/4 calibrado em 36°; KK = nitidez da troca entre fotos
  const VIEWS=[0,-QA,-90,180,QA];          // ângulo da câmera de cada vista, na ordem da imagem
  const TOL=[3,9,3,3,9];                   // folga (px) por vista: as 3/4 geradas por IA não são exatas
  const Y0=210,Y1=903;                     // faixa da imagem com as figuras
  const NT=144,STEP=3,S=1/350;

  const img=new Image();img.decoding='async';img.src=cv.dataset.src;
  const go=()=>img.decode().then(()=>setTimeout(build,20)).catch(()=>stage.classList.add('op-fail'));
  (window.requestIdleCallback||setTimeout)(go);

  function build(){
    const W=img.naturalWidth,H=Y1-Y0,N=W*H;
    const c=document.createElement('canvas');c.width=W;c.height=H;
    const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,-Y0);
    const id=x.getImageData(0,0,W,H),d=id.data;

    /* 1. fundo: flood fill a partir das bordas em tons claros e neutros */
    const bg=new Uint8Array(N),st=new Int32Array(N);let sp=0;
    const light=p=>{const k=p<<2,r=d[k],g=d[k+1],b=d[k+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b);return mn>185&&mx-mn<22};
    const push=p=>{if(!bg[p]&&light(p)){bg[p]=1;st[sp++]=p}};
    for(let i=0;i<W;i++){push(i);push((H-1)*W+i)}
    for(let y=0;y<H;y++){push(y*W);push(y*W+W-1)}
    while(sp){const p=st[--sp],px=p%W;if(px>0)push(p-1);if(px<W-1)push(p+1);if(p>=W)push(p-W);if(p<N-W)push(p+W)}
    let fg=new Uint8Array(N);for(let p=0;p<N;p++)fg[p]=bg[p]?0:1;
    for(let pass=0;pass<2;pass++){              // tira o halo claro da borda
      const f2=new Uint8Array(N);
      for(let y=1;y<H-1;y++)for(let i=1;i<W-1;i++){const p=y*W+i;f2[p]=fg[p]&fg[p-1]&fg[p+1]&fg[p-W]&fg[p+W]}
      for(let i=0;i<W;i++){const p=(H-1)*W+i;f2[p]=fg[p]}
      fg=f2;
    }

    /* vistas: colunas com figura */
    const col=new Int32Array(W);
    for(let y=0;y<H;y++)for(let i=0;i<W;i++)col[i]+=fg[y*W+i];
    const seg=[];let s0=-1;
    for(let i=0;i<=W;i++){const on=i<W&&col[i]>3;if(on&&s0<0)s0=i;if(!on&&s0>=0){if(i-s0>40)seg.push([s0,i-1]);s0=-1}}
    if(seg.length!==5){stage.classList.add('op-fail');return}
    // eixo de giro de cada vista: centro do quadril (últimas linhas)
    const ax=seg.map(([a,b])=>{let sx=0,n=0;for(let y=H-70;y<H-4;y++)for(let i=a;i<=b;i++)if(fg[y*W+i]){sx+=i;n++}return sx/n});
    let top=H;for(let y=0;y<H&&top===H;y++)for(let i=seg[0][0];i<=seg[0][1];i++)if(fg[y*W+i]){top=y;break}

    /* textura: cor da figura "vaza" para fora da borda, alfa = máscara */
    const vis=fg.slice(),dist=new Uint8Array(N),q=new Int32Array(N);let qh=0,qt=0;
    for(let p=0;p<N;p++)if(fg[p])q[qt++]=p;
    while(qh<qt){
      const p=q[qh++];if(dist[p]>=28)continue;const px=p%W;
      const nb=[px>0?p-1:-1,px<W-1?p+1:-1,p>=W?p-W:-1,p<N-W?p+W:-1];
      for(const n of nb)if(n>=0&&!vis[n]){vis[n]=1;dist[n]=dist[p]+1;const a=n<<2,b=p<<2;d[a]=d[b];d[a+1]=d[b+1];d[a+2]=d[b+2];q[qt++]=n}
    }
    for(let p=0;p<N;p++)d[(p<<2)+3]=fg[p]?255:0;

    /* 2. casco visual por fatias */
    const P=new Int32Array((W+1)*H);
    for(let y=0;y<H;y++){let acc=0;const o=y*(W+1);for(let i=0;i<W;i++){P[o+i]=acc;acc+=fg[y*W+i]}P[o+W]=acc}
    const cA=VIEWS.map(a=>Math.cos(a*Math.PI/180)),sA=VIEWS.map(a=>Math.sin(a*Math.PI/180));
    const inside=(X,Z,y)=>{
      const o=y*(W+1);
      for(let v=0;v<5;v++){
        const u=Math.round(ax[v]+X*cA[v]-Z*sA[v]),t=TOL[v];
        const lo=Math.max(u-t,seg[v][0]),hi=Math.min(u+t,seg[v][1]);
        if(hi<lo||P[o+hi+1]-P[o+lo]<=0)return false;
      }
      return true;
    };
    const rows=[],R=300,G=64,gs=2*R/G;
    for(let y=Math.max(top-2,0);y<H-3;y+=STEP){
      let sx=0,sz=0,n=0;
      for(let gi=0;gi<G;gi++)for(let gj=0;gj<G;gj++){const X=-R+(gi+.5)*gs,Z=-R+(gj+.5)*gs;if(inside(X,Z,y)){sx+=X;sz+=Z;n++}}
      if(!n){if(rows.length)break;continue}
      rows.push({y,cx:sx/n,cz:sz/n,r:new Float32Array(NT)});
    }
    for(const row of rows){
      if(!inside(row.cx,row.cz,row.y))continue;
      for(let k=0;k<NT;k++){
        const th=k/NT*Math.PI*2,dx=Math.cos(th),dz=Math.sin(th);let t=0;
        while(t<340&&inside(row.cx+dx*t,row.cz+dz*t,row.y))t+=1.5;
        row.r[k]=Math.max(t-1.5,0);
      }
    }
    // suaviza: ao redor, ao longo da altura, e o centro de cada fatia
    const K=[1,4,6,4,1];
    for(let pass=0;pass<2;pass++){
      for(const row of rows){const r=row.r,o=new Float32Array(NT);for(let k=0;k<NT;k++){let a=0;for(let j=-2;j<=2;j++)a+=r[(k+j+NT)%NT]*K[j+2];o[k]=a/16}row.r=o}
      const nr=rows.map((row,i)=>{const o=new Float32Array(NT);for(let k=0;k<NT;k++){let a=0,w=0;for(let j=-2;j<=2;j++){const rr=rows[i+j];if(rr){a+=rr.r[k]*K[j+2];w+=K[j+2]}}o[k]=a/w}return o});
      rows.forEach((row,i)=>row.r=nr[i]);
    }
    for(let pass=0;pass<4;pass++){
      const nc=rows.map((row,i)=>{let a=0,b=0,w=0;for(let j=-2;j<=2;j++){const rr=rows[i+j];if(rr){a+=rr.cx*K[j+2];b+=rr.cz*K[j+2];w+=K[j+2]}}return [a/w,b/w]});
      rows.forEach((row,i)=>{row.cx=nc[i][0];row.cz=nc[i][1]});
    }

    /* malha */
    const nR=rows.length,nV=nR*NT+1;
    const pos=new Float32Array(nV*3),nor=new Float32Array(nV*3),idx=[];
    rows.forEach((row,i)=>{for(let k=0;k<NT;k++){const th=k/NT*Math.PI*2,o=(i*NT+k)*3;pos[o]=row.cx+Math.cos(th)*row.r[k];pos[o+1]=row.y;pos[o+2]=row.cz+Math.sin(th)*row.r[k]}});
    const apex=nR*NT;pos[apex*3]=rows[0].cx;pos[apex*3+1]=rows[0].y-STEP*.8;pos[apex*3+2]=rows[0].cz;
    for(let k=0;k<NT;k++)idx.push(apex,(k+1)%NT,k);
    for(let i=0;i<nR-1;i++)for(let k=0;k<NT;k++){const a=i*NT+k,b=i*NT+(k+1)%NT,c2=a+NT,d2=b+NT;idx.push(a,b,c2,b,d2,c2)}
    for(let t=0;t<idx.length;t+=3){
      const a=idx[t]*3,b=idx[t+1]*3,e=idx[t+2]*3;
      const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[e]-pos[a],vy=pos[e+1]-pos[a+1],vz=pos[e+2]-pos[a+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      for(const p of [a,b,e]){nor[p]+=nx;nor[p+1]+=ny;nor[p+2]+=nz}
    }
    // normais apontando para fora
    let dot=0;rows.forEach((row,i)=>{const o=(i*NT)*3;dot+=(pos[o]-row.cx)*nor[o]+(pos[o+2]-row.cz)*nor[o+2]});
    const sg=dot<0?-1:1;
    for(let i=0;i<nV;i++){const o=i*3,l=Math.hypot(nor[o],nor[o+1],nor[o+2])||1;nor[o]*=sg/l;nor[o+1]*=sg/l;nor[o+2]*=sg/l}

    let maxR=0;rows.forEach(r=>{for(const v of r.r)maxR=Math.max(maxR,v+Math.hypot(r.cx,r.cz))});
    gl3d({W,H,id,ax,pos,nor,idx:new Uint16Array(idx),yTop:rows[0].y,yBot:rows[nR-1].y,maxR,seg});
  }

  /* 3. render */
  function gl3d(m){
    const gl=cv.getContext('webgl2',{antialias:true,premultipliedAlpha:true,alpha:true});
    if(!gl){fallback(m);return}
    const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(o);return o};
    const pr=gl.createProgram();
    gl.attachShader(pr,sh(gl.VERTEX_SHADER,`#version 300 es
in vec3 aP;in vec3 aN;uniform mat4 uM;uniform float uRot,uS,uYc;
out vec3 vP;out vec3 vN;out vec3 vW;
void main(){vP=aP;vN=aN;float c=cos(uRot),s=sin(uRot);
vec3 p=vec3(aP.x,uYc-aP.y,aP.z)*uS;
vec3 q=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);
vW=vec3(c*aN.x+s*aN.z,-aN.y,-s*aN.x+c*aN.z);
gl_Position=uM*vec4(q,1.);}`));
    gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec3 vP;in vec3 vN;in vec3 vW;
uniform sampler2D uT;uniform vec2 uTex;uniform float uAx[5];uniform vec2 uCv[5];uniform vec3 uV;uniform float uYb,uK;
out vec4 o;
void main(){
 vec3 n=normalize(vN);vec3 acc=vec3(0.);float ws=0.;
 for(int i=0;i<5;i++){
  vec2 c=uCv[i];
  float u=(uAx[i]+vP.x*c.y-vP.z*c.x)/uTex.x;
  vec4 t=texture(uT,vec2(u,vP.y/uTex.y));
  float dn=n.x*c.x+n.z*c.y,dv=uV.x*c.x+uV.z*c.y;
  if(i==2){dn=abs(dn);dv=abs(dv);}
  float w=pow(max(dn,0.),2.)*(.004+pow(max(dv,0.),uK))*(.03+t.a);
  acc+=t.rgb*w;ws+=w;
 }
 vec3 col=ws>1e-8?acc/ws:vec3(.07);
 vec3 nw=normalize(vW);float f=max(nw.z,0.);
 float rim=pow(1.-f,3.);
 col=col*(.82+.26*f)+vec3(.94,.1,.05)*rim*(.55+.45*max(-nw.x,0.))*.9;
 col+=vec3(.6,.6,.62)*pow(1.-f,6.)*max(nw.x,0.)*.25;
 float a=smoothstep(uYb,uYb-60.,vP.y);
 o=vec4(col*a,a);
}`));
    gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){fallback(m);return}
    gl.useProgram(pr);
    const buf=(data,loc,n)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);const l=gl.getAttribLocation(pr,loc);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,0,0)};
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    buf(m.pos,'aP',3);buf(m.nor,'aN',3);
    const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.idx,gl.STATIC_DRAW);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m.id);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const U=n=>gl.getUniformLocation(pr,n);
    gl.uniform1i(U('uT'),0);gl.uniform2f(U('uTex'),m.W,m.H);
    gl.uniform1fv(U('uAx'),m.ax);
    gl.uniform2fv(U('uCv'),VIEWS.flatMap(a=>[Math.sin(a*Math.PI/180),Math.cos(a*Math.PI/180)]));
    gl.uniform1f(U('uS'),S);gl.uniform1f(U('uYc'),(m.yTop+m.yBot)/2);gl.uniform1f(U('uYb'),m.yBot);gl.uniform1f(U("uK"),KK);
    const uM=U('uM'),uRot=U('uRot'),uV=U('uV');
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);

    let mvp=new Float32Array(16);
    const fit=()=>{
      const dpr=Math.min(devicePixelRatio||1,2),w=stage.clientWidth,h=stage.clientHeight;
      cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);gl.viewport(0,0,cv.width,cv.height);
      const asp=w/h,hh=(m.yBot-m.yTop)*S,top=.74,bot=-1.04;
      let k=hh/(top-bot),ty=hh/2-top*k;
      const kw=(m.maxR*S*1.05)/(.92*asp);if(kw>k){k=kw;ty=-hh/2-bot*k}
      const fov=20*Math.PI/180,f=1/Math.tan(fov/2),dist=k*f,n=.1,fa=50,A=(fa+n)/(n-fa),B=2*fa*n/(n-fa);
      mvp=new Float32Array([f/asp,0,0,0, 0,f,0,0, 0,0,A,-1, 0,-f*ty,-A*dist+B,dist]);
      draw();
    };

    /* giro: intro com uma volta completa, arrastar com inércia, teclado, e balanço leve parado */
    let rot=reduce?0:-Math.PI*2,vel=0,dragging=false,lx=0,idle=0,intro=reduce?null:0,last=performance.now(),t0=last,running=false,visible=true;
    function draw(){
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(uM,false,mvp);gl.uniform1f(uRot,rot);gl.uniform3f(uV,-Math.sin(rot),0,Math.cos(rot));
      gl.drawElements(gl.TRIANGLES,m.idx.length,gl.UNSIGNED_SHORT,0);
      const deg=Math.round(((rot*180/Math.PI)%360+360)%360);
      if(angEl)angEl.textContent=String(deg).padStart(3,'0')+'°';
      stage.style.setProperty('--r',(rot*180/Math.PI).toFixed(1)+'deg');
    }
    const ease=t=>1-Math.pow(1-t,4);
    function frame(now){
      const dt=Math.min((now-last)/1000,.05);last=now;
      if(intro!==null&&hero.classList.contains('go')){intro+=dt/2.6;rot=-Math.PI*2*(1-ease(Math.min(intro,1)));if(intro>=1)intro=null}
      else if(!dragging&&intro===null){
        rot+=vel;vel*=Math.pow(.05,dt);
        idle+=dt;
        if(idle>2.2&&Math.abs(vel)<.002&&!reduce){
          const home=Math.round(rot/(Math.PI*2))*Math.PI*2,sway=Math.sin((now-t0)/1000*.55)*.16;
          rot+=(home+sway-rot)*Math.min(dt*1.4,1);
        }
      }
      draw();
      if(visible&&!document.hidden&&!(reduce&&!dragging&&Math.abs(vel)<.0005))requestAnimationFrame(frame);else running=false;
    }
    const run=()=>{if(!running){running=true;last=performance.now();requestAnimationFrame(frame)}};
    stage.addEventListener('pointerdown',e=>{if(e.button)return;dragging=true;intro=null;lx=e.clientX;vel=0;stage.setPointerCapture(e.pointerId);stage.classList.add('drag');run()});
    stage.addEventListener('pointermove',e=>{if(!dragging)return;const dx=e.clientX-lx;lx=e.clientX;rot+=dx*.0095;vel=dx*.0095;idle=0});
    const up=()=>{if(!dragging)return;dragging=false;idle=0;stage.classList.remove('drag');run()};
    stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
    cv.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();intro=null;vel=(e.key==='ArrowLeft'?-1:1)*.06;idle=0;run()}});
    new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible)run()}).observe(stage);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)run()});
    new ResizeObserver(fit).observe(stage);
    cv.setAngle=a=>{intro=null;rot=a*Math.PI/180;vel=0;idle=-1e9;run()};
    fit();stage.classList.add('ready');run();
  }

  /* sem WebGL2: mostra a vista de frente recortada */
  function fallback(m){
    const x=cv.getContext('2d');if(!x)return;
    const [a,b]=m.seg[0],w=b-a+1,c=document.createElement('canvas');c.width=m.W;c.height=m.H;c.getContext('2d').putImageData(m.id,0,0);
    const fit=()=>{cv.width=stage.clientWidth;cv.height=stage.clientHeight;const s=Math.min(cv.width*.9/w,cv.height*1.05/(m.H-m.yTop));x.clearRect(0,0,cv.width,cv.height);x.drawImage(c,a,m.yTop,w,m.H-m.yTop,(cv.width-w*s)/2,cv.height-(m.H-m.yTop)*s,w*s,(m.H-m.yTop)*s)};
    new ResizeObserver(fit).observe(stage);fit();stage.classList.add('ready','op-flat');
  }
})();
