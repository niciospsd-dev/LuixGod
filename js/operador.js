/* OPERADOR 3D — LuixGod
   Modelo 3D (forma gerada a partir das 4 vistas + textura projetada das fotos, finalizado no Blender).
   Gira ao arrastar (mouse/dedo), setas do teclado, intro com uma volta e balanço leve parado. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';

const cv=document.getElementById('op3d');
if(cv){
  const stage=cv.closest('.op'),hero=document.getElementById('hero'),angEl=document.getElementById('opAngle');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try{renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'high-performance'})}
  catch(e){stage.classList.add('op-fail')}
  if(renderer){
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.NoToneMapping;
    const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(20,1,.1,50);
    // a textura já traz a iluminação das fotos; aqui só um recorte vermelho atrás e um preenchimento suave
    scene.add(new THREE.HemisphereLight(0xffffff,0x222222,.55));
    const key=new THREE.DirectionalLight(0xffffff,.55);key.position.set(.6,.8,2);scene.add(key);
    const rimR=new THREE.DirectionalLight(0xff2a14,4.2);rimR.position.set(-2.2,1,-1.6);scene.add(rimR);
    const rimL=new THREE.DirectionalLight(0xff3b22,2.2);rimL.position.set(2.4,.4,-1.2);scene.add(rimL);
    const pivot=new THREE.Group();scene.add(pivot);
    let size=null;

    const draco=new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
    new GLTFLoader().setDRACOLoader(draco).load(cv.dataset.src,g=>{
      const m=g.scene;
      m.traverse(o=>{if(o.isMesh){
        const map=o.material.map;map.anisotropy=renderer.capabilities.getMaxAnisotropy();
        o.material=new THREE.MeshStandardMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.78,roughness:.85,metalness:0});
      }});
      const box=new THREE.Box3().setFromObject(m),c=box.getCenter(new THREE.Vector3());
      m.position.sub(c);pivot.add(m);
      size=box.getSize(new THREE.Vector3());
      fit();stage.classList.add('ready');run();
    },undefined,()=>stage.classList.add('op-fail'));

    function fit(){
      const w=stage.clientWidth,h=stage.clientHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(w,h,false);
      cam.aspect=w/h;
      if(size){
        // topo da cabeça a 74% da metade superior; o corte da cintura passa um pouco da borda de baixo
        const hh=size.y,top=cam.aspect<.8?.6:.74,bot=-1.04,t=Math.tan(cam.fov*Math.PI/360);
        let k=hh/(top-bot),ty=hh/2-top*k;
        const kw=(Math.max(size.x,size.z)*.55)/(.92*cam.aspect);if(kw>k){k=kw;ty=-hh/2-bot*k}
        cam.position.set(0,ty,k/t);cam.lookAt(0,ty,0);
      }
      cam.updateProjectionMatrix();draw();
    }

    let rot=reduce?0:-Math.PI*2,vel=0,dragging=false,lx=0,idle=0,intro=reduce?null:0,last=performance.now(),t0=last,running=false,visible=true;
    function draw(){
      pivot.rotation.y=rot;renderer.render(scene,cam);
      const deg=Math.round(((-rot*180/Math.PI)%360+360)%360);
      if(angEl)angEl.textContent=String(deg).padStart(3,'0')+'°';
      stage.style.setProperty('--r',(-rot*180/Math.PI).toFixed(1)+'deg');
    }
    const ease=t=>1-Math.pow(1-t,4);
    function frame(now){
      const dt=Math.min((now-last)/1000,.05);last=now;
      if(intro!==null&&hero.classList.contains('go')){intro+=dt/2.6;rot=-Math.PI*2*(1-ease(Math.min(intro,1)));if(intro>=1)intro=null}
      else if(!dragging&&intro===null){
        rot+=vel;vel*=Math.pow(.05,dt);idle+=dt;
        if(idle>2.4&&Math.abs(vel)<.002&&!reduce){
          const home=Math.round(rot/(Math.PI*2))*Math.PI*2,sway=Math.sin((now-t0)/1000*.5)*.22;
          rot+=(home+sway-rot)*Math.min(dt*1.3,1);
        }
      }
      draw();
      if(visible&&!document.hidden&&!(reduce&&!dragging&&Math.abs(vel)<.0005))requestAnimationFrame(frame);else running=false;
    }
    const run=()=>{if(!running&&size){running=true;last=performance.now();requestAnimationFrame(frame)}};
    stage.addEventListener('pointerdown',e=>{if(e.button)return;dragging=true;intro=null;lx=e.clientX;vel=0;stage.setPointerCapture(e.pointerId);stage.classList.add('drag');run()});
    stage.addEventListener('pointermove',e=>{if(!dragging)return;const dx=e.clientX-lx;lx=e.clientX;rot+=dx*.0095;vel=dx*.0095;idle=0});
    const up=()=>{if(!dragging)return;dragging=false;idle=0;stage.classList.remove('drag');run()};
    stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
    cv.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();intro=null;vel=(e.key==='ArrowLeft'?-1:1)*.06;idle=0;run()}});
    new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible)run()}).observe(stage);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)run()});
    new ResizeObserver(fit).observe(stage);
    cv.setAngle=a=>{intro=null;rot=-a*Math.PI/180;vel=0;idle=-1e9;run()};
  }
}
