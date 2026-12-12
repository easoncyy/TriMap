// The poster and the live field share one texture, so loading, pausing and
// context loss never hide the artwork or move any of the page content.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
  uv = vec2(p.x, 1.-p.y);
  gl_Position = vec4(p*2.-1.,0.,1.);
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D sky;
uniform sampler2D grain;
uniform vec3 trail[10];
uniform vec2 viewport;
uniform float time;
in vec2 uv;
out vec4 color;

vec2 noise(vec2 p) {
  return texture(grain, p / 128.).rg - .5;
}
void main() {
  vec2 aspect = vec2(viewport.x / viewport.y, 1.);
  vec2 p = uv * aspect;
  float t = time*.13;
  vec2 a = noise(p*2.9 + vec2(t, -t*.38));
  vec2 b = noise(p*7. + a*.8 - vec2(t*.94,t));
  vec2 c = noise(p*16. + 2.2*b + vec2(-t*.78,t*.7));
  vec2 drift = a + .48*b + .22*c;
  vec2 wake = vec2(0.);
  float light = 0.;
  // A fading, velocity-spaced chain follows the pointer through the gas.
  for (int i=0; i<10; ++i) {
    vec2 delta = (uv - trail[i].xy) * aspect + drift*.056;
    float d = dot(delta,delta);
    float w = trail[i].z * exp(-d*54.);
    wake += (delta + vec2(-delta.y,delta.x)*.47)*w;
    light += w * (.38 + exp(-d*290.));
  }
  vec2 scene = uv + (drift*.021 + vec2(.013*sin(t*.87+p.y*4.), .016*cos(p.x*3.1-t)) - wake*.22) / aspect;
  vec2 edge = smoothstep(vec2(0.), vec2(.035), min(uv, 1.-uv));
  vec3 base = texture(sky,mix(uv,scene,edge)).rgb;
  vec3 vapour = texture(sky,vec2(.63,.67) + drift*.21 + (p - trail[2].xy*aspect)*.81).rgb;
  vec3 glint = vec3(.22,.37,.73) + vapour*vec3(1.,.76,.9);
  base += glint * light * (.135 + .21*max(0.,drift.y+.3));
  color = vec4(base, 1.);
}`;

export function lightField(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) return;
  const gpu = gl;
  const program = gpu.createProgram();
  if (!program) return;
  const compile = (type: number, code: string) => {
    const shader = gpu.createShader(type);
    if (!shader) return;
    gpu.shaderSource(shader, code);
    gpu.compileShader(shader);
    gpu.attachShader(program, shader);
    gpu.deleteShader(shader);
  };
  compile(gpu.VERTEX_SHADER, vertex);
  compile(gpu.FRAGMENT_SHADER, fragment);
  gpu.linkProgram(program);
  if (!gpu.getProgramParameter(program, gpu.LINK_STATUS)) {
    gpu.deleteProgram(program);
    return;
  }
  gpu.useProgram(program);
  const uniform = (name: string) => gpu.getUniformLocation(program, name);
  const noise = new Uint8Array(128 * 128 * 2);
  crypto.getRandomValues(noise);
  const textures = ['sky', 'grain'].map((name, index) => {
    const texture = gpu.createTexture();
    gpu.activeTexture(gpu.TEXTURE0 + index);
    gpu.bindTexture(gpu.TEXTURE_2D, texture);
    gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_MIN_FILTER, gpu.LINEAR);
    gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_MAG_FILTER, gpu.LINEAR);
    const wrap = index ? gpu.REPEAT : gpu.CLAMP_TO_EDGE;
    gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_WRAP_S, wrap);
    gpu.texParameteri(gpu.TEXTURE_2D, gpu.TEXTURE_WRAP_T, wrap);
    if (index) {
      gpu.texImage2D(gpu.TEXTURE_2D, 0, gpu.RG8, 128, 128, 0, gpu.RG, gpu.UNSIGNED_BYTE, noise);
    } else {
      gpu.texImage2D(gpu.TEXTURE_2D, 0, gpu.RGBA, gpu.RGBA, gpu.UNSIGNED_BYTE, image);
    }
    gpu.uniform1i(uniform(name), index);
    return texture;
  });
  const clock = uniform('time'),
    tail = uniform('trail[0]'),
    view = uniform('viewport');
  return {
    resize(width: number, height: number) {
      const resolution = Math.min(
        devicePixelRatio,
        Math.sqrt((width < 700 ? 750000 : 1650000) / (width * height)),
      );
      canvas.width = Math.round(width * resolution);
      canvas.height = Math.round(height * resolution);
      gpu.viewport(0, 0, canvas.width, canvas.height);
      gpu.uniform2f(view, width, height);
    },
    draw(time: number, trail: Float32Array) {
      gpu.uniform1f(clock, time);
      gpu.uniform3fv(tail, trail);
      gpu.drawArrays(gpu.TRIANGLES, 0, 3);
    },
    destroy() {
      textures.forEach((texture) => gpu.deleteTexture(texture));
      gpu.deleteProgram(program);
    },
  };
}
