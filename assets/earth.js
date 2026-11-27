// The glass earth in the right-hand margin.
// It hangs on a thread, travels down the margin as the page scrolls, and
// turns with the scroll: clockwise (seen from above the north pole) when
// scrolling down, counter-clockwise when scrolling up. Only on screens wide
// enough to have a margin to put it in.

const root = document.documentElement;
const wrap = document.querySelector('.globe');
const canvas = wrap && wrap.querySelector('canvas');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const BASE = 84 * Math.PI / 180;   // start with Atlanta's side of the world facing you
const TURN = 0.0032;               // radians per pixel scrolled
const EASE = still ? 1 : 0.075;    // how heavily it follows the scroll
const TILT = -23.4 * Math.PI / 180;

function layout() {
  const frame = document.querySelector('main.frame');
  if (!frame) return null;
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  const right = frame.getBoundingClientRect().right;
  const margin = vw - right;
  const size = Math.round(Math.min(150, margin * 0.55));
  if (size < 88) return null;
  return { size, x: Math.round(right + margin / 2 - size / 2), top: vh * 0.16, bottom: vh - size - vh * 0.12 };
}

function rgb(css) {
  const n = (css || '').match(/[\d.]+/g) || [0, 0, 0];
  return [n[0] / 255, n[1] / 255, n[2] / 255];
}

async function main() {
  if (!wrap || !canvas || !layout()) {
    // narrow screens: try again if the window grows
    addEventListener('resize', function retry() {
      if (layout()) { removeEventListener('resize', retry); main(); }
    });
    return;
  }

  const THREE = await import('three');
  const { LAND } = await import('./earth-land.js');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  } catch (e) { return; } // no WebGL: the page simply has no globe
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
  camera.position.set(0, 0, 4.6);

  const tilt = new THREE.Group();
  tilt.rotation.z = TILT;
  const spin = new THREE.Group();
  tilt.add(spin);
  scene.add(tilt);

  // The land: small discs resting on the glass. Discs on the far side are
  // seen through the glass and fade toward the ground colour, which gives
  // the ball its depth.
  const COUNT = LAND.length / 2;
  const dot = new THREE.CircleGeometry(0.024, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, toneMapped: false }); // far side only
  const land = new THREE.InstancedMesh(dot, dotMat, COUNT);
  const nx = new Float32Array(COUNT), nz = new Float32Array(COUNT);
  const m = new THREE.Object3D();
  for (let i = 0; i < COUNT; i++) {
    const lat = LAND[2 * i] * Math.PI / 180, lon = LAND[2 * i + 1] * Math.PI / 180;
    const p = new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
    nx[i] = p.x; nz[i] = p.z;
    m.position.copy(p).multiplyScalar(1.004);
    m.lookAt(p.multiplyScalar(2));
    m.updateMatrix();
    land.setMatrixAt(i, m.matrix);
    land.setColorAt(i, new THREE.Color(1, 1, 1));
  }
  spin.add(land);
  // The near side, drawn after the glass (renderOrder) with FrontSide culling
  // so only the discs that face the viewer appear.
  const frontMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, side: THREE.FrontSide, toneMapped: false,
    transparent: true,
  });
  const landFront = new THREE.InstancedMesh(dot, frontMat, COUNT);
  landFront.instanceMatrix.copy(land.instanceMatrix);
  landFront.renderOrder = 10;
  spin.add(landFront);

  const inkC = new THREE.Color(), groundC = new THREE.Color(), tmp = new THREE.Color();
  let backK = 0.22;
  function shadeLand(a) {
    const sa = Math.sin(a), ca = Math.cos(a);
    for (let i = 0; i < COUNT; i++) {
      const facing = -nx[i] * sa + nz[i] * ca;          // toward the viewer, after the spin
      const t = Math.min(1, Math.max(0, (facing + 0.2) / 0.4));
      const k = backK + (1 - backK) * t * t * (3 - 2 * t);
      tmp.copy(groundC).lerp(inkC, k);
      land.setColorAt(i, tmp);
      landFront.setColorAt(i, tmp);
    }
    land.instanceColor.needsUpdate = true;
    landFront.instanceColor.needsUpdate = true;
  }

  // The glass: a fresnel rim, two soft highlights and a faint body, drawn
  // between the far side of the world and the near side.
  const glassMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uRim: { value: new THREE.Color(1, 1, 1) },
      uRimStrength: { value: 0.5 },
      uBody: { value: 0.06 },
      uShine: { value: 0.9 },
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uRim; uniform float uRimStrength, uBody, uShine;
      varying vec3 vN; varying vec3 vV;
      float spot(vec3 l, float p) { return pow(max(dot(reflect(-normalize(l), vN), vV), 0.0), p); }
      void main() {
        float ndv = clamp(dot(vN, vV), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 2.4);
        float rimA = uBody + uRimStrength * fres;
        float shine = uShine * (spot(vec3(-0.55, 0.7, 0.6), 90.0) + 0.35 * spot(vec3(0.7, -0.5, 0.5), 30.0));
        vec3 col = mix(uRim, vec3(1.0), clamp(shine, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(rimA + shine, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  });
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), glassMat);
  glass.renderOrder = 5;
  tilt.add(glass);

  // The canvas is painted in the page's own ground colour, so the glass has
  // something real to refract and the square edge of the canvas disappears.
  const ground = new THREE.Color();
  scene.background = ground;

  function recolour(css) {
    const [gr, gg, gb] = rgb(css.ground);
    ground.setRGB(gr, gg, gb, THREE.SRGBColorSpace);
    const dark = (0.2126 * gr + 0.7152 * gg + 0.0722 * gb) < 0.35;
    backK = dark ? 0.12 : 0.15;
    groundC.setRGB(gr, gg, gb, THREE.SRGBColorSpace);
    const [r, g, b] = rgb(css.ink);
    inkC.setRGB(r, g, b, THREE.SRGBColorSpace);
    // on a dark ground the glass catches light; on a light one it is drawn by its edge
    glassMat.uniforms.uRim.value.copy(dark ? new THREE.Color(1, 1, 1) : inkC);
    glassMat.uniforms.uRimStrength.value = dark ? 0.55 : 0.32;
    glassMat.uniforms.uBody.value = dark ? 0.07 : 0.03;
    shaded = null;
    dirty = true;
  }

  let L = layout(), dirty = true, shaded = null;
  function resize() {
    L = layout();
    wrap.classList.toggle('on', !!L);
    if (!L) return;
    wrap.style.width = wrap.style.height = L.size + 'px';
    canvas.style.width = canvas.style.height = L.size + 'px';
    renderer.setSize(L.size, L.size, false);
    dirty = true;
  }
  resize();
  addEventListener('resize', resize);
  if (window.Sky && window.Sky.current) recolour(window.Sky.current.css);
  document.addEventListener('sky', e => recolour(e.detail.css));

  // follow the scroll, heavily
  const progress = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    return max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
  };
  let angle = BASE - scrollY * TURN, y = L ? L.top + (L.bottom - L.top) * progress() : 0;
  const state = window.__earth = { angle, y, target: angle, glass, land, landFront, render: () => { dirty = true; } };

  // The magnet: when the cursor comes near, the globe is drawn toward it on
  // a soft spring, swinging on its thread, and lets go when the cursor leaves.
  const PULL_R = 300, PULL = 0.34, PULL_MAX = 52;
  const thread = wrap.querySelector('.thread');
  let mx = null, my = null, ox = 0, oy = 0, vx = 0, vy = 0;
  if (!still) {
    addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') { mx = e.clientX; my = e.clientY; }
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => { mx = my = null; });
  }

  function frame() {
    requestAnimationFrame(frame);
    if (!L) return;
    const tA = BASE - scrollY * TURN;            // more scroll, further clockwise
    const tY = L.top + (L.bottom - L.top) * progress();
    const dA = tA - angle, dY = tY - y;
    if (Math.abs(dA) > 1e-4 || Math.abs(dY) > 0.05) {
      angle += dA * EASE; y += dY * EASE; dirty = true;
    }

    let tx = 0, ty = 0;
    if (mx !== null) {
      const dx = mx - (L.x + L.size / 2), dy = my - (y + L.size / 2);
      const d = Math.hypot(dx, dy);
      if (d < PULL_R) {
        const k = PULL * Math.pow(1 - d / PULL_R, 0.8);
        tx = dx * k; ty = dy * k;
        const len = Math.hypot(tx, ty);
        if (len > PULL_MAX) { tx *= PULL_MAX / len; ty *= PULL_MAX / len; }
      }
    }
    vx = (vx + (tx - ox) * 0.07) * 0.8;
    vy = (vy + (ty - oy) * 0.07) * 0.8;
    if (Math.abs(vx) + Math.abs(vy) + Math.abs(tx - ox) + Math.abs(ty - oy) > 0.02) {
      ox += vx; oy += vy; dirty = true;
    }

    if (!dirty) return;
    dirty = false;
    spin.rotation.y = angle;
    tilt.rotation.z = TILT - ox * 0.006;          // leans into the pull
    tilt.rotation.x = oy * 0.006;
    if (shaded === null || Math.abs(shaded - angle) > 0.002) { shadeLand(angle); shaded = angle; }
    const gy = y + oy;
    wrap.style.transform = `translate3d(${(L.x + ox).toFixed(2)}px, ${gy.toFixed(2)}px, 0)`;
    // keep the thread tied to the top of the window as the globe swings
    thread.style.height = Math.hypot(gy, ox).toFixed(1) + 'px';
    thread.style.transform = `rotate(${(-Math.atan2(ox, gy) * 180 / Math.PI).toFixed(3)}deg)`;
    renderer.render(scene, camera);
    state.angle = angle; state.y = y; state.target = tA; state.ox = ox; state.oy = oy;
  }
  frame();

  // fade in once the splash has gone
  const reveal = () => {
    if (root.classList.contains('splash')) return setTimeout(reveal, 150);
    wrap.classList.add('shown');
  };
  reveal();
}

main();
