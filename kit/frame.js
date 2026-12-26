// The animated border round the stream. Each design hands over its own drawing:  vec4 edge(vec2 p, vec2 b, float d, float s, float L)
//   p = pixels from the middle, b = half the window, d = distance outside its edge, s = how far round the edge (0..L)
import { Stage } from './stage.js'; import { mix } from './core.js';
export function frame(el, glsl, { pad = 80, max = 1.25, radius = 0, low = 0, u = null, tex = {} } = {}) {
  const cv = document.createElement('canvas'); cv.className = 'edge'; cv.setAttribute('aria-hidden', 'true'); const P = typeof pad === 'function' ? pad : () => pad; const fit = () => { const q = P(); cv.style.cssText = `position:absolute;left:${-q}px;top:${-q}px;width:calc(100% + ${2 * q}px);height:calc(100% + ${2 * q}px);pointer-events:none;z-index:-1;max-width:none`; }; fit(); addEventListener('resize', fit); el.prepend(cv);
  let hot = 0, want = 0; el.addEventListener('pointerenter', () => { want = 1; }); el.addEventListener('pointerleave', () => { want = 0; }); const st = new Stage(cv, { max, low, el }), T = {}; for (const k in tex) T[k] = st.tex(...[].concat(tex[k])); const S = { hot: 0, heat: 1 };
  st.pass(`uniform vec2 uHalf; uniform float uRad,uHot,uHeat,uPad,uPx; ${Object.keys(T).map((k) => `uniform sampler2D ${k};`).join('')}
    float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
    float around(vec2 p,vec2 b){ vec2 q=clamp(p,-b,b); vec2 e=b-abs(q); if(e.y<e.x) return q.y<0.?q.x+b.x:2.*b.x+2.*b.y+b.x-q.x; return q.x>0.?2.*b.x+q.y+b.y:4.*b.x+2.*b.y+b.y-q.y; }
    vec2 ring(float s,vec2 b){ float L=4.*(b.x+b.y); s=mod(s,L); if(s<2.*b.x) return vec2(s-b.x,-b.y); s-=2.*b.x; if(s<2.*b.y) return vec2(b.x,s-b.y); s-=2.*b.y; if(s<2.*b.x) return vec2(b.x-s,b.y); s-=2.*b.x; return vec2(-b.x,b.y-s); }
    ${glsl}
    vec4 paint(vec2 p,vec2 uv){ vec2 c=p-uR*.5; float d=box(c,uHalf,uRad); if(d<-3.) return vec4(0); return edge(c,uHalf,d,around(c,uHalf),4.*(uHalf.x+uHalf.y))*smoothstep(uPad*.99,uPad*.72,d); }`, { tex: T, u: (t) => { S.hot = hot = mix(hot, want, .08); const q = st.low ? 1 / st.px : 1, g = P() * q; return { uHalf: [st.w / 2 - g, st.h / 2 - g], uRad: radius * q, uHot: hot, uHeat: S.heat, uPad: g, uPx: q, ...(u ? u(t, S) : {}) }; } });
  S.stage = st; return S;
}
export const FLAMES = `
  // real flame behaviour: it hugs the sides, climbs, and stands tall along the top, in separate tongues
  vec4 flames(vec2 p,vec2 b,float tall,float side,float heat){ float up=max(-b.y-p.y,0.),dn=max(p.y-b.y,0.),ou=max(abs(p.x)-b.x,0.); float climb=sat((b.y-p.y)/(2.*b.y));
    vec2 q=vec2(p.x*.0105,p.y*.0052+uT*.95); float w=fbm3(q*vec2(1.1,1.6)+vec2(4.,uT*.3)); q.x+=(w-.45)*1.5; float n=fbm(q*vec2(2.1,1.35)),m=n2(vec2(p.x*.045+w*3.6,p.y*.021+uT*2.9)); float tongue=n2(vec2(p.x*.017+(w-.5)*1.2,uT*.62+7.)),lick=n2(vec2(uT*.7+3.,p.y*.014+uT*1.3));
    float H=tall*(.22+1.25*tongue*tongue+.35*w)*heat,W=side*(.2+.75*climb*lick+.5*lick*lick)*heat; float e=length(vec2(ou/W,up/H)); e=max(e,dn/(side*.3)); float f=(1.-e)*1.02+(n-.47)*1.75+(m-.5)*.36; f=sat(f)*smoothstep(1.9,.7,e); float body=smoothstep(.02,.62,f); float hot=pow(f,1.5)*.8*mix(1.,.62,sat(e)); vec3 c=mix(vec3(.62,.045,.018),vec3(1.,.33,.05),smoothstep(.05,.5,hot)); c=mix(c,vec3(1.,.78,.3),smoothstep(.42,.86,hot)); return vec4(c*body,body*.86); }`;
