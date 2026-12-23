import * as T from 'three';
import { clamp, type Car } from './model';

// Work from the pristine body on each change, so repainting or retrying
// restores it exactly and the same seam moves together across materials.
export function damagedBody(body: T.Group) {
  const panels = body.children.map((child) => {
    const mesh = child as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
    const geometry = mesh.geometry,
      position = geometry.getAttribute('position') as T.BufferAttribute;
    const original = position.array.slice();
    const normals = geometry.getAttribute('normal') as T.BufferAttribute;
    const pristineNormals = normals.array.slice();
    const wear = new T.BufferAttribute(new Float32Array(position.count), 1);
    geometry.setAttribute('wear', wear);
    // Project scuffs in local coordinates, independent of livery UVs.
    mesh.material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'attribute float wear; varying float vWear; varying vec3 vPanel;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
 #include <begin_vertex>
 vWear=wear;
 vPanel=position;
 `,
        );
      shader.fragmentShader =
        'varying float vWear; varying vec3 vPanel;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
 #include <color_fragment>
 if(vWear>0.01){
 float along=vPanel.x+vPanel.z;
 float line=vPanel.y*123.0+along*6.0+sin(along*15.0)*.35;
 float stripe=fract(sin(floor(line)*71.37)*8542.3);
 float streak=smoothstep(.72,.99,sin(line*6.283)) * stripe;
 float wearPattern=sin(along*8.0+sin(vPanel.y*38.0))*sin(vPanel.y*11.0+along*5.0);
 float scuff=smoothstep(.25,.84,vWear*(.59+.42*wearPattern+streak));
 vec3 steel=mix(vec3(.021,.024,.029),vec3(.53,.5,.46),smoothstep(.45,.88,streak));
 diffuseColor.rgb=mix(diffuseColor.rgb,steel,scuff*.96);
 }
 `,
        );
    };
    return { geometry, position, original, wear, normals, pristineNormals };
  });
  let previous = '0/0/0/0';
  return (d: Car['damage']) => {
    const key = [d.front, d.rear, d.left, d.right].join('/');
    if (key === previous) return;
    previous = key;
    for (const { geometry, position, original, wear, normals, pristineNormals } of panels) {
      for (let i = 0; i < position.count; i++) {
        const x = original[3 * i]!,
          y = original[3 * i + 1]!,
          z = original[3 * i + 2]!;
        const side =
          (x < 0 ? d.left : d.right) * clamp((Math.abs(x) - 0.54) * 3, 0, 1) * clamp((1.32 - y) * 2.5, 0, 1);
        const end = (z < 0 ? d.front : d.rear) * clamp((Math.abs(z) - 1.38) * 1.6, 0, 1);
        const fold = Math.sin(9 * x + 7 * z + 5 * y) * Math.cos(14 * y + 5 * x - z);
        const strength = Math.max(side, end);
        position.setXYZ(
          i,
          x - Math.sign(x) * side * (0.14 + 0.073 * fold),
          y + strength * (0.077 * fold + (y > 1.17 ? -0.16 : 0.035)),
          z - Math.sign(z) * end * (0.32 + 0.12 * fold),
        );
        wear.setX(i, strength * (1.14 + 0.48 * fold));
      }
      position.needsUpdate = wear.needsUpdate = true;
      if (key === '0/0/0/0') {
        normals.copyArray(pristineNormals);
        normals.needsUpdate = true;
      } else geometry.computeVertexNormals();
    }
  };
}
