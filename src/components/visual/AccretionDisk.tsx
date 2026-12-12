'use client';

import { useEffect, useRef } from 'react';

const spectrum = {
  // Outer dust, hot gas, camera angle
  domain: [0.27, 0.39, 1, 1, 0.58, 0.28, 0.34],
  ecology: [0.1, 0.76, 0.95, 0.64, 1, 0.72, 0.14],
  cognition: [0.76, 0.21, 0.5, 1, 0.61, 0.23, 0.49],
};
type Props = { paused: boolean; lens: keyof typeof spectrum };
type View = { time: number; progress: number; x: number; y: number; palette: number[] };

const vertex = `#version 300 es
out vec2 screen;
void main() {
  screen = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(screen,0.,1.);
}`;

// A thin lens approximation. The back of the disc bends into a second image
// over the shadow. The nearer stream travels in front of both images.
const fragment = `#version 300 es
precision highp float;
in vec2 screen;
uniform sampler2D field;
uniform vec3 cold, hot;
uniform vec2 eye;
uniform float time, progress, roll;
out vec4 color;

mat2 turn(float a) {
  float s=sin(a), c=cos(a);
  return mat2(c,s,-s,c);
}
float noise(vec2 p) {
  return texture(field, (p + 0.5) / 256.).r;
}
float smoke(vec2 p) {
  mat2 m=mat2(1.6,1.25,-1.25,1.6);
  return 0.48*noise(p)+0.27*noise(m*p)+0.16*noise(m*m*p)+0.09*noise(m*m*m*p);
}
float line(float d, float w) {
  return w*w/(w*w+d*d);
}
float specks(vec2 p,float scale) {
  vec2 cell=floor(p*scale);
  vec3 seed=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
  seed+=dot(seed,seed.yzx+33.33);
  vec3 rnd=fract((seed.xxy+seed.yzz)*seed.zyx);
  vec2 d=fract(p*scale)-.16-rnd.xy*.68;
  float k=dot(d,d);
  return smoothstep(.70,1.,rnd.z)*(.001/(.001+k)+.66*exp(-k*160.));
}
vec3 plasma(vec2 plane) {
  float r=max(.001,length(plane));
  vec2 dir=plane/r;
  vec2 spiral=turn(4.*r+.24*time/(.42+r))*dir;
  float bend=smoke(spiral*2.+r*4.);
  float lane=r+.038*(bend-.5);
  float cloud=smoke(spiral*5.+lane*31.);
  float threads=noise(vec2(lane*183.,4.+spiral.x*2.));
  float dust=noise(spiral*28.+lane*91.);
  float froth=max(.02,.55+1.32*(cloud-.5)+.82*(threads-.5)+.63*(dust-.5));
  float major=line(lane-.355,.045)+.16*line(lane-.46,.10);
  float waves=.86*line(lane-.302,.006)+.36*line(lane-.49,.01)+.24*line(lane-.68,.006);
  float light=(.21+1.4*major+waves)*froth*froth;
  light*=smoothstep(.28,.32,lane)*(1.-smoothstep(.43,1.11,lane-.32*(bend-.5)));
  light*=1.47-.84*dir.x;
  vec3 gas=mix(hot, cold,smoothstep(.31,.75,lane+.085*dir.x+.29*(cloud-.5)-.075*eye.x));
  return gas*light+vec3(.85,.87,1.)*light*light*.29;
}
void main() {
  float fade=1.-smoothstep(.79,1.,length(screen));
  if (fade<.001) { color=vec4(0.); return; }
  float born=smoothstep(.04,.89,progress);
  float spark=smoothstep(0.,.16,progress)*exp(-pow(abs(progress-.26)*7.,2.));
  float zoom=.15+.85*born;
  vec2 p=turn(-roll-.21*eye.x-.9*(1.-born))*(screen-eye*.045)/zoom;
  float r=max(.0001,length(p));
  float radius=.243;
  float warp=1.-radius*radius/(r*r);
  float tilt=.177+.086*eye.y+.035*sin(.22*time);
  vec2 bent=p*warp;
  float space=smoothstep(radius-.003,radius+.004,r);
  float arc=abs(p.y)/r;
  vec3 glow=mix(hot,cold,smoothstep(-.22,.62,p.x));
  // Differential rotation shears the outer gas into dust lanes.
  vec2 clouds=turn(.23*time/(1.+r)+2.1*r)*vec2(bent.x,bent.y*1.45);
  float nebula=smoke(clouds*4.+11.);
  float scatter=smoke(clouds*17.+2.1*nebula);
  float density=pow((.64*nebula+.36*scatter)*1.88,3.);
  vec3 hue=mix(cold,vec3(.86,.38,.95),smoothstep(.33,.83,nebula+.25*eye.y));
  vec3 scene=hue*.14*density*line(r-radius,.27);
  vec2 rear=vec2(bent.x,bent.y/(p.y>0. ? tilt+.105 : tilt*.48));
  vec3 back=plasma(rear);
  scene+=back*(p.y>0. ? 1. : .46)*(.39+.61*arc);
  float ring=abs(r-radius);
  scene+=glow*(1.-.62*p.x/r)*(.25*line(ring,.05)+.50*line(ring,.012)+2.6*line(ring,.0024));
  scene*=space;
  scene+=glow*.25*line(ring,.014);
  // Unlensed foreground crosses the shadow and hides the receding half.
  vec2 front=vec2(p.x,(p.y+.005)/tilt);
  vec3 gas=plasma(front)*(1.-smoothstep(-.04,.063,front.y));
  scene+=gas;
  scene+=mix(cold,hot,.38)*.085*line(p.y+.085,.11)*line(p.x-.265,.21);
  scene+=glow*.16*line(p.y+.067,.074)*line(p.x+.25,.31);
  scene+=vec3(1.,.85,.64)*line(p.y+.058,.0024)*line(p.x+.29,.14)*.68;
  float ignited=smoothstep(.16,.46,progress);
  scene*=ignited;
  // Two depths of travelling dust, drawn in lens space.
  float fall=1.8*(1.-born);
  vec2 farDust=turn(.03*time+fall)*bent*zoom;
  vec2 nearDust=turn(.07*time+fall*(.3+r*zoom))*p*zoom/(1.+.8*fall);
  float points=specks(farDust,36.)*space+specks(nearDust,15.)*.62*space;
  scene+=mix(cold,vec3(1.),.6)*points*(.45+density*.46)*smoothstep(.025,.38,progress);
  vec2 source=screen-eye*.045;
  scene+=spark*hot*(line(length(source),.07)*3.+line(source.y,.003)*line(source.x,.24)*2.);
  vec2 core=p-vec2(-sqrt(radius*radius-pow(.35*tilt,2.)),-.35*tilt);
  float pulse=.7+.3*sin(time*1.2);
  scene+=ignited*hot*pulse*(line(length(core),.039)+line(core.y,.002)*line(core.x,.105));
  vec3 rgb=1.-exp(-scene*1.36);
  float alpha=max(max(rgb.r,rgb.g),max(rgb.b,ignited*(1.-smoothstep(.21,.46,r))));
  color=vec4(rgb,alpha)*fade;
}`;

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  if (!program) return;
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) {
      gl.deleteProgram(program);
      return;
    }
    gl.shaderSource(shader, source);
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
  const location = (key: string) => gl.getUniformLocation(program, key);
  const cold = location('cold'),
    hot = location('hot'),
    eye = location('eye'),
    time = location('time'),
    progress = location('progress'),
    roll = location('roll');
  const texture = gl.createTexture();
  if (!texture) {
    gl.deleteProgram(program);
    return;
  }
  const field = new Uint8Array(256 * 256);
  let seed = 65;
  for (let i = 0; i < field.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    field[i] = seed >>> 24;
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, field);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return {
    draw(v: View) {
      const [r, g, b, h, j, k, angle] = v.palette;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform3f(cold, r, g, b);
      gl.uniform3f(hot, h, j, k);
      gl.uniform2f(eye, v.x, v.y);
      gl.uniform1f(time, v.time);
      gl.uniform1f(progress, v.progress);
      gl.uniform1f(roll, angle);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
}

// Retain the silhouette, camera controls and light-up sequence on machines
// that disable GPU acceleration. The inner stream bends over the shadow.
function drawFallback(ctx: CanvasRenderingContext2D, view: View) {
  const { x, y, time, progress, palette } = view;
  const rgb = (start: number) =>
    `rgb(${palette
      .slice(start, start + 3)
      .map((n) => n * 255)
      .join(',')})`;
  const cold = rgb(0),
    hot = rgb(3);
  const half = ctx.canvas.width / 2;
  const scale = half * (0.12 + 0.88 * progress);
  const tilt = 0.18 + 0.08 * y + 0.03 * Math.sin(time * 0.22);
  ctx.clearRect(0, 0, 2 * half, 2 * half);
  ctx.save();
  ctx.translate(half * (1 + x * 0.045), half * (1 - y * 0.045));
  ctx.rotate(-palette[6] - 0.21 * x - 0.9 * (1 - progress));
  ctx.scale(scale, scale);
  ctx.globalAlpha = progress;
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.8);
  halo.addColorStop(0, '#02020a');
  halo.addColorStop(0.28, '#070512');
  halo.addColorStop(0.3, hot);
  halo.addColorStop(0.32, '#332952');
  halo.addColorStop(1, 'transparent');
  ctx.fillStyle = halo;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 170; i++) {
    const f = (i / 170) ** 1.56;
    const r = 0.33 + 0.61 * f;
    const phase = i * 2.4 + (time * 0.28) / r;
    const rise = (0.245 - tilt * 0.1) * Math.exp(-f * 1.9);
    ctx.strokeStyle = f < 0.22 ? hot : cold;
    ctx.globalAlpha = progress * (1 - f) * (0.155 + 0.119 * Math.sin(phase));
    ctx.lineWidth = 0.0018 + 0.006 * Math.sin(phase * 0.7) ** 2;
    ctx.beginPath();
    for (let j = 0; j <= 72; j++) {
      const angle = (j * Math.PI) / 36;
      const u = Math.cos(angle),
        v = Math.sin(angle);
      const orbit = r + 0.018 * Math.sin(phase + angle * 3);
      const height = orbit * tilt + (v < 0 ? rise * Math.exp(-u * u * (0.52 + 1.85 * f)) : 0);
      ctx.lineTo(orbit * u, v * height);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#cbd3ff';
  for (let i = 0; i < 480; i++) {
    const r = 0.3 + 0.63 * ((i * 0.75487766) % 1);
    const a = i * 2.4 + (time * 0.044) / r + progress;
    ctx.globalAlpha = progress * (0.4 + 0.3 * Math.sin(i * 57)) * (1 - r * r);
    ctx.fillRect(r * Math.cos(a), r * Math.sin(a), 0.005, 0.005);
  }
  ctx.restore();
}

function buildRenderer(host: HTMLDivElement) {
  const surface = document.createElement('canvas');
  const gl = surface.getContext('webgl2', { antialias: false, depth: false, alpha: true });
  const program = gl && createProgram(gl);
  const canvas = program ? surface : document.createElement('canvas');
  const ctx = program ? undefined : canvas.getContext('2d');
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  host.replaceChildren(canvas);
  return {
    canvas,
    draw(view: View) {
      if (program) program.draw(view);
      else if (ctx) drawFallback(ctx, view);
    },
    dispose() {
      program?.dispose();
      canvas.remove();
    },
  };
}

export default function AccretionDisk({ paused, lens }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const controls = useRef<{ paused: boolean; lens: Props['lens']; update?: () => void }>({ paused, lens });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const state = controls.current;
    const quiet = matchMedia('(prefers-reduced-motion: reduce)');
    const view: View = { x: 0, y: 0, time: 0, progress: 0, palette: [...spectrum[state.lens]] };
    let renderer: ReturnType<typeof buildRenderer> | undefined;
    let width = Math.round(el.getBoundingClientRect().width);
    let contextLost = false;
    let inView = false,
      frame = 0,
      last = 0,
      targetX = 0,
      targetY = 0,
      target = 0;
    const position = () => {
      const rect = el.getBoundingClientRect();
      if (!rect.height) return;
      target = Math.max(
        0,
        Math.min(1, (innerHeight - rect.top) / (Math.min(innerHeight, rect.height) * 0.82)),
      );
    };
    const render = (now: number) => {
      frame = 0;
      if (!renderer) {
        renderer = buildRenderer(el);
      }
      const still = quiet.matches || state.paused;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const blend = still ? 1 : 1 - Math.exp(-dt * 6);
      if (!still) view.time += dt;
      view.x += ((still ? 0 : targetX) - view.x) * blend;
      view.y += ((still ? 0 : targetY) - view.y) * blend;
      const colors = spectrum[state.lens];
      for (let i = 0; i < colors.length; i++) view.palette[i] += (colors[i] - view.palette[i]) * blend;
      view.progress = still
        ? 1
        : view.progress + Math.max(-dt * 2.3, Math.min(dt * 0.87, target - view.progress));
      const { canvas } = renderer;
      if (canvas.width !== width || canvas.height !== width) canvas.width = canvas.height = width;
      renderer.draw(view);
      if (!still) frame = requestAnimationFrame(render);
    };
    function update() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (inView && !document.hidden && !contextLost) frame = requestAnimationFrame(render);
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) {
        position();
        window.addEventListener('scroll', position, { passive: true, capture: true });
      } else {
        window.removeEventListener('scroll', position, true);
        if (entry.boundingClientRect.top > 0) view.progress = 0;
      }
      update();
    });
    const size = new ResizeObserver(([entry]) => {
      width = Math.min(960, Math.round(entry.contentRect.width * devicePixelRatio));
      position();
      update();
    });
    const point = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      targetX = Math.max(-1, Math.min(1, (2 * (e.clientX - r.left)) / r.width - 1));
      targetY = Math.max(-1, Math.min(1, 1 - (2 * (e.clientY - r.top)) / r.height));
    };
    function reset() {
      targetX = targetY = 0;
    }
    function restore() {
      contextLost = false;
      // The browser already released all objects from the lost context.
      renderer = undefined;
      update();
    }
    const lost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      cancelAnimationFrame(frame);
    };
    state.update = update;
    observer.observe(el);
    size.observe(el);
    el.addEventListener('pointermove', point);
    el.addEventListener('pointerleave', reset);
    el.addEventListener('webglcontextlost', lost, true);
    el.addEventListener('webglcontextrestored', restore, true);
    quiet.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      state.update = undefined;
      observer.disconnect();
      size.disconnect();
      renderer?.dispose();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', position, true);
      el.removeEventListener('pointermove', point);
      el.removeEventListener('pointerleave', reset);
      el.removeEventListener('webglcontextlost', lost, true);
      el.removeEventListener('webglcontextrestored', restore, true);
      quiet.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  useEffect(() => {
    Object.assign(controls.current, { paused, lens });
    controls.current.update?.();
  }, [paused, lens]);

  return <div ref={host} aria-hidden="true" style={{ display: 'block', width: '100%', aspectRatio: 1 }} />;
}
