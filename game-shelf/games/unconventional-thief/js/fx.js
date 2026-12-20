// =====================================================================
//  Retro look (PS1-era horror): the world renders at 240 lines into a
//  small target, then a full-screen pass adds a colour grade, chromatic
//  fringe, grain, ordered dithering into a limited palette, scanlines
//  and a vignette. Vertices snap to the low-res pixel grid (the classic
//  wobble), textures are pixel-sharp and shadows are hard-edged.
//  The paper list is drawn afterwards at full resolution so it stays readable.
// =====================================================================
const FX={on:true,h:240,jitter:true,dither:1};
const LOOKS={retro:{on:true,h:240},sharp:{on:true,h:360},clean:{on:false,h:240}};

// --- vertex snapping on every ordinary material ---
const snapU={value:new THREE.Vector2(320,240)},pxTex=new WeakSet(),snapped=new WeakSet();
function patchMaterial(m){
  if(!m||snapped.has(m)||m.isShaderMaterial||m.isPointsMaterial||m.isSpriteMaterial||m.isLineBasicMaterial)return;
  snapped.add(m);
  m.onBeforeCompile=sh=>{
    sh.uniforms.uSnap=snapU;
    sh.vertexShader='uniform vec2 uSnap;\n'+sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nif(gl_Position.w>0.0){vec4 sp=gl_Position;sp.xyz/=sp.w;sp.xy=floor(sp.xy*uSnap*0.5+0.5)/(uSnap*0.5);sp.xyz*=sp.w;gl_Position=sp;}');
  };
  m.customProgramCacheKey=()=>'snap1';
  for(const k of['map','emissiveMap','roughnessMap']){const t=m[k];if(t&&!pxTex.has(t)){pxTex.add(t);t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapNearestFilter;t.anisotropy=1;t.needsUpdate=true}}
  m.needsUpdate=true;
}
scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(patchMaterial)});
// hard, chunky shadows suit the look (and are cheaper)
renderer.shadowMap.type=THREE.BasicShadowMap;
moon.shadow.mapSize.set(1024,1024);
scene.fog.density=0.06;

// --- the low-res target and the full-screen pass ---
const fxTarget=new THREE.WebGLRenderTarget(320,240,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:true});
fxTarget.texture.encoding=THREE.sRGBEncoding; // the scene writes tone-mapped, gamma-encoded colour into it
const fxMat=new THREE.ShaderMaterial({
  uniforms:{tDiffuse:{value:fxTarget.texture},res:{value:new THREE.Vector2(320,240)},time:{value:0},danger:{value:0},levels:{value:22},dither:{value:1},grain:{value:0.075}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
  fragmentShader:`
uniform sampler2D tDiffuse;uniform vec2 res;uniform float time;uniform float danger;uniform float levels;uniform float dither;uniform float grain;
varying vec2 vUv;
float bayer2(vec2 a){a=floor(a);return fract(dot(a,vec2(0.5,a.y*0.75)));}
float bayer4(vec2 a){return bayer2(0.5*a)*0.25+bayer2(a);}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 px=floor(vUv*res);vec2 uv=(px+0.5)/res;
  vec2 c=uv-0.5;float r2=dot(c,c);
  float ab=(0.6+danger*1.3)/res.x*(0.4+r2*3.0);
  vec3 col;col.r=texture2D(tDiffuse,uv+c*ab*res.x*0.02).r;col.g=texture2D(tDiffuse,uv).g;col.b=texture2D(tDiffuse,uv-c*ab*res.x*0.02).b;
  // grade: drained colour, sickly green-brown shadows, warm-ish highlights
  float l=dot(col,vec3(0.299,0.587,0.114));
  col=mix(vec3(l),col,0.62+danger*0.25);
  col=col*vec3(0.96,1.0,0.9)+vec3(0.012,0.016,0.006)*(1.0-l);
  col=pow(col,vec3(1.08));
  col.r+=danger*0.05*(1.0-l);
  // grain (chunky, per low-res pixel, changes every frame)
  float n=hash(px+fract(time*7.13)*vec2(91.7,37.3));
  col+=(n-0.5)*(grain+danger*0.05);
  // vignette + faint scanlines
  col*=1.0-(0.75+danger*0.4)*r2*1.6;
  col*=1.0-0.06*mod(px.y,2.0);
  // ordered dither into a small palette
  col+=(bayer4(px)-0.5)/levels*dither;
  col=floor(col*levels+0.5)/levels;
  gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
}`,depthTest:false,depthWrite:false});
const fxScene=new THREE.Scene(),fxCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const fxQuad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),fxMat);fxQuad.frustumCulled=false;fxScene.add(fxQuad);

// --- the paper list gets its own crisp pass on top ---
const paperScene=new THREE.Scene(),paperCam=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,0.03,10);
paperScene.add(paperCam);camera.remove(paperRig);paperCam.add(paperRig);

function fxResize(){
  const h=FX.h,w=Math.max(1,Math.round(h*innerWidth/innerHeight));
  fxTarget.setSize(w,h);fxMat.uniforms.res.value.set(w,h);
  snapU.value.set(FX.on&&FX.jitter?w:1e5,FX.on&&FX.jitter?h:1e5);
  paperCam.aspect=innerWidth/innerHeight;paperCam.updateProjectionMatrix();
}
addEventListener('resize',fxResize);fxResize();
function setLook(name){const L=LOOKS[name]||LOOKS.retro;FX.on=L.on;FX.h=L.h;fxResize();const gr=document.getElementById('grain');if(gr)gr.classList.toggle('off',FX.on);try{localStorage.setItem('uncThiefLook',name)}catch(e){}}
let fxTime=0;
function renderFrame(dt){
  fxTime+=dt;
  if(FX.on){
    renderer.setRenderTarget(fxTarget);renderer.render(scene,camera);renderer.setRenderTarget(null);
    fxMat.uniforms.time.value=fxTime;fxMat.uniforms.dither.value=FX.dither;
    const want=(typeof O!=='undefined'&&O.mode==='chasing')?1:Math.min(1,G.alert*0.8);
    fxMat.uniforms.danger.value+=(want-fxMat.uniforms.danger.value)*Math.min(1,dt*3);
    renderer.render(fxScene,fxCam);
  }else renderer.render(scene,camera);
  if(paperRig.visible){renderer.autoClear=false;renderer.clearDepth();renderer.render(paperScene,paperCam);renderer.autoClear=true}
}
{let saved='retro';try{saved=localStorage.getItem('uncThiefLook')||'retro'}catch(e){}const sel=document.getElementById('lookSel');if(sel){sel.value=LOOKS[saved]?saved:'retro';sel.addEventListener('change',()=>setLook(sel.value))}setLook(LOOKS[saved]?saved:'retro')}
