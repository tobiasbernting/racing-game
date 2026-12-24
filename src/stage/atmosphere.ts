import * as T from 'three';
import { random } from './model';

// A common gust field drives vegetation, suspended particles and wheel spray.
export function atmosphere(scene: T.Scene, sun: T.DirectionalLight, fill: T.HemisphereLight) {
  const clock = { value: 0 },
    gust = { value: 0 },
    kind = { value: 0 },
    phase = { value: 0 };
  const direction = new T.Vector3();
  const rng = random('wind');
  const grains = new Float32Array(2100 * 3);
  for (let i = 0; i < grains.length; i++) grains[i] = rng();
  const field = new T.BufferGeometry();
  field.setAttribute('position', new T.BufferAttribute(grains, 3));
  const airborne = new T.Points(
    field,
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: { clock, gust, kind, phase },
      vertexShader: `
    uniform float clock,gust,kind,phase;
    varying float alpha;
    void main(){
      bool snow=kind==1.;
      bool sand=kind==2.;
      vec3 size=vec3(48.,snow?26.:10.,60.);
      vec3 p=position*size;
      p.x+=clock*(sand?6.:1.8)+sin(clock*1.6+p.z)*.62+phase;
      p.z+=clock*.85;
      p.y-=clock*(snow?2.45:.38);
      p.y+=sin(clock*1.3+position.x*37.)*.3;
      vec3 local=mod(p-cameraPosition,size)-size*.5;
      vec4 view=viewMatrix*vec4(cameraPosition+local,1.);
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp((snow?52.:23.)*(.46+position.z)/max(1.,-view.z),1.,7.);
      alpha=(1.-smoothstep(12.,24.,length(local)))*smoothstep(.7,3.,-view.z)*(snow?.94:sand?.64:.52);
    }`,
      fragmentShader: `
    uniform float kind;
    varying float alpha;
    void main(){
      vec2 uv=gl_PointCoord-vec2(.5);
      float strength=1.-smoothstep(.08,.5,length(uv));
      gl_FragColor=vec4(kind==1.?vec3(.95,.98,1.):vec3(1.,.79,.49),strength*alpha);
    }`,
    }),
  );
  airborne.frustumCulled = false;
  scene.add(airborne);
  // A depth-tested solar disc with two scattering lobes. Trees and the
  // ridgeline cut through the halo as the road turns toward the light.
  const halo = new T.Mesh(
    new T.PlaneGeometry(340, 340),
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { kind },
      vertexShader: `varying vec2 at;
     void main(){at=uv-vec2(.5);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 at; uniform float kind;
    void main(){
      float r=length(at);
      float disc=1.-smoothstep(.010,.012,r);
      float haze=.60*exp(-r*22.)+.31*exp(-r*6.);
      float rays=sin(atan(at.y,at.x)*12.)*.038*exp(-r*17.);
      vec3 tint=kind==1.?vec3(.85,.92,1.):vec3(1.,.66,.32);
      gl_FragColor=vec4(tint*(haze+rays)+vec3(disc),1.-smoothstep(.34,.5,r));
    }`,
    }),
  );
  halo.renderOrder = 1;
  halo.frustumCulled = false;
  scene.add(halo);
  // Translate the light with each camera, including the rear view.
  halo.onBeforeRender = (_r, _s, camera) => {
    halo.position.copy(camera.position).addScaledVector(direction, 229);
    halo.quaternion.copy(camera.quaternion);
    halo.updateMatrixWorld();
  };
  function setup(seed: string, id: number) {
    const rnd = random('sky' + seed);
    kind.value = id;
    phase.value = rnd() * 30;
    const x = (rnd() < 0.5 ? -1 : 1) * (0.36 + rnd() * 0.16);
    direction.set(x, id === 1 ? 0.33 : id === 2 ? 0.235 : 0.215 + rnd() * 0.07, -1).normalize();
    sun.color.set(id === 1 ? 0xfff1de : id === 2 ? 0xffddaa : 0xffd49c);
    sun.intensity = id === 1 ? 1.87 : 3.25;
    fill.color.set(id === 1 ? 0xc0dafa : 0xc2d6f5);
    fill.groundColor.set(id === 2 ? 0xe2af80 : id === 1 ? 0x9caebf : 0x81796a);
    fill.intensity = id === 1 ? 1.72 : 1.55;
    scene.fog = new T.FogExp2(
      id === 1 ? 0xd4e1ef : id === 2 ? 0xf6ce9a : 0xe6d6c3,
      id === 1 ? 0.009 : id === 2 ? 0.007 : 0.0057,
    );
    field.setDrawRange(0, [620, 2100, 1550, 400][id]!);
  }
  function update(time: number, origin: T.Vector3) {
    clock.value = time;
    gust.value = Math.sin(time * 1.68 + phase.value) * 0.37 + Math.sin(time * 0.67) * 0.51 + 0.91;
    sun.position.copy(origin).addScaledVector(direction, 65);
    sun.target.position.copy(origin);
  }
  function foliage(material: T.Material, grass = false) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { clock, gust, phase });
      shader.vertexShader =
        'uniform float clock,gust,phase;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       vec3 root=instanceMatrix[3].xyz;
       float wind=sin(root.z*.22+root.x*.2+clock*2.7+phase)*.5+gust;
       transformed.x+=pow(max(0.,position.y+.5),2.)*wind*${grass ? '.21' : '.034'};
     `,
        );
    };
    material.customProgramCacheKey = () => (grass ? 'wind-grass' : 'wind-fir');
    return material;
  }
  // Broad moving shadows break up tiled road and hillside materials.
  function terrain(material: T.MeshStandardMaterial) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { clock, phase });
      shader.vertexShader =
        'varying vec3 landscape;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n landscape=position;');
      shader.fragmentShader =
        'varying vec3 landscape; uniform float clock,phase;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
       #include <color_fragment>
       vec2 p=landscape.xz+vec2(clock*.85,phase);
       float clouds=sin(p.x*.22+p.y*.115+sin(p.y*.35))+sin(p.y*.25+p.x*.18);
       diffuseColor.rgb*=mix(vec3(.54,.65,.81),vec3(1.09,1.055,.99),smoothstep(-1.5,.4,clouds));
     `,
        );
    };
    return material;
  }
  function flag() {
    const material = new T.MeshBasicMaterial({ side: T.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { clock, gust });
      shader.vertexShader =
        'uniform float clock,gust; varying vec2 cloth;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       cloth=uv;
       transformed.z+=uv.x*(.085+.12*gust)*sin(uv.x*9.-clock*7.+instanceMatrix[3].z);
       transformed.y-=uv.x*uv.x*.18/(.6+gust);
     `,
        );
      shader.fragmentShader =
        'varying vec2 cloth;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
       #include <color_fragment>
       float stripe=cloth.x+cloth.y*.21;
       diffuseColor.rgb=mix(vec3(.95,.084,.013),vec3(.99,.88,.69),step(.75,stripe)*step(stripe,.85));
       diffuseColor.rgb*=.72+.28*cos(cloth.x*8.);
     `,
        );
    };
    return material;
  }
  return { setup, update, foliage, terrain, gust, flag };
}

export function vergeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!,
    rng = random('meadow');
  for (let i = 0; i < 150; i++) {
    const x = rng() * 210 + 23,
      y = (28 + rng() * 95) * (1 - 0.78 * Math.abs((x - 128) / 112));
    const bend = (x - 128) * 0.32 + (rng() - 0.5) * 44;
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.quadraticCurveTo(x + bend * 0.23, 128 - y * 0.64, x + bend, 128 - y);
    ctx.quadraticCurveTo(x + bend * 0.27 + 3, 128 - y * 0.68, x + 4, 128);
    ctx.fillStyle = 'hsl(' + (48 + rng() * 31) + ' 35% ' + (20 + rng() * 46) + '%)';
    ctx.fill();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
