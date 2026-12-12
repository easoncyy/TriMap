// Longitude wraps through the far side. The two lunar-fields textures pack
// NASA SVS CGI Moon Kit (LROC colour and LOLA elevation) into a single lookup.
// R/B encode east/south terrain slopes at 420 steps per unit, G is reflectance.
// https://svs.gsfc.nasa.gov/4720/
const vertex = `#version 300 es
out vec2 p;
void main() {
  vec2 xy = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(xy, 0., 1.);
  p = xy * vec2(1.,-1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 p;
out vec4 color;
uniform sampler2D fields;
uniform vec3 sun;
uniform float longitude;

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
  vec3 direct = vec3(.71,.73,.78)*lit*albedo*(.92 + .36*r);
  vec3 rgb = earth + direct + vec3(.52,.63,.85)*rim*(.49+.62*light) + vec3(.21,.21,.32)*reflection;
  // Soft shoulder preserves detail on the sunlit highlands and the rim.
  vec3 bright = max(rgb-.66,0.);
  return rgb-bright + .36*bright/(.36+bright);
}

void main() {
  float r = length(p);
  float width = fwidth(r);
  float alpha = 1. - smoothstep(1.-width,1.+width,r);
  vec4 moon = vec4(0.);
  if(alpha>0.) moon = vec4(shade(p),alpha);
  color = moon;
}`;

export type LunarRenderer = {
  resize: (diameter: number) => void;
  draw: (angle: number, light: number[]) => void;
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
    lon = uniform('longitude');
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);

  return {
    resize(diameter) {
      const edge = Math.ceil(diameter);
      if (canvas.width !== edge) canvas.width = canvas.height = edge;
      gl.viewport(0, 0, edge, edge);
    },
    draw(angle, sun) {
      gl.uniform1f(lon, angle);
      gl.uniform3fv(light, sun);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
