import * as THREE from 'three';
import { rng } from './util.js';
import * as T from './tex.js';

export const TIMES = {
  day: { sun: [.42, .72, .5], sunC: 0xfff1da, sunI: 4.3, top: 0x0f52b8, hor: 0xc9deee, low: 0xb9c8cf, hemiS: 0xbdd6f2, hemiG: 0x8d8672, hemiI: 1.25, night: 0, exp: 1.04, cloud: .55, env: .55 },
  dusk: { sun: [-.9, .15, .36], sunC: 0xffb277, sunI: 3, top: 0x35508f, hor: 0xf5b683, low: 0xc79c80, hemiS: 0xa9b2d0, hemiG: 0x83705c, hemiI: 1.05, night: .8, exp: 1, cloud: .7, env: .5 },
  night: { sun: [.5, .7, -.35], sunC: 0x9db4e6, sunI: .85, top: 0x050a1c, hor: 0x1d2a48, low: 0x141b2c, hemiS: 0x31436e, hemiG: 0x1c1a1c, hemiI: 1.15, night: 1, exp: 1.15, cloud: .25, env: .35 },
};
export function buildSky(scene, renderer, city) {
  const u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, cloud: { value: .5 }, night: { value: 0 }, t: { value: 0 }, grey: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,low,sun,sunC;uniform float cloud,night,t,grey;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=v.y;vec3 c=mix(hor,top,pow(clamp(y,0.,1.),.4));c=mix(c,low,smoothstep(0.,-.12,y));
float sd=max(dot(v,sun),0.);c+=sunC*(pow(sd,6.)*.12+pow(sd,60.)*.25)*(1.-grey);c+=sunC*smoothstep(.9994,.9998,sd)*mix(12.,3.,night)*(1.-grey);
if(y>.015){vec2 q=v.xz/(y+.12)*1.15+t*.004;float f=smoothstep(.46,.86,fb(q)+grey*.3);float sh=fb(q+sun.xz*.18);vec3 cc=mix(mix(vec3(1.),sunC,.35)*mix(1.,.62,sh),hor*.8,night*.85);c=mix(c,cc,f*cloud*smoothstep(.015,.16,y));
if(night>.9){vec2 g=vec2(atan(v.z,v.x)*90.,y*140.);float s=h(floor(g));vec2 o=fract(g)-.5;c+=step(.985,s)*smoothstep(.16,.0,length(o))*(1.-f)*(.5+.5*sin(t*2.+s*900.))*smoothstep(.05,.3,y)*(1.-grey);}}
c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.92,.96,1.),grey*.8);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); dome.renderOrder = -1000; dome.frustumCulled = false; scene.add(dome);
  const envScene = new THREE.Scene(), envMat = mat.clone(); envMat.uniforms = u; envMat.vertexShader = 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'; envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), envMat));
  const pm = new THREE.PMREMGenerator(renderer); let env = null;
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; sun.shadow.radius = 2.4; const sc = sun.shadow.camera; sc.near = 1; sc.far = 900; scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(hemi);
  scene.fog = new THREE.Fog(0xffffff, 200, 3000);
  const S = { u, sun, hemi, night: 0, weather: 'clear', time: 'day', range: 0 };
  const snowMats = [];
  S.apply = (time = S.time, weather = S.weather) => {
    S.time = time; S.weather = weather; const p = TIMES[time], wet = weather !== 'clear', g = wet ? .85 : 0;
    u.top.value.set(p.top); u.hor.value.set(p.hor); u.low.value.set(p.low); u.sun.value.set(...p.sun).normalize(); u.sunC.value.set(p.sunC); u.cloud.value = wet ? 1 : p.cloud; u.night.value = p.night; u.grey.value = g;
    sun.color.set(p.sunC); sun.intensity = p.sunI * (wet ? .22 : 1); hemi.color.set(p.hemiS); hemi.groundColor.set(p.hemiG); hemi.intensity = p.hemiI * (wet ? 1.5 : 1);
    S.night = wet ? Math.max(p.night, .35) : p.night; renderer.toneMappingExposure = p.exp;
    const f = new THREE.Color(p.hor); if (wet) { const l = (f.r + f.g + f.b) / 3 * .82; f.lerp(new THREE.Color(l * .94, l * .98, l * 1.03), .8); } scene.fog.color.copy(f);
    for (const [m, k] of city.night) m.emissiveIntensity = k * S.night * (time === 'dusk' ? .8 : 1);
    for (const m of city.wet) { m.roughness = weather === 'rain' ? .18 : .93; m.metalness = weather === 'rain' ? .3 : 0; m.color.set(weather === 'rain' ? 0x7d8084 : 0xffffff); }
    if (!snowMats.length) scene.traverse(o => { const m = o.material; if (m && m.isMeshStandardMaterial && (o.renderOrder < 0 || m === city.mats.roof || m === city.mats.steel || m === city.greyTile || o.userData.snow) && m !== city.waterMat && !snowMats.includes(m)) snowMats.push(m); });
    const sn = weather === 'snow' ? [.42, .5, .13][['day', 'dusk', 'night'].indexOf(time)] : 0; for (const m of snowMats) { m.emissive.setRGB(sn, sn * 1.02, sn * 1.06); if (!m.emissiveMap) m.emissiveIntensity = 1; }
    env?.dispose(); env = pm.fromScene(envScene, 0, .1, 100); scene.environment = env.texture; scene.environmentIntensity = p.env * (wet ? .8 : 1);
    rain.visible = weather === 'rain'; snow.visible = weather === 'snow';
  };
  // precipitation in a box that follows the camera
  const mk = (n, line) => { const g = new THREE.BufferGeometry(), p = [], e = [], r = rng(5); for (let i = 0; i < n; i++) { const a = [r() * 50, r() * 30, r() * 50]; for (let k = 0; k < (line ? 2 : 1); k++) { p.push(...a); e.push(k); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(e, 1)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: u.t, c: { value: new THREE.Vector3() } }, vertexShader: `attribute float e;uniform float t;uniform vec3 c;void main(){vec3 s=vec3(50.,30.,50.),v=${line ? 'vec3(1.5,-22.,0.)' : 'vec3(sin(position.y+t*.7)*.12,-1.5,cos(position.x+t*.6)*.12)'};vec3 p=position+${line ? 'v*t' : 'vec3(sin(t*.6+position.y)*1.2,-1.5*t,cos(t*.5+position.x)*1.2)'};p=mod(p-c+s*.5,s)-s*.5+c;p-=v*e*.028;vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=${line ? '1.' : 'clamp(70./-q.z,1.,9.)'};}`, fragmentShader: line ? 'void main(){gl_FragColor=vec4(.75,.82,.9,.34);}' : 'void main(){float a=smoothstep(.5,.2,length(gl_PointCoord-.5));gl_FragColor=vec4(.95,.97,1.,a*.85);}' }); const o = line ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; scene.add(o); return o; };
  const rain = mk(5200, true), snow = mk(5200, false);
  // fireworks
  const pool = []; const FN = 260;
  for (let i = 0; i < 9; i++) { const g = new THREE.BufferGeometry(), d = [], k = [], r = rng(60 + i); for (let j = 0; j < FN; j++) for (let q = 0; q < 5; q++) { const a = r() * 0 + j * 2.39996, y = 1 - 2 * (j + .5) / FN, l = Math.sqrt(1 - y * y); d.push(Math.cos(a) * l, y, Math.sin(a) * l); k.push(q / 5); } g.setAttribute('position', new THREE.Float32BufferAttribute(d, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 9 }, o: { value: new THREE.Vector3() }, c: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, s: { value: 1 } }, vertexShader: 'attribute float k;uniform float a,s;uniform vec3 o;varying float f;varying float w;void main(){vec3 p;float b=a-1.3;w=fract(sin(dot(position,vec3(12.9,78.2,37.7)))*43758.5);if(b<0.){p=o*vec3(1.,max(0.,1.-b*b/1.69),1.)-vec3(0.,(k+w*.2)*14.,0.);f=max(0.,1.-k-w*.2)*.03;}else{float q=max(0.,b-k*.16);p=o+position*s*(.82+.36*w)*(1.-exp(-q*1.9))-vec3(0.,q*q*3.4,0.);f=(1.-k)*max(0.,1.-b/2.7);f*=b>1.3?.55+.45*sin(b*40.+w*60.):1.;}vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(3600./-v.z,3.5,26.)*(1.-k*.45)*(b<0.?.3:1.);}', fragmentShader: 'uniform vec3 c,c2;varying float f;varying float w;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(c,c2,step(.5,w))*3.4,smoothstep(.5,.05,r)*f);}' }); const o = new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; scene.add(o); pool.push({ o, m, a: 9, boom: true }); }
  const FC = [0xff3b2a, 0xffc93c, 0x4fd0ff, 0x7dff6a, 0xff6ad5, 0xffffff, 0xffa13c]; let next = 0; S.fire = false; S.onBoom = () => { };
  S.launch = (x, z) => { const p = pool.find(q => q.a > 4.2); if (!p) return; p.a = 0; p.boom = false; p.m.uniforms.o.value.set(x + (Math.random() - .5) * 170, 85 + Math.random() * 75, z + (Math.random() - .5) * 170); p.m.uniforms.c.value.set(FC[Math.random() * 7 | 0]); p.m.uniforms.c2.value.set(FC[Math.random() * 7 | 0]); p.m.uniforms.s.value = 34 + Math.random() * 34; };
  S.update = (dt, cam, focus, high) => {
    u.t.value += dt; const w = rain.material.uniforms.c.value; w.copy(cam.position); snow.material.uniforms.c.value.copy(w);
    const e = high ? 420 : 95; if (S.range !== e) { S.range = e; sc.left = sc.bottom = -e; sc.right = sc.top = e; sc.updateProjectionMatrix(); }
    const tx = 2 * e / 2048 * 8, fx = Math.round(focus.x / tx) * tx, fz = Math.round(focus.z / tx) * tx; sun.target.position.set(fx, 0, fz); sun.position.copy(u.sun.value).multiplyScalar(450).add(sun.target.position);
    city.waterMat.normalMap.offset.set(u.t.value * .02, u.t.value * .013);
    if (S.fire && u.t.value > next) { next = u.t.value + .35 + Math.random() * .8; const d = cam.getWorldDirection(new THREE.Vector3()); S.launch(cam.position.x + d.x * 330, cam.position.z + d.z * 330); }
    for (const p of pool) { p.a += dt; p.o.visible = p.a < 4.2; p.m.uniforms.a.value = p.a; if (!p.boom && p.a > 1.3) { p.boom = true; S.onBoom(p.m.uniforms.o.value.distanceTo(cam.position)); } }
  };
  return S;
}
