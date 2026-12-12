// Longitude wraps through the far side. The two lunar-fields textures pack
// NASA SVS CGI Moon Kit (LROC colour and LOLA elevation) into a single lookup.
// R/B encode east/south terrain slopes at 420 steps per unit, G is reflectance.
// https://svs.gsfc.nasa.gov/4720/
const vertex = `#version 300 es
out vec2 p;
uniform float extent;
void main() {
  vec2 xy = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(xy, 0., 1.);
  p = xy * vec2(extent,-extent);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 p;
out vec4 color;
uniform sampler2D fields;
uniform sampler2D turbulence;
uniform vec3 sun;
uniform float longitude;
uniform float intro;

const float PI = 3.14159265;
vec3 shade(vec2 xy) {
  // Analytic ray/sphere hit. Terrain normals are transformed from each
  // longitude's local tangent frame into the camera's coordinate system.
  float z = sqrt(max(.000001,1. - dot(xy, xy)));
  vec3 n = vec3(xy,z);
  float lat = asin(clamp(n.y,-1.,1.));
  float lon = atan(n.x,n.z);
  vec3 data = textureLod(fields, vec2(.536 + (lon-longitude)/(2.*PI),.5 + lat/PI),0.).rgb;
  vec3 east = normalize(vec3(z,0.,-n.x));
  vec3 south = cross(n,east);
  vec2 slope = (data.rb - .502)*.607;
  float groove = -dot(slope,vec2(dot(sun,east),dot(sun,south)));
  float light = dot(n,sun);
  float lit = pow(clamp(light + groove * 1.5, 0., 1.), .65) * smoothstep(-.20,.065,light);
  float albedo = pow(data.g*1.51,1.54);
  float r = 1.-z;
  float rim = r*r*r;
  float reflection = pow(max(0.,dot(xy,vec2(.57,.88))),3.)*(.22+r*r);
  vec3 earth = vec3(.023,.027,.063) + vec3(.042,.053,.116)*(.5+groove*.38+albedo)*(.27+.73*r);
  vec3 direct = vec3(.82,.82,.90)*lit*albedo*(.92 + .36*r);
  vec3 rgb = earth + direct + vec3(.52,.63,.85)*rim*(.49+.62*light) + vec3(.32,.18,.51)*reflection;
  // Soft shoulder preserves detail on the sunlit highlands and the rim.
  vec3 bright = max(rgb-.66,0.);
  return rgb-bright + .36*bright/(.36+bright);
}

mat2 spin(float t) { return mat2(cos(t),sin(t),-sin(t),cos(t)); }
vec2 curl(vec2 q) { return textureLod(turbulence,q/128.,0.).rg - .5; }
float beam(float x) { return exp(-x*x); }

// The gas and the rocky surface occupy the same depth. Differential
// rotation twists the plumes, then contracts their domain to the limb.
vec4 form(vec4 moon, float r) {
  float t = intro;
  float weight = 1.-smoothstep(.18,.98,t);
  vec2 drift = curl(1.6*p-1.2*t)*.39*weight;
  vec2 q = spin(4.9*t - 2.7*r*weight - .49)*(p+drift);
  vec2 wind = vec2(-t*3.4,2.*t);
  vec2 a = curl(q*2.3+wind);
  vec2 b = curl(q*5.5 + 1.1*a - wind);
  vec2 c = curl(q*11.3 + 1.7*b + wind);
  vec2 d = curl(q*23. - 1.6*c - wind);
  vec2 e = curl(q*54. + d*1.27 + wind);
  vec2 f = a+.54*b+.29*c+.13*d+.09*e;
  vec2 warped = q + f*.60;
  float clouds = .52+.48*cos(5.*warped.x-4.*warped.y);
  float band = warped.y + .25*sin(3.2*warped.x-t*4.);
  float filaments = .75*beam((band + d.x*.017)*26.) + .3*beam((band-.075)*42.) + .23*beam((band+.15)*35.);
  float body = beam(band*2.45)+.68*beam((warped.x+warped.y*.73)*3.4);
  float radius = r + .32*f.x * weight;
  float size = mix(.72,1.03,smoothstep(0.,.56,t));
  float shell = beam((radius-size)*mix(3.1,11.,t));
  float core = 1.-smoothstep(.26,size+.22,radius);
  float density = (body*.68 + shell*.72 + core*.44) * (.90+f.y*.83) + filaments*.44;
  vec3 nebula = mix(vec3(.14,.35,1.1),vec3(.91,.31,.83),clouds);
  nebula += vec3(.40,.48,.49)*smoothstep(.68,1.77,density);
  nebula += vec3(1.,.91,.64)*filaments*.63;
  float horizon = 1.-smoothstep(1.22,1.44,r);
  float reveal = t*2.5 - .62 - (radius*.83 + f.y*.64);
  float expose = smoothstep(-.14,.37,reveal);
  float flash = beam((reveal+.015)*9.);
  float opacity = (1.-smoothstep(.66,1.,t))*horizon;
  float gas = clamp(density*opacity,0.,1.);
  vec3 dust = nebula*(.49+.33*density)+flash*vec3(.21,.32,.58);
  dust *= 1.+.15*e.x;
  return mix(vec4(dust,gas),moon,expose);
}

void main() {
  float r = length(p);
  float width = fwidth(r);
  float alpha = 1. - smoothstep(1.-width,1.+width,r);
  vec4 moon = vec4(0.);
  if(alpha>0.) moon = vec4(shade(p),alpha);
  color = intro < 1. ? form(moon,r) : moon;
}`;

export type LunarRenderer = {
  resize: (diameter: number, extent: number) => void;
  draw: (angle: number, light: number[], reveal: number) => void;
  destroy: () => void;
};

export function illuminate(canvas: HTMLCanvasElement, map: HTMLImageElement): LunarRenderer | undefined {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: false,
    depth: false,
  });
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  for (const [shaderType, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(shaderType);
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
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const light = uniform('sun'),
    lon = uniform('longitude'),
    reveal = uniform('intro'),
    extent = uniform('extent');
  const textures = ['fields', 'turbulence'].map((name, i) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (!i) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);
    } else {
      const noise = new Uint8Array(128 * 128 * 2);
      crypto.getRandomValues(noise);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 128, 128, 0, gl.RG, gl.UNSIGNED_BYTE, noise);
    }
    gl.uniform1i(uniform(name), i);
    return texture;
  });

  return {
    resize(diameter, scale) {
      const edge = Math.ceil(diameter * scale);
      if (canvas.width !== edge) canvas.width = canvas.height = edge;
      gl.viewport(0, 0, edge, edge);
      gl.uniform1f(extent, scale);
    },
    draw(angle, sun, progress) {
      gl.uniform1f(lon, angle);
      gl.uniform3fv(light, sun);
      gl.uniform1f(reveal, progress);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      textures.forEach((texture) => gl.deleteTexture(texture));
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
