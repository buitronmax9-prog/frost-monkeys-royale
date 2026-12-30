// Realistic surfaces: every material samples one texture array (normal + brightness) baked by tools/make_textures.py
import * as THREE from './three.module.min.js';
export const L = { wood: 0, mud: 1, rock: 2, ice: 3, sandbag: 4, metal: 5, fabric: 6, bark: 7, fur: 8, skin: 9, concrete: 10, brick: 11, grass: 12, plain: -1, body: -2, cloth: -3 };
const SIZE = 512, LAYERS = 13, tS = { value: null };
{ // neutral stand-in so the game still runs if the picture fails to load
  const d = new Uint8Array(4 * LAYERS); for (let i = 0; i < LAYERS; i++) d.set([128, 128, 182, 255], i * 4); const t = new THREE.DataArrayTexture(d, 1, 1, LAYERS); t.needsUpdate = true; tS.value = t;
}
export async function loadSurfaces() {
  try {
    const r = await fetch(new URL('../textures/surfaces.webp', import.meta.url)); if (!r.ok) throw new Error(r.status);
    const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = SIZE; c.height = SIZE * LAYERS;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0); const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, SIZE, SIZE * LAYERS).data.buffer), SIZE, SIZE, LAYERS);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; tS.value = t;
  } catch (e) { console.warn('Surface textures did not load, using plain colours', e); }
}
const COMMON = `
precision highp sampler2DArray; uniform sampler2DArray tS; varying vec3 vT,vO,vON; varying float vK; vec2 sN=vec2(0.),sX=vec2(1.,0.),sY=vec2(0.,1.); float sG=0.;
vec3 tangentNormal(vec3 N,vec2 d,vec2 dx,vec2 dy){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition),a=cross(q1,N),b=cross(N,q0),T=a*dx.x+b*dy.x,B=a*dx.y+b*dy.y;float m=max(dot(T,T),dot(B,B)),s=m==0.?0.:inversesqrt(m);return normalize((T*d.x+B*d.y)*s+N);}
vec3 surf(float l,vec2 u,vec2 dx,vec2 dy){return textureGrad(tS,vec3(u,l),dx,dy).rgb;}`;
const SOLID = `{
  vec3 ox=dFdx(vO),oy=dFdy(vO);vec2 u=vT.xy,dx=dFdx(vT.xy),dy=dFdy(vT.xy);float l=floor(vT.z+.5);
  if(l<-1.5){vec3 a=abs(vON);l=l<-2.5?6.:vK>.5?8.:9.;if(a.x>a.y&&a.x>a.z){u=vO.yz;dx=ox.yz;dy=oy.yz;}else if(a.z>a.y){u=vO.yx;dx=ox.yx;dy=oy.yx;}else{u=vO.zx;dx=ox.zx;dy=oy.zx;}}
  if(l>-.5){float s=l<.5?1.:l<1.5?.55:l<2.5?.5:l<3.5?.42:l<4.5?.83:l<5.5?.8:l<6.5?2.6:l<7.5?.9:l<8.5?3.4:l<9.5?4.5:l<10.5?.45:l<11.5?1.:.6;
    vec3 t=surf(l,u*s,dx*s,dy*s);sN=(t.rg*2.-1.)*(l>7.5&&l<8.5?.8:1.);sX=dx;sY=dy;diffuseColor.rgb*=t.b*1.4;
    sG=l<.5?.10:l<1.5?.12:l<2.5?.10:l<3.5?.85:l<4.5?.05:l<5.5?.5:l<6.5?.03:l<7.5?.03:l<8.5?.07:l<9.5?.16:.05;}
  else sG=.9;}`;
const GROUND = `{ // vT.x = how grassy, vT.y = how wet
  vec3 ox=dFdx(vO),oy=dFdy(vO);vec2 u=vO.xz,dx=ox.xz,dy=oy.xz;vec3 w=abs(vON);if(w.x>.75){u=vO.yz;dx=ox.yz;dy=oy.yz;}else if(w.z>.75){u=vO.yx;dx=ox.yx;dy=oy.yx;}
  vec3 a=surf(1.,u*.36,dx*.36,dy*.36),m=surf(1.,u*.049,dx*.049,dy*.049);vec2 n=(a.rg*2.-1.)*1.1+(m.rg*2.-1.)*.7;float b=a.b*1.4*mix(1.,m.b*1.4,.7);sG=.07;
  if(vT.x>.01){vec3 k=surf(12.,u*.5,dx*.5,dy*.5);float f=smoothstep(.3,.7,vT.x+(m.b-.7)*1.4+(a.b-.7)*.5);n=mix(n,(k.rg*2.-1.)*.9,f);b=mix(b,k.b*1.4*mix(1.,m.b*1.4,.5),f);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.105,.05)*(.6+dot(diffuseColor.rgb,vec3(3.2))),f);}
  if(vT.y>.01){float f=smoothstep(.35,.65,vT.y-(a.b-.7)*.9);n*=1.-.85*f;b*=1.-.35*f;sG=mix(sG,1.,f);}
  sN=n;sX=dx;sY=dy;diffuseColor.rgb*=b;}`;
const FINISH = `{ // sunlight glints, plus a soft sheen on fur
  vec3 v=normalize(vViewPosition),h=normalize(v+directionalLights[0].direction);float s=pow(max(dot(normal,h),0.),mix(14.,70.,sG));outgoingLight+=directionalLights[0].color*s*sG*.32;
  if(vT.z<-1.5&&vK>.5)outgoingLight+=diffuseColor.rgb*pow(1.-max(dot(normal,v),0.),2.5)*.55;}
#include <opaque_fragment>`;
// Lambert lighting with textured detail. aTint 1 = takes the per-instance colour.
export function surfaceMaterial(o = {}) {
  const { ground, ...rest } = o, m = new THREE.MeshLambertMaterial({ vertexColors: true, ...rest });
  m.onBeforeCompile = s => {
    s.uniforms.tS = tS;
    s.vertexShader = 'attribute float aTint;attribute vec3 aTex;varying vec3 vT,vO,vON;varying float vK;\n' + s.vertexShader.replace('#include <color_vertex>', 'vColor=color;\n#ifdef USE_INSTANCING_COLOR\nvColor*=mix(vec3(1.),instanceColor,aTint);\n#endif\nvT=aTex;vO=position;vON=normal;vK=aTint;');
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + COMMON).replace('#include <color_fragment>', '#include <color_fragment>\n' + (ground ? GROUND : SOLID)).replace('#include <normal_fragment_maps>', 'normal=tangentNormal(normal,sN,sX,sY);').replace('#include <opaque_fragment>', FINISH);
  };
  m.customProgramCacheKey = () => 'surf' + !!ground; return m;
}
