// Full-bleed, one-shot light field. The coordinates are relative to the actual
// lunar limb, including when the mobile layout moves it above the headline.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 v = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
  uv=vec2(v.x,1.-v.y);
  gl_Position=vec4(v*2.-1.,0.,1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform sampler2D field;
uniform vec2 center;
uniform vec2 scale;
uniform float time;
uniform vec3 pointer;

vec2 noise(vec2 p) {
  vec2 cell=floor(p);
  vec2 f=fract(p);
  return textureLod(field,(cell+f*f*(3.-2.*f)+.5)/256.,0.).rg-.5;
}
float mist(float x){return exp(-x*x);}

void main() {
  float t=time;
  vec2 q=(uv-center)*scale;
  float r=length(q);
  float sweep=smoothstep(.0,.85,t);
  float fold=smoothstep(.18,.68,t);
  // Advection from the lower left and the upper right. The two flows slide
  // past one another along a diagonal before the sunward face comes into view.
  float gather=1.-smoothstep(-.06,.64,t);
  vec2 delta=(uv-pointer.xy)*scale;
  vec2 wake=(delta+vec2(delta.y,-delta.x)*.46)*exp(-dot(delta,delta)*1.6);
  vec2 p=q*vec2(.56,.74)+gather*vec2(.82,-1.06)-wake*(.39*pointer.z*gather);
  vec2 u=p+vec2(-sweep*1.75,sweep*.41);
  vec2 v=p+vec2(sweep*.79,-sweep*.67);
  vec2 a=noise(u*.85+vec2(17.6,31.9));
  vec2 b=noise(v*1.68+vec2(2.1,5.8)+a*.88);
  vec2 c=noise(u*3.6+b*.93+a*1.7);
  vec2 d=noise(v*8.9+a*2.7+c*1.8);
  vec2 e=noise(u*22.3+b*4.5+d*1.53);
  vec2 f=noise(v*54.2+d*4.3+e);
  vec2 plume=a+.45*b+.19*c+.082*d+.032*e+.013*f;
  // Follow the tangent of a rolling sheet. Compress small ripples
  // perpendicular to the flow so the material stretches into filaments.
  vec2 eddy=p-vec2(-1.1+.64*sweep,.21-.41*sweep);
  float bend=exp(-dot(eddy,eddy)*1.1);
  vec2 flow=p+plume*.56+vec2(-eddy.y,eddy.x)*bend*1.58;
  float streak=flow.y+.39*flow.x+.55*sin(flow.x*1.52+2.1*sweep+.56)+.58*sweep-.08;
  float light=clamp(.42-.32*q.x-.48*q.y,0.,1.);
  // The trailing edge only bends towards the illuminated arc. It never
  // forms a rotating ring, even at the end of the reveal.
  float arc=1.-r+(.32*plume.x+.15*plume.y)*(1.-fold);
  float edge=mix(streak,arc*.83,fold*smoothstep(0.,.88,light));
  float back=flow.y+.6*flow.x-.68*sin(flow.x*.93-1.74*sweep+.54)+.46;
  vec2 silk=vec2(flow.x*.74,edge*5.6);
  vec2 g=noise(silk+vec2(-t,1.14));
  vec2 h=noise(2.7*silk+.87*g+vec2(2.*t,0.));
  vec2 j=noise(7.4*silk+h*.85+g*.76);
  vec2 k=noise(19.1*silk+j*.55+h*.6);
  float threads=(.7*g.y+.62*h.y+.44*j.x+.32*k.x);
  float dust=noise(uv*vec2(1080.,700.)).x;
  float ridge=edge+.07*g.x+.034*h.x+.01*j.y;
  float glow=mist(edge*1.71);
  float lit=mist((ridge+.13)*3.5);
  float veil=mist((back+.46*plume.x)*2.55);
  float soft=mist((back-.31)*1.15);
  float lightStrip=mist((ridge-.04)*9.)+mist((ridge+.24)*16.)*.46;
  float fibers=.31+threads*.65+.18*f.x+.35*b.y;
  float foldA=ridge+.37*plume.y+.18*c.x+.043*j.x;
  float foldB=back+.21*plume.x+.19*b.y+.054*d.y;
  float relief=.15*mist(44.*foldA)+.28*mist(13.*(foldA-.06));
  relief+=.21*mist(24.*(foldB+.22))+.38*mist(6.3*foldB);
  float body=glow*(.33+.23*b.x+.26*c.y+.14*d.x)+lit*fibers+lightStrip*(.23+threads*.23);
  float depth=smoothstep(-.4,.42,plume.x+.22*plume.y+.38*g.y);
  vec3 blue=vec3(.26,.45,.64);
  vec3 silver=vec3(.74,.79,.88);
  vec3 amber=vec3(.84,.69,.59);
  vec3 tint=mix(blue,silver,.12+.67*depth);
  tint=mix(tint,amber,.64*smoothstep(-.25,.48,plume.y-.22*flow.x-.12+g.y*.26));
  vec3 rgb=vec3(.018,.024,.058)+soft*vec3(.055,.065,.11);
  rgb+=veil*mix(vec3(.18,.31,.43),vec3(.49,.35,.38),depth)*(.47+.66*plume.x+.38*e.x+.46*threads);
  rgb+=tint*body*(.86+.38*light+.48*fold);
  rgb+=vec3(.92,.90,.85)*lightStrip*.17*light;
  rgb+=mix(vec3(.39,.56,.77),vec3(.98,.88,.74),depth)*relief*(.72+.77*threads+.47*g.x)*(1.-.46*fold);
  rgb*=.87+.17*smoothstep(-.06,.08,foldA)+.15*smoothstep(-.03,.09,foldB);
  // A second broad wash crosses the whole viewport, in a separate flow
  // direction. The overlap picks up pale copper along the folds.
  vec2 drag=uv*vec2(2.2,2.8)-vec2(t*3.,1.);
  vec2 lip=noise(drag*1.41+plume*.47);
  float front=drag.y+(.42*drag.x)+.42*sin(2.63*drag.x+lip.y)+lip.x*.39+plume.x*.2;
  float lamina=noise(vec2(1.42*drag.x,front*8.)+c*.29).y;
  float layers=noise(vec2(4.3*drag.x,front*35.)+h*.44).x;
  float foam=mist((front+.05*lamina)*3.2)*(.61+.35*lamina+.17*layers+.16*plume.y);
  float translucent=mist((front-.13)*1.38);
  vec3 washColor=mix(vec3(.37,.46,.62),vec3(.71,.58,.51),smoothstep(-.39,.4,lip.x+lamina*.21));
  rgb=rgb*(1.-.66*foam*(1.-fold))+washColor*(foam+translucent*.46)*(1.-fold);
  vec3 hdr=max(rgb-.55,0.);
  rgb=rgb-hdr+.45*hdr/(.45+hdr);
  // Keep lettering clear while preserving motion behind it.
  float portrait=1.-smoothstep(.8,1.16,scale.x/scale.y);
  float type=mix((1.-smoothstep(.42,.65,uv.x))*mist((uv.y-.51)*2.64),
                 smoothstep(.27,.53,uv.y),portrait);
  rgb*=1.-.81*type;
  rgb+=vec3(.016,.022,.041)*(1.-smoothstep(0.,.4,light));
  rgb*=.19+.81*smoothstep(.025,.21,uv.y);
  rgb*=1.-.85*smoothstep(.69,.99,uv.y);
  rgb+=dust*.024;
  // Uneven apertures open between the flows. The lit front crosses the
  // terrain from the night side, leaving only a thin, silver crest.
  float wash=.20*smoothstep(.68,3.8,r)+.16*plume.x+.08*c.y;
  float reveal=t+wash-.099*glow-.046*lit-.068*light-.044*threads;
  float alpha=1.-smoothstep(.26,.79,reveal);
  alpha*=1.-smoothstep(.76,1.,t);
  result=vec4(rgb,alpha);
}`;

export function moonrise(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false,
    depth: false,
  });
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  for (const [stage, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(stage);
    if (!shader) {
      gl.deleteProgram(program);
      return;
    }
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const time = gl.getUniformLocation(program, 'time');
  const pointer = gl.getUniformLocation(program, 'pointer');
  const center = gl.getUniformLocation(program, 'center');
  const scale = gl.getUniformLocation(program, 'scale');
  // A fixed field keeps folds in the same place across repeat visits.
  const data = new Uint8Array(256 * 256 * 2);
  let state = 492;
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    data[i] = state >>> 24;
  }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 256, 256, 0, gl.RG, gl.UNSIGNED_BYTE, data);
  return {
    resize(width: number, height: number, radius: number, cx: number, cy: number) {
      const budget = navigator.hardwareConcurrency <= 2 ? 380000 : 1200000;
      const dpr = Math.min(1.6, devicePixelRatio, Math.sqrt(budget / (width * height)));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(center, cx / width, cy / height);
      gl.uniform2f(scale, width / radius, height / radius);
    },
    draw(progress: number, x: number, y: number, energy: number) {
      gl.uniform3f(pointer, x, y, energy);
      gl.uniform1f(time, progress);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
