/* Gambiarra Racing - corrida desenhada em 3D (Three.js r128). A física continua 2D (planck.js):
   este arquivo só lê a posição dos corpos e monta a cena 2.5D vista de lado. */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});
  const THREE = G.THREE;
  if (!THREE || !GR.R3D) return;
  const R3 = GR.R3D;
  const { clamp, lerp, smooth, hash1, noise1, noise2, fbm2, rng, srgb, parseCol, xf, roundBox, mergeGeos, getT, mat, std } = R3;
  const M = R3.M;
  const CELL = GR.CELL, DEPTH = R3.DEPTH;

  // ======================= PARÂMETROS VISUAIS (ajuste aqui) =======================
  const VIS = {
    fov: 30,              // abertura vertical da câmera (graus)
    camDist: 19.5,        // distância da câmera até a pista (m)
    camDistSpeed: 0.06,   // afasta um pouco com a velocidade (m por m/s)
    camDistMax: 3,
    camUp: 2.6,           // altura da câmera acima do alvo (m)
    camLook: 0.9,         // altura do ponto olhado acima do alvo (m)
    trackHalf: 2.1,       // meia largura da pista (m)
    chunk: 39,            // comprimento de cada bloco de cenário (múltiplo de 1,5 m da física)
    shadowHalf: 17,       // meia largura da área com sombra em volta da câmera (m)
    maxPixelRatio: 1.5,   // no celular; a resolução baixa sozinha se travar
    slowFrame: 1 / 46,    // média de quadro acima disso: baixa a resolução
    fastFrame: 1 / 58,    // abaixo disso por alguns segundos: volta a subir
    autoRes: true         // ajuste automático da resolução
  };
  // efeitos (os mesmos limites da versão em pixel art)
  const FX = {
    dustSlip: 0.6, dustPerSlip: 0.35, dustRoll: 0.025, dustMax: 3, tireSmokeSlip: 2.5,
    mudRate: 1.2, mudReach: 1.3, rainWash: 0.03, exhIdle: 3, exhGas: 26,
    shakeMaxM: 0.32, shakeDecay: 1.4, landMin: 2.5, landK: 0.06, hitK: 0.025
  };
  const EXHAUST = {
    diesel: ['rgba(45,45,45,0.75)', 3, 1.0], v8: ['rgba(70,70,70,0.65)', 2.5, 1.2], inline6: ['rgba(90,90,90,0.6)', 2, 1.2],
    radial: ['rgba(70,70,70,0.65)', 2.5, 1.1], boxer: ['rgba(120,120,130,0.55)', 2, 1.3], steam: ['rgba(245,245,245,0.75)', 3.5, 2.2],
    moto: ['rgba(170,180,200,0.55)', 1.5, 1.4], outboard: ['rgba(170,180,200,0.55)', 1.5, 1.4], mower: ['rgba(170,180,200,0.6)', 1.5, 1.4],
    blender: ['rgba(200,200,210,0.4)', 1, 1.6]
  };

  // ======================= CENÁRIO DE CADA REGIÃO =======================
  // g: tipo de chão; props: o que aparece em volta; grass: densidade do capim; sun: direção da luz;
  // night: noite (faróis acesos); hills: altura dos morros de trás; range: serra ao fundo
  const LOW = [-0.72, 0.2, 0.62], MID = [-0.55, 0.55, 0.6], HIGH = [-0.4, 0.8, 0.45];
  const SCN = {
    campo: { g: 'grass', props: ['araucaria', 'fence', 'poles'], grass: 1, sun: LOW, sunCol: '#ffd2a0', hills: 1, range: 150 },
    ferrovelho: { g: 'dirt', props: ['wreck', 'tirepile', 'barrels', 'sheetfence'], grass: 0.35, sun: LOW, sunCol: '#ffb070', hills: 0.8, range: 120 },
    praia: { g: 'sand', props: ['palm', 'umbrella'], grass: 0.15, sun: MID, sunCol: '#fff1d8', sea: true, range: 90 },
    pedreira: { g: 'rock', props: ['boulder', 'boulder', 'deadtree'], grass: 0.1, sun: MID, sunCol: '#fff4e0', hills: 1.4, range: 160 },
    canavial: { g: 'grass', props: ['cane', 'poles'], grass: 0.5, sun: LOW, sunCol: '#ffc880', hills: 0.6, range: 100 },
    lixao: { g: 'dirt', props: ['trash', 'wreck', 'tirepile', 'deadtree'], grass: 0.25, sun: MID, sunCol: '#f4f0c8', hills: 0.8, range: 100 },
    sertao: { g: 'dry', props: ['cactus', 'deadtree', 'fence'], grass: 0.3, grassDry: 1, sun: LOW, sunCol: '#ffb868', hills: 0.9, range: 140 },
    favela: { g: 'dirt', props: ['house', 'poles'], grass: 0.2, sun: MID, sunCol: '#fff0d8', hills: 2.4, range: 130 },
    serra: { g: 'grass', props: ['araucaria', 'pine', 'boulder'], grass: 0.9, sun: MID, sunCol: '#fff4e4', hills: 1.6, range: 260 },
    pantanal: { g: 'grass', props: ['tree', 'palm', 'reeds'], grass: 1, sun: MID, sunCol: '#fff0d0', hills: 0.3, range: 60 },
    desmanche: { g: 'dirt', props: ['wreck', 'tirepile', 'barrels', 'sheetfence'], grass: 0.25, sun: LOW, sunCol: '#ff9a70', hills: 0.8, range: 110 },
    cidade: { g: 'concrete', props: ['building', 'lamps'], grass: 0, sun: MID, sunCol: '#fff6ea', hills: 0, range: 0, city: true },
    floresta: { g: 'grass', props: ['bigtree', 'bigtree', 'tree'], grass: 1, sun: HIGH, sunCol: '#fff8e0', hills: 1, range: 120, dense: true },
    neve: { g: 'snow', props: ['pine', 'pine', 'boulder'], grass: 0, sun: MID, sunCol: '#fff8f0', hills: 1.3, range: 240, snow: true },
    cemiterio: { g: 'dirt', props: ['wreck', 'deadtree', 'wreck'], grass: 0.3, night: true, hills: 0.8, range: 110 },
    canion: { g: 'redrock', props: ['mesa', 'cactus', 'boulder'], grass: 0.05, sun: LOW, sunCol: '#ffb070', hills: 1.5, range: 200, mesa: true },
    vulcao: { g: 'ash', props: ['lava', 'boulder', 'deadtree'], grass: 0, night: true, lava: true, hills: 1.4, range: 280 },
    usina: { g: 'dirt', props: ['tower', 'barrels', 'sheetfence'], grass: 0.3, sun: MID, sunCol: '#f4f0d8', hills: 0.6, range: 100 },
    geleira: { g: 'ice', props: ['ice', 'ice', 'boulder'], grass: 0, sun: MID, sunCol: '#f0f6ff', hills: 1.3, range: 230, snow: true },
    tempestade: { g: 'grass', props: ['deadtree', 'poles'], grass: 0.7, night: true, rain: true, hills: 1, range: 140 },
    lua: { g: 'lunar', props: ['boulder', 'boulder'], grass: 0, night: true, stars: true, space: true, hills: 0.8, range: 90, sun: [-0.6, 0.45, 0.6], sunCol: '#ffffff' },
    marte: { g: 'redrock', props: ['boulder', 'mesa'], grass: 0, sun: MID, sunCol: '#ffd8b8', hills: 1.2, range: 180, mesa: true },
    inferno: { g: 'ash', props: ['lava', 'spike', 'deadtree'], grass: 0, night: true, lava: true, hills: 1.3, range: 220 },
    abismo: { g: 'ash', props: ['float'], grass: 0, night: true, abyss: true, hills: 0, range: 0 },
    fim: { g: 'ash', props: ['lava', 'deadtree', 'spike'], grass: 0, night: true, lava: true, hills: 1.2, range: 240 }
  };

  const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpE = new THREE.Euler();
  const UP = new THREE.Vector3(0, 1, 0), tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();

  // ======================= GEOMETRIAS DO CENÁRIO (compartilhadas) =======================
  const PG = {};
  function pg(key, fn) { if (!PG[key]) PG[key] = fn(); return PG[key]; }
  function blob(seed, sy) { // bola irregular (copa, pedra)
    const ic = new THREE.IcosahedronGeometry(1, 1), p = ic.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = tmpV.fromBufferAttribute(p, i), n = 0.75 + 0.35 * noise2(v.x * 2.3 + v.y + seed, v.z * 2.3 + 5); p.setXYZ(i, v.x * n, v.y * n * (sy || 1), v.z * n); }
    ic.computeVertexNormals();
    return ic;
  }
  const GEO = {
    tuft: () => pg('tuft', () => {
      const q = []; for (let i = 0; i < 3; i++) { const p = new THREE.PlaneGeometry(1, 1, 1, 2); p.translate(0, 0.5, 0); p.rotateY(i * Math.PI / 3 + 0.2); q.push(p); }
      const g = mergeGeos(q), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
      return g;
    }),
    trunk: () => pg('trunk', () => { const g = new THREE.CylinderGeometry(0.16, 0.34, 1, 8, 4); g.translate(0, 0.5, 0); return g; }),
    branch: () => pg('branch', () => { const g = new THREE.CylinderGeometry(0.045, 0.07, 1, 5, 1); g.translate(0, 0.5, 0); return g; }),
    clump: () => pg('clump', () => blob(0, 0.55)),
    crown: () => pg('crown', () => blob(3, 0.8)),
    stone: () => pg('stone', () => blob(7, 0.7)),
    cone: () => pg('cone', () => { const g = new THREE.ConeGeometry(1, 1, 9, 1); g.translate(0, 0.5, 0); return g; }),
    post: () => pg('post', () => { const g = new THREE.CylinderGeometry(0.06, 0.075, 1.35, 6); g.translate(0, 0.62, 0); return g; }),
    pole: () => pg('pole', () => { const g = mergeGeos([xf(new THREE.CylinderGeometry(0.11, 0.15, 9.5, 7), 0, 4.75, 0), xf(new THREE.BoxGeometry(0.1, 0.1, 1.9), 0, 8.6, 0)]); return g; }),
    lamp: () => pg('lamp', () => mergeGeos([xf(new THREE.CylinderGeometry(0.07, 0.1, 7, 7), 0, 3.5, 0), xf(new THREE.BoxGeometry(0.08, 0.08, 1.6), 0, 7, 0.75), xf(new THREE.BoxGeometry(0.3, 0.1, 0.5), 0, 6.95, 1.5)])),
    palm: () => pg('palm', () => {
      const parts = []; let x = 0, y = 0; const n = 8;
      for (let i = 0; i < n; i++) { const a = 0.05 + i * 0.035, h = 1; parts.push(xf(new THREE.CylinderGeometry(0.16 - i * 0.008, 0.19 - i * 0.008, h * 1.05, 7), x + Math.sin(a) * h / 2, y + Math.cos(a) * h / 2, 0, 0, 0, -a)); x += Math.sin(a) * h; y += Math.cos(a) * h; }
      const g = mergeGeos(parts); g.userData = { top: [x, y] }; return g;
    }),
    frond: () => pg('frond', () => { const g = new THREE.PlaneGeometry(3.2, 0.7, 6, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i) + 1.6; p.setXYZ(i, X, -0.12 * X * X, p.getY(i) * (1 - X / 3.4)); } g.computeVertexNormals(); return g; }),
    cactus: () => pg('cactus', () => mergeGeos([
      xf(new THREE.CylinderGeometry(0.22, 0.26, 3.2, 10), 0, 1.6, 0), xf(new THREE.SphereGeometry(0.22, 10, 6, 0, 6.29, 0, 1.6), 0, 3.2, 0),
      xf(new THREE.CylinderGeometry(0.14, 0.14, 0.7, 8), 0.45, 1.4, 0, 0, 0, Math.PI / 2), xf(new THREE.CylinderGeometry(0.14, 0.14, 1.1, 8), 0.8, 1.95, 0), xf(new THREE.SphereGeometry(0.14, 8, 5, 0, 6.29, 0, 1.6), 0.8, 2.5, 0),
      xf(new THREE.CylinderGeometry(0.13, 0.13, 0.55, 8), -0.38, 1.9, 0, 0, 0, Math.PI / 2), xf(new THREE.CylinderGeometry(0.13, 0.13, 0.8, 8), -0.65, 2.3, 0), xf(new THREE.SphereGeometry(0.13, 8, 5, 0, 6.29, 0, 1.6), -0.65, 2.7, 0)])),
    deadtree: () => pg('deadtree', () => {
      const parts = [xf(new THREE.CylinderGeometry(0.12, 0.25, 4, 6), 0, 2, 0)], R = rng(5);
      for (let i = 0; i < 9; i++) { const h = 1.8 + R() * 2.2, a = R() * 6.28, t = 0.5 + R() * 0.6, L = 0.8 + R() * 1.6; const d = new THREE.Vector3(Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t)); tmpQ.setFromUnitVectors(UP, d); const b = new THREE.CylinderGeometry(0.025, 0.07, L, 4); b.translate(0, L / 2, 0); b.applyMatrix4(tmpM.makeRotationFromQuaternion(tmpQ)); b.translate(0, h, 0); parts.push(b); }
      return mergeGeos(parts);
    }),
    wreck: () => pg('wreck', () => mergeGeos([roundBox(3.6, 0.7, 1.7, 0.12), xf(roundBox(2.0, 0.6, 1.5, 0.15), -0.3, 0.6, 0), xf(new THREE.CylinderGeometry(0.32, 0.32, 1.75, 10), 1.15, -0.35, 0, Math.PI / 2), xf(new THREE.CylinderGeometry(0.32, 0.32, 1.75, 10), -1.2, -0.35, 0, Math.PI / 2)])),
    tire: () => pg('tire', () => { const g = new THREE.TorusGeometry(0.36, 0.15, 8, 16); g.rotateX(Math.PI / 2); return g; }),
    barrel: () => pg('barrel', () => { const g = new THREE.CylinderGeometry(0.3, 0.3, 0.88, 12); g.translate(0, 0.44, 0); return g; }),
    house: () => pg('house', () => { const roof = new THREE.CylinderGeometry(0.01, 0.75, 0.5, 4, 1); roof.rotateY(Math.PI / 4); roof.scale(1.42, 1, 1.42); roof.translate(0, 1.25, 0); return mergeGeos([xf(new THREE.BoxGeometry(2, 2, 2), 0, 0, 0), roof]); }),
    box: () => pg('box', () => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; }),
    tower: () => pg('tower', () => { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(1 - 0.38 * Math.sin(t * Math.PI * 0.9) + t * 0.08, t * 3)); } return new THREE.LatheGeometry(pts, 20); }),
    chimney: () => pg('chimney', () => { const g = new THREE.CylinderGeometry(0.5, 0.75, 14, 10); g.translate(0, 7, 0); return g; }),
    mesa: () => pg('mesa', () => { const g = new THREE.CylinderGeometry(1, 1.25, 1, 7, 3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.85 + 0.3 * noise2(p.getX(i) * 2, p.getZ(i) * 2 + p.getY(i)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.translate(0, 0.5, 0); g.computeVertexNormals(); return g; }),
    ice: () => pg('ice', () => { const g = new THREE.IcosahedronGeometry(1, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 1.4); g.computeVertexNormals(); return g; }),
    disc: () => pg('disc', () => { const g = new THREE.CircleGeometry(1, 20); g.rotateX(-Math.PI / 2); return g; }),
    umbrella: () => pg('umbrella', () => mergeGeos([xf(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 5), 0, 1.1, 0), xf(new THREE.ConeGeometry(1.1, 0.45, 8, 1, true), 0, 2.2, 0)])),
    sheet: () => pg('sheet', () => { const g = new THREE.BoxGeometry(2.0, 2.2, 0.05, 8, 1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin(p.getX(i) * 9) * 0.04); g.translate(0, 1.1, 0); g.computeVertexNormals(); return g; }),
    coin: () => pg('coin', () => mergeGeos([xf(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 20), 0, 0, 0, Math.PI / 2), xf(new THREE.TorusGeometry(0.2, 0.025, 4, 20), 0, 0, 0.028), xf(new THREE.TorusGeometry(0.2, 0.025, 4, 20), 0, 0, -0.028)]))
  };

  const flameMatFn = () => new THREE.MeshBasicMaterial({ color: srgb(0xffa030), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const flameGeo = () => pg('flameGeo', () => { const g = new THREE.ConeGeometry(0.1, 1, 10, 1, true); g.rotateZ(Math.PI / 2); g.translate(-0.5, 0, 0); return g; });
  // material do capim/folhagem que balança com o vento
  const timeU = { value: 0 };
  function windy(m, amount) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = timeU;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
        vec3 ip = vec3(0.0);
        #endif
        float kk = max(position.y, 0.0); kk *= kk;
        float wv = sin(uTime * 1.7 + ip.x * 0.33 + ip.z * 0.21) + 0.45 * sin(uTime * 3.1 + ip.x * 1.3 + ip.z);
        transformed.x += (wv * 0.16 + 0.12) * kk * ${amount.toFixed(2)};
        transformed.z += cos(uTime * 1.2 + ip.x * 0.7) * kk * 0.05;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 geometryNormal = normal;');
    };
    m.customProgramCacheKey = () => 'windy' + amount;
    return m;
  }

  // junta instâncias por (geometria, material) e cria um InstancedMesh por par
  class Batch {
    constructor() { this.map = new Map(); }
    add(geo, m, x, y, z, ry, sx, sy, sz, col, shadow, rx, rz) {
      const key = geo.uuid + '|' + m.uuid;
      let b = this.map.get(key);
      if (!b) { b = { geo, m, mats: [], cols: [], shadow: false }; this.map.set(key, b); }
      tmpE.set(rx || 0, ry || 0, rz || 0); tmpQ.setFromEuler(tmpE);
      b.mats.push(tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz)).clone());
      b.cols.push(col || null);
      if (shadow) b.shadow = true;
    }
    finish(grp) {
      for (const b of this.map.values()) {
        const im = new THREE.InstancedMesh(b.geo, b.m, b.mats.length);
        b.mats.forEach((mm, i) => im.setMatrixAt(i, mm));
        if (b.cols.some(c => c)) { const c = new THREE.Color(); b.cols.forEach((cc, i) => im.setColorAt(i, cc || c.setRGB(1, 1, 1))); }
        im.castShadow = b.shadow; im.receiveShadow = true;
        im.frustumCulled = false;
        grp.add(im);
      }
    }
  }

  // ======================= RENDERIZADOR =======================
  class Renderer3D {
    static supported() {
      try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
    }
    constructor(canvas) {
      this.canvas = canvas;
      const gl = this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      gl.outputEncoding = THREE.sRGBEncoding;
      gl.toneMapping = THREE.ACESFilmicToneMapping;
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = THREE.PCFSoftShadowMap;
      R3.setAniso(Math.min(8, gl.capabilities.getMaxAnisotropy()));
      this.maxPR = Math.min(window.devicePixelRatio || 1, isTouch ? VIS.maxPixelRatio : 2);
      this.pr = this.maxPR;
      gl.setPixelRatio(this.pr);

      const scene = this.scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0xffffff, 0.003);
      this.camera = new THREE.PerspectiveCamera(VIS.fov, 1, 0.5, 4000);

      // céu: degradê com o sol (e estrelas à noite)
      this.skyU = {
        uSun: { value: new THREE.Vector3(-0.6, 0.3, 0.6).normalize() }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
        uGround: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 }, uSunSize: { value: 1 }, uFlash: { value: 0 }
      };
      this.skyMat = new THREE.ShaderMaterial({
        uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `varying vec3 vDir; uniform vec3 uSun, uZen, uHor, uGround, uSunCol; uniform float uNight, uSunSize, uFlash;
          void main(){ vec3 d = normalize(vDir); float h = d.y;
            vec3 col = mix(uHor, uZen, pow(clamp(h,0.0,1.0), 0.55));
            col = mix(col, uGround, smoothstep(0.0, -0.15, h));
            float sd = max(dot(d, uSun), 0.0);
            col += uSunCol * (smoothstep(0.9996 - 0.0006*uSunSize, 0.99985, sd) * 24.0 + pow(sd, 10.0) * 0.4 + pow(sd, 2.5) * 0.15 * (1.0 - clamp(h,0.0,1.0)));
            if (uNight > 0.5) { vec3 p = floor(d * 380.0); float s = fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453);
              col += vec3(0.8,0.85,1.0) * step(0.9975, s) * smoothstep(0.02, 0.25, h) * (0.4 + 0.6*fract(s*91.0)); }
            col += vec3(0.7,0.75,0.9) * uFlash;
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <encodings_fragment>
          }`
      });
      this.sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 40, 20), this.skyMat);
      this.sky.renderOrder = -10; this.sky.frustumCulled = false;
      scene.add(this.sky);

      const sun = this.sun = new THREE.DirectionalLight(0xffffff, 3);
      sun.castShadow = true;
      const SM = isTouch ? 1024 : 2048;
      sun.shadow.mapSize.set(SM, SM);
      Object.assign(sun.shadow.camera, { left: -VIS.shadowHalf, right: VIS.shadowHalf, top: VIS.shadowHalf * 0.75, bottom: -VIS.shadowHalf * 0.75, near: 1, far: 200 });
      sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
      scene.add(sun, sun.target);
      this.hemi = new THREE.HemisphereLight(0xffffff, 0x443322, 0.6);
      scene.add(this.hemi);
      // farol (sempre existe; de dia fica apagado para não recompilar os materiais)
      this.head = new THREE.SpotLight(0xfff2d0, 0, 38, 0.42, 0.55, 1.2);
      scene.add(this.head, this.head.target);
      this.pmrem = new THREE.PMREMGenerator(gl);

      this._initParticles();
      // textos flutuantes e avisos (por cima do canvas)
      const lay = this.layer = document.createElement('div');
      lay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2;overflow:hidden;display:none;font-family:Pixelify,monospace;font-weight:700';
      document.body.appendChild(lay);
      this.popups = [];
      this.levelGrp = null;
      this.cam = { x: 0, y: 0 };
      this.shake = 0;
      this.frameAvg = 1 / 60; this.goodT = 0;
      this.resize();
    }

    setVisible(v) { this.canvas.style.display = v ? 'block' : 'none'; this.layer.style.display = v ? 'block' : 'none'; }

    resize() {
      const w = window.innerWidth || 800, h = window.innerHeight || 400;
      this.gl.setSize(w, h, false);
      this.canvas.style.width = '100vw'; this.canvas.style.height = '100vh';
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.W = w; this.H = h;
      const ph = this.gl.getDrawingBufferSize(new THREE.Vector2()).y;
      for (const pm of [this.pMat, this.pMatAdd]) if (pm) pm.uniforms.uScale.value = ph / (2 * Math.tan(VIS.fov * Math.PI / 360));
    }

    // ---------------- partículas (poeira, fumaça, faíscas, estilhaços) ----------------
    _initParticles() {
      const N = this.PN = isTouch ? 1400 : 2400;
      this.pPos = new Float32Array(N * 3); this.pVel = new Float32Array(N * 3); this.pCol = new Float32Array(N * 4); this.pBase = new Float32Array(N * 4);
      this.pSize = new Float32Array(N); this.pLife = new Float32Array(N); this.pMax = new Float32Array(N); this.pGrow = new Float32Array(N); this.pG = new Float32Array(N); this.pHeavy = new Uint8Array(N); this.pAdd = new Uint8Array(N);
      this.pHead = 0;
      const mk = (add) => {
        const geo = new THREE.BufferGeometry();
        // as duas nuvens de pontos usam os mesmos dados; a cor zera onde não é a vez de cada uma
        const col = new Float32Array(N * 4);
        geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3).setUsage(THREE.DynamicDrawUsage));
        geo.setAttribute('pcolor', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
        geo.setAttribute('psize', new THREE.BufferAttribute(this.pSize, 1).setUsage(THREE.DynamicDrawUsage));
        const m = new THREE.ShaderMaterial({
          uniforms: { uTex: { value: getT('soft') }, uScale: { value: 600 }, uFog: { value: new THREE.Color() }, uFogD: { value: 0.003 }, uLight: { value: new THREE.Color(1, 1, 1) } },
          transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader: `attribute vec4 pcolor; attribute float psize; varying vec4 vC; varying float vF; uniform float uScale, uFogD;
            void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vC = pcolor; float d = -mv.z; vF = 1.0 - exp(-uFogD*uFogD*d*d);
              gl_PointSize = pcolor.a > 0.003 ? psize * uScale / max(d, 0.5) : 0.0; gl_Position = projectionMatrix * mv; }`,
          fragmentShader: `uniform sampler2D uTex; uniform vec3 uFog, uLight; varying vec4 vC; varying float vF;
            void main(){ float a = texture2D(uTex, gl_PointCoord).a * vC.a; if (a < 0.01) discard;
              vec3 c = ${add ? 'vC.rgb * (1.0 - vF)' : 'mix(vC.rgb * uLight, uFog, vF)'}; gl_FragColor = vec4(c, a);
              #include <tonemapping_fragment>
              #include <encodings_fragment>
            }`
        });
        const pts = new THREE.Points(geo, m); pts.frustumCulled = false; pts.renderOrder = add ? 6 : 5;
        this.scene.add(pts);
        return { pts, col, m };
      };
      const a = mk(false), b = mk(true);
      this.pNorm = a; this.pAddS = b; this.pMat = a.m; this.pMatAdd = b.m;
    }
    // cor CSS, velocidade (m/s), vida (s), tamanho (m), crescimento (m/s), gravidade (m/s², negativa cai)
    spawn(x, y, z, vx, vy, vz, life, size, grow, css, g, heavy, add) {
      const i = this.pHead; this.pHead = (this.pHead + 1) % this.PN;
      const c = typeof css === 'string' ? parseCol(css) : css;
      this.pPos[i * 3] = x; this.pPos[i * 3 + 1] = y; this.pPos[i * 3 + 2] = z;
      this.pVel[i * 3] = vx; this.pVel[i * 3 + 1] = vy; this.pVel[i * 3 + 2] = vz;
      this.pLife[i] = life; this.pMax[i] = life; this.pSize[i] = size; this.pGrow[i] = grow || 0; this.pG[i] = g || 0;
      this.pBase[i * 4] = c[0]; this.pBase[i * 4 + 1] = c[1]; this.pBase[i * 4 + 2] = c[2]; this.pBase[i * 4 + 3] = c[3];
      this.pHeavy[i] = heavy ? 1 : 0; this.pAdd[i] = add ? 1 : 0;
    }
    // mesmo formato do emit da versão 2D (tamanho em pixels de 1/24 m)
    emit(x, y, n, o) {
      const cols = Array.isArray(o.color) ? o.color : [o.color];
      const add = !!o.add || cols.some(c => /^#(fff|ffd|ffe|ff9|ffb|ff8|ff3|ff6|9fe)/i.test(c));
      for (let i = 0; i < n; i++) {
        const a = (o.angle !== undefined ? o.angle : Math.random() * Math.PI * 2) + (Math.random() - 0.5) * (o.spread || Math.PI * 2);
        const sp = (o.speed || 3) * (0.4 + Math.random() * 0.8), col = cols[i % cols.length];
        const size = 0.05 + (o.size || 1) * 0.055, heavy = (o.g === undefined || o.g < -4) && !o.grow;
        this.spawn(x, y, (Math.random() - 0.5) * (o.z || 1.2), Math.cos(a) * sp, Math.sin(a) * sp, (Math.random() - 0.5) * sp * 0.7,
          (o.life || 0.8) * (0.6 + Math.random() * 0.6), size * (o.grow ? 2.2 : 1), (o.grow || 0) * 0.09, col, o.g !== undefined ? o.g : -9, heavy, add && !/rgba\(\s*[0-9]{1,2},/.test(col));
      }
    }
    _updParticles(dt) {
      const N = this.PN, P = this.pPos, V = this.pVel, A = this.pNorm.col, B = this.pAddS.col, lv = this.race && this.race.level;
      for (let i = 0; i < N; i++) {
        const k4 = i * 4;
        if (this.pLife[i] <= 0) { A[k4 + 3] = 0; B[k4 + 3] = 0; continue; }
        this.pLife[i] -= dt;
        const t = Math.max(0, this.pLife[i] / this.pMax[i]), k3 = i * 3;
        V[k3 + 1] += this.pG[i] * dt;
        if (!this.pHeavy[i]) { const dr = Math.exp(-dt * 1.2); V[k3] *= dr; V[k3 + 1] *= dr; V[k3 + 2] *= dr; V[k3] += 0.3 * dt; }
        P[k3] += V[k3] * dt; P[k3 + 1] += V[k3 + 1] * dt; P[k3 + 2] += V[k3 + 2] * dt;
        if (this.pHeavy[i] && lv && Math.abs(P[k3 + 2]) < 2.5) { // quica no chão
          const gh = lv.heightAt(P[k3]);
          if (P[k3 + 1] < gh + 0.03 && V[k3 + 1] < 0) { V[k3 + 1] *= -0.25; V[k3] *= 0.5; V[k3 + 2] *= 0.5; P[k3 + 1] = gh + 0.03; }
        }
        this.pSize[i] += this.pGrow[i] * dt;
        const fade = this.pHeavy[i] ? Math.min(1, t * 3) : Math.min(1, t * 1.6) * Math.min(1, (1 - t) * 8 + 0.2);
        const dst = this.pAdd[i] ? B : A, other = this.pAdd[i] ? A : B;
        dst[k4] = this.pBase[k4]; dst[k4 + 1] = this.pBase[k4 + 1]; dst[k4 + 2] = this.pBase[k4 + 2]; dst[k4 + 3] = this.pBase[k4 + 3] * fade;
        other[k4 + 3] = 0;
      }
      for (const s of [this.pNorm, this.pAddS]) { const a = s.pts.geometry.attributes; a.position.needsUpdate = true; a.pcolor.needsUpdate = true; a.psize.needsUpdate = true; }
    }

    popup(x, y, text, color) {
      const el = document.createElement('div');
      el.textContent = String(text).toUpperCase();
      el.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;font-size:' + (isTouch ? 15 : 17) + 'px;letter-spacing:1px;color:' + color + ';text-shadow:2px 2px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000;will-change:transform';
      this.layer.appendChild(el);
      this.popups.push({ x, y, el, life: 1.2 });
      if (this.popups.length > 12) { const p = this.popups.shift(); p.el.remove(); }
    }

    // ---------------- montagem da fase ----------------
    reset(race) {
      this.race = race;
      const lv = this.lv = race.level, def = lv.def;
      this.theme = def.theme;
      this.sc = SCN[def.scene] || SCN.campo;
      this.sceneKey = def.scene;
      if (this.levelGrp) this._disposeGroup(this.levelGrp);
      this.levelGrp = new THREE.Group();
      this.scene.add(this.levelGrp);
      if (this.chunks) for (const grp of this.chunks.values()) this._disposeGroup(grp);
      this.chunks = new Map();
      for (const mp of [this.obsMeshes, this.airMeshes]) if (mp) for (const m of mp.values()) this._disposeGroup(m);
      if (this._marks) for (const el of this._marks) el.style.display = 'none';
      for (const p of this.popups) p.el.remove();
      this.popups = [];
      this.pLife.fill(0);
      this.shake = 0; this._vy = undefined; this._bump = 0; this._bumpUsed = 0; this._gasWas = false; this._gearWas = 0; this._exAcc = 0; this._landDust = 0; this.rings = [];
      this._smoothH();
      this._look();
      this._materials();
      this._buildStatic();
      this._buildCar();
      const p = race.chassis.getPosition();
      this.cam.x = p.x + 3; this.cam.y = p.y + 1;
      for (let i = 0; i < 3; i++) this._updChunks(this.cam.x, 99);
    }
    _disposeGroup(g) {
      this.scene.remove(g);
      const shared = new Set(Object.values(PG).map(x => x.uuid));
      g.traverse(o => {
        if (o.isInstancedMesh) o.dispose && o.dispose();
        if (o.geometry && !shared.has(o.geometry.uuid) && !o.geometry.userData.keep) o.geometry.dispose();
        if (o.material && o.material.userData && o.material.userData.level) o.material.dispose();
      });
    }

    // altura média do terreno (morros de trás seguem o relevo sem copiar cada lombada)
    _smoothH() {
      const lv = this.lv, pts = lv.pts, n = pts.length, pre = new Float64Array(n + 1);
      for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + pts[i].y;
      const W = 14, sm = new Float32Array(n);
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - W), b = Math.min(n, i + W + 1); sm[i] = (pre[b] - pre[a]) / (b - a); }
      this.sm = sm; this.x0 = pts[0].x; this.step = pts[1].x - pts[0].x;
    }
    smH(x) {
      const f = (x - this.x0) / this.step, i = Math.floor(f), n = this.sm.length;
      if (i < 0) return this.sm[0]; if (i >= n - 1) return this.sm[n - 1];
      return lerp(this.sm[i], this.sm[i + 1], f - i);
    }
    // altura do cenário em (x, z): pista em z = 0, morros atrás (z < 0), campo na frente (z > 0)
    terrain(x, z) {
      const lv = this.lv, h = lv.heightAt(x), az = Math.abs(z), TH = VIS.trackHalf, sc = this.sc;
      if (az <= TH) return h - 0.03 * (z / TH) * (z / TH);
      const d = az - TH;
      if (sc.abyss) return h - 0.05 - smooth(0.5, 6, d) * (d * 3 + fbm2(x * 0.1, z * 0.1, 2) * 2);
      if (z < 0) {
        if (sc.sea) return lerp(h - 0.04 + fbm2(x * 0.15, z * 0.15, 2) * 0.15 * smooth(0, 3, d), this.seaY - 2.5, smooth(5, 26, d));
        const base = lerp(h, this.smH(x), smooth(2, 22, d)) - 0.04 - 0.22 * Math.exp(-(((d - 0.9) / 0.4) ** 2));
        return base + fbm2(x * 0.12, z * 0.12, 2) * 0.25 * smooth(0.5, 4, d) + smooth(6, 70, d) * ((d - 6) * 0.05 + fbm2(x * 0.012, z * 0.014, 4) * 7) * (sc.hills === undefined ? 1 : sc.hills);
      }
      const low = Math.min(h, this.smH(x)) - 1.2;
      return lerp(h - 0.04, low, smooth(1, 12, d)) + fbm2(x * 0.1, z * 0.1 + 9, 2) * 0.2 * smooth(1, 4, d) - 0.22 * Math.exp(-(((d - 0.9) / 0.4) ** 2));
    }

    // luz, céu e neblina da região
    _look() {
      const th = this.theme, sc = this.sc, night = !!sc.night;
      this.night = night;
      const zen = srgb(th.sky1), hor = srgb(th.sky2);
      const sunDir = new THREE.Vector3(...(sc.sun || (night ? [-0.5, 0.6, 0.55] : MID))).normalize();
      this.sunDir = sunDir;
      const U = this.skyU;
      U.uSun.value.copy(sunDir);
      U.uZen.value.copy(zen); U.uHor.value.copy(hor);
      U.uGround.value.copy(srgb(th.hill)).multiplyScalar(0.6);
      U.uSunCol.value.copy(srgb(night ? '#8899bb' : sc.sunCol || '#fff4e0')).multiplyScalar(night ? 0.4 : 1);
      U.uNight.value = night || sc.stars ? 1 : 0; U.uSunSize.value = night ? 0.6 : 1;
      this.sun.color.copy(srgb(night ? (sc.lava ? '#ff9a70' : '#9fb4ff') : sc.sunCol || '#fff4e0'));
      this.sunI = night ? (sc.space ? 2.6 : 0.9) : 3.0;
      this.hemi.color.copy(zen.clone().lerp(new THREE.Color(1, 1, 1), 0.35));
      this.hemi.groundColor.copy(srgb(th.ground).multiplyScalar(0.8));
      this.hemiI = night ? (sc.abyss ? 1.0 : 0.75) : sc.dense ? 0.55 : 0.75;
      if (sc.lava) this.hemi.groundColor.lerp(srgb('#ff5020'), 0.35);
      const fog = hor.clone().lerp(zen, 0.15);
      this.fogCol = fog;
      this.scene.fog.color.copy(fog);
      this.scene.fog.density = sc.space ? 0.0008 : sc.rain ? 0.006 : sc.snow ? 0.0045 : sc.abyss ? 0.008 : night ? 0.0045 : sc.city ? 0.0035 : 0.0028;
      this.exposure = night ? (sc.abyss ? 1.8 : 1.5) : 1.0;
      this.gl.toneMappingExposure = this.exposure;
      for (const pm of [this.pMat, this.pMatAdd]) { pm.uniforms.uFog.value.copy(fog); pm.uniforms.uFogD.value = this.scene.fog.density; }
      this.headOn = night;
      // reflexo do céu nas superfícies (lataria, vidro, poças)
      const envScene = new THREE.Scene();
      envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 24, 12), this.skyMat));
      const gnd = new THREE.Mesh(new THREE.CircleGeometry(90, 20), new THREE.MeshBasicMaterial({ color: srgb(th.ground).multiplyScalar(0.7) }));
      gnd.rotation.x = -Math.PI / 2; gnd.position.y = -3; envScene.add(gnd);
      const old = this.envRT;
      this.envRT = this.pmrem.fromScene(envScene, 0.02);
      this.scene.environment = this.envRT.texture;
      if (old) old.dispose();
      gnd.geometry.dispose(); envScene.children[0].geometry.dispose();
      this.seaY = this.lv.minY - 2.2;
    }

    // materiais da região (cores do tema)
    _materials() {
      const th = this.theme, sc = this.sc, key = this.sceneKey;
      const lvMat = (m) => { m.userData.level = false; return m; };
      const road = R3.roadTex(key, th, sc.g);
      const gt = R3.groundTex(key, th, sc.g);
      this.MT = {
        road: mat('road|' + key, () => std({ map: road.map, normalMap: road.normal, roughness: sc.g === 'ice' ? 0.25 : sc.g === 'snow' ? 0.7 : 0.95 })),
        asphalt: mat('asphalt', () => std({ map: getT('asphalt').map, normalMap: getT('asphalt').normal, roughness: 0.82 })),
        ground: mat('ground|' + key, () => {
          const m = std({ map: gt.map, normalMap: gt.normal, normalScale: new THREE.Vector2(0.7, 0.7), roughness: sc.g === 'ice' ? 0.2 : 0.95, vertexColors: true });
          if (sc.g === 'ice') m.metalness = 0.1;
          return m;
        }),
        rock: mat('rock|' + key, () => std({ color: srgb(th.rock), map: getT('rock').map, normalMap: getT('rock').normal, roughness: 0.9 })),
        blade: [0, 1].map(v => mat('blade|' + key + v, () => windy(std({ map: R3.bladeTex(11 + v * 7, sc.grassDry ? '#b8a060' : v ? th.top : R3.mixHex(th.top, '#b8a868', 0.45), sc.grassDry ? 1 : v ? 0.2 : 0.7), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.85 }), 1))),
        mud: mat('mudzone', () => std({ color: srgb(0x3e2c1e), roughness: 0.12, envMapIntensity: 1.2, transparent: true, opacity: 0.94 })),
        oil: mat('oilzone', () => std({ color: srgb(0x050505), roughness: 0.04, metalness: 0.3, envMapIntensity: 1.6, transparent: true, opacity: 0.95 })),
        sand: mat('sandzone', () => std({ color: srgb(0xe8cc88), map: R3.groundTex('praia', { top: '#f0d58c', ground: '#d9b26a' }, 'sand').map, roughness: 1 }))
      };
      lvMat(this.MT.road);
    }

    // ---------------- partes fixas da fase (serra, túneis, zonas, portais, fios) ----------------
    _buildStatic() {
      const lv = this.lv, g = this.levelGrp, sc = this.sc, th = this.theme;
      // serra ao fundo
      if (sc.range) {
        const L = lv.endX + 300;
        this._range(g, -260, -1100, L, sc.range, th.hill, sc.mesa);
        if (sc.range > 100) this._range(g, -700, -1900, L * 1.6, sc.range * 1.8, R3.mixHex(th.hill, th.sky2, 0.45), sc.mesa);
      }
      if (sc.sea) { // mar
        const sea = new THREE.Mesh(new THREE.PlaneGeometry(lv.endX + 2000, 1800), mat('sea', () => std({ color: srgb(0x1f6f9a), roughness: 0.06, metalness: 0.1, envMapIntensity: 1.3 })));
        sea.rotation.x = -Math.PI / 2; sea.position.set(lv.endX / 2, this.seaY, -930); g.add(sea);
      }
      if (sc.space) { // a Terra no céu da Lua
        const e = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), std({ color: srgb(0x3a7ad8), emissive: srgb(0x1a3a6a), roughness: 0.6 }));
        e.position.set(0, 520, -2200); e.userData.follow = 0.98; g.add(e); this.followers = [e];
      } else this.followers = [];
      if (sc.abyss) { // rochas flutuando no vazio
        const b = new Batch(), R = rng(77), m = this.MT.rock;
        for (let i = 0; i < 160; i++) { const x = -60 + R() * (lv.endX + 120), z = -(20 + R() * 300), s = 1 + R() * 9; b.add(GEO.stone(), m, x, lv.heightAt(x) - 10 + (R() - 0.3) * 60, z, R() * 6, s, s * 0.7, s); }
        b.finish(g);
      }
      // nuvens (de dia)
      if (!sc.night && !sc.space) {
        const R = rng(5);
        for (let i = 0; i < 10; i++) {
          const m = new THREE.MeshBasicMaterial({ map: this._cloudTex(i % 3), transparent: true, depthWrite: false, fog: false, opacity: 0.9, color: srgb(sc.sunCol || '#ffffff').lerp(new THREE.Color(1, 1, 1), 0.5) });
          m.userData.level = true;
          const s = 260 + R() * 280, c = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.42), m);
          c.position.set((i / 10) * (lv.endX + 1200) - 600, 260 + R() * 300, -1500 - R() * 500); c.renderOrder = -9;
          g.add(c);
        }
      }
      this._tunnels(g);
      if (lv.wall) this._wall(g);
      this._gate(g, 0, false);
      this._gate(g, lv.finishX, true);
      this._zones(g);
      this._wires(g);
      this._winds(g);
      // moedas
      const coins = lv.coins;
      this.coinIM = new THREE.InstancedMesh(GEO.coin(), mat('coin', () => std({ color: srgb(0xffc828), roughness: 0.25, metalness: 1, emissive: srgb(0x402800) })), Math.max(1, coins.length));
      this.coinIM.frustumCulled = false; this.coinIM.castShadow = true;
      g.add(this.coinIM);
      // obstáculos e aéreos: malhas criadas quando chegam perto
      this.obsMeshes = new Map(); this.airMeshes = new Map();
    }
    _cloudTex(i) { return getT('cloud', i * 6 + 1); }

    _range(g, zNear, zFar, width, peak, color, mesa) {
      const nx = isTouch ? 220 : 320, nz = 40, geo = new THREE.PlaneGeometry(width, zNear - zFar, nx, nz);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color(), lo = srgb(color).multiplyScalar(0.55), hi = srgb(color).multiplyScalar(1.1);
      const seed = (zNear * 0.37) % 17, baseY = this.lv.minY - 8;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), t = (z + (zNear - zFar) / 2) / (zNear - zFar);
        let r = 0, a = 1, f = 1 / 240;
        for (let o = 0; o < 6; o++) { const nn = noise2(x * f + seed, z * f * 1.4 + seed); r += a * (o < 2 ? 1 - Math.abs(nn) * 0.85 : nn * 0.5 + 0.5); a *= 0.5; f *= 2.1; }
        let h = Math.pow(r / 1.9, 1.7) * peak * smooth(0, 0.35, 1 - t);
        if (mesa) h = Math.min(h, peak * 0.42) + (h > peak * 0.42 ? (h - peak * 0.42) * 0.08 : 0);
        pos.setY(i, h + baseY);
        c.copy(lo).lerp(hi, clamp(h / peak + noise2(x / 40, z / 40) * 0.15, 0, 1));
        c.multiplyScalar(0.82 + (noise2(x / 9, z / 9) * 0.5 + noise2(x / 3.5, z / 3.5) * 0.3) * 0.3);
        if (this.sc.snow && h > peak * 0.35) c.lerp(new THREE.Color(0.9, 0.93, 1), smooth(0.35, 0.6, h / peak));
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.computeVertexNormals();
      const m = std({ vertexColors: true, roughness: 1 });
      m.userData.level = true;
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(this.lv.endX / 2, 0, (zNear + zFar) / 2);
      g.add(mesh);
    }

    _tunnels(g) {
      const lv = this.lv;
      for (const tn of lv.tunnels || []) {
        const top = Math.max(...tn.pts.map(p => p.y)) + 40;
        const s = new THREE.Shape();
        s.moveTo(tn.x0, tn.pts[0].y);
        for (const p of tn.pts) s.lineTo(p.x, p.y);
        s.lineTo(tn.x1, lv.ceilAt(tn.x1)); s.lineTo(tn.x1 + 3, top * 0.4 + lv.ceilAt(tn.x1) * 0.6); s.lineTo(tn.x1, top); s.lineTo(tn.x0, top); s.lineTo(tn.x0 - 3, top * 0.4 + tn.pts[0].y * 0.6);
        s.closePath();
        const geo = new THREE.ExtrudeGeometry(s, { depth: 14, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.2, bevelSegments: 2, curveSegments: 2, steps: 1 });
        geo.translate(0, 0, -11.4);
        const p = geo.attributes.position; // superfície irregular de rocha
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (z > 1) p.setZ(i, z + noise2(x * 0.3, y * 0.3) * 0.5); }
        geo.computeVertexNormals();
        const rm = mat('tunnelRock|' + this.sceneKey, () => { const m = std({ color: srgb(this.theme.rock), map: getT('rock').map, normalMap: getT('rock').normal, roughness: 0.95 }); m.map.repeat.set(0.15, 0.15); return m; });
        const mass = new THREE.Mesh(geo, rm); mass.castShadow = true; mass.receiveShadow = true; g.add(mass);
        // parede do fundo do túnel (escura) e lâmpadas no teto
        const zs = [-2.4, -2.45];
        const back = [], n = Math.ceil((tn.x1 - tn.x0) / 1.5);
        for (let i = 0; i <= n; i++) { const x = tn.x0 + i * (tn.x1 - tn.x0) / n; back.push(x); }
        const bg = new THREE.BufferGeometry(), bp = [], bi = [];
        back.forEach((x, i) => { bp.push(x, lv.heightAt(x) - 0.3, zs[0], x, lv.ceilAt(x) + 0.2, zs[0]); if (i) { const a = (i - 1) * 2; bi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
        bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setIndex(bi); bg.computeVertexNormals();
        g.add(new THREE.Mesh(bg, mat('tunnelBack', () => std({ color: srgb(0x2a2622), roughness: 1, side: THREE.DoubleSide }))));
        for (let x = tn.x0 + 4; x < tn.x1 - 2; x += 8) {
          const l = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.2), M.glow('#ffe7a0')); l.position.set(x, lv.ceilAt(x) - 0.06, -1.2); g.add(l);
        }
        // boca do túnel em concreto e placa
        for (const ex of [tn.x0, tn.x1]) {
          const cy = lv.ceilAt(ex), gy = lv.heightAt(ex);
          const fr = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 5.2), mat('concrete', () => std({ color: srgb(0xa8a49c), map: getT('concrete').map, normalMap: getT('concrete').normal, roughness: 0.95 })));
          fr.position.set(ex, cy + 0.3, 0); fr.castShadow = true; g.add(fr);
          for (const zz of [-2.6, 2.6]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.5, cy - gy + 0.6, 0.4), fr.material); pl.position.set(ex, (cy + gy) / 2, zz); g.add(pl); }
        }
        const sx = tn.x0 - 2.5, sgy = lv.heightAt(sx);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), M.steel()); post.position.set(sx, sgy + 1.2, -2.6); g.add(post);
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), std({ map: R3.signTex('TÚNEL', '#ffd200', '#1c1712'), roughness: 0.6 }));
        sign.material.userData.level = true; sign.position.set(sx, sgy + 2.3, -2.55); g.add(sign);
      }
    }
    _wall(g) {
      const W = this.lv.wall, gy = this.lv.heightAt(W.x) - 1;
      const m = std({ color: srgb(0x8a8480), map: getT('brick').map, normalMap: getT('brick').normal, roughness: 0.95 });
      m.map = m.map.clone(); m.map.needsUpdate = true; m.map.repeat.set(W.w / 1.2, 60 / 1.2); m.normalMap = m.normalMap.clone(); m.normalMap.needsUpdate = true; m.normalMap.repeat.copy(m.map.repeat);
      m.userData.level = true;
      const box = new THREE.Mesh(new THREE.BoxGeometry(W.w, 60, 12), m); box.position.set(W.x, gy + 30, -3); box.castShadow = true; box.receiveShadow = true; g.add(box);
      for (let k = 0; k < 6; k++) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(W.w * 0.9, 1.1), std({ map: R3.signTex('FIM', '#d62c1a', '#ffffff'), roughness: 0.6 }));
        b.material.userData.level = true; b.position.set(W.x, gy + 3 + k * 7, 3.02); g.add(b);
      }
    }
    _gate(g, x, finish) {
      const lv = this.lv, gy = lv.heightAt(x);
      const post = finish ? M.plain('#5a5f66', 0.4, 0.8) : M.wood('#7a5230');
      for (const zz of [-2.5, 2.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.2, 8), post); p.position.set(x, gy + 2.1, zz); p.castShadow = true; g.add(p); }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 5.2), post); beam.position.set(x, gy + 4.1, 0); beam.castShadow = true; g.add(beam);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 0.06), [M.dark(), M.dark(), M.dark(), M.dark(),
        std({ map: R3.signTex(finish ? 'CHEGADA' : 'LARGADA', '#e67e22', '#ffffff', finish), roughness: 0.6 }), M.dark()]);
      sign.material[4].userData.level = true;
      sign.position.set(x, gy + 4.65, 0.12); sign.castShadow = true; g.add(sign);
      if (finish) { // faixa xadrez no chão
        const t = R3.signTex('', '#fff', '#fff', true);
        const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, VIS.trackHalf * 2), std({ map: t, roughness: 0.7 }));
        fl.material.userData.level = true; fl.rotation.x = -Math.PI / 2; fl.position.set(x, gy + 0.015, 0); fl.receiveShadow = true; g.add(fl);
      }
    }
    // faixa da pista que acompanha o chão (para lama, óleo, areia, asfalto)
    _strip(x0, x1, halfZ, lift, m, edgeSoft, uvScale) {
      const lv = this.lv, nx = Math.max(2, Math.round((x1 - x0) / 0.5)), nz = 6, pos = [], uv = [], idx = [];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const x = x0 + (x1 - x0) * i / nx; let z = -halfZ + 2 * halfZ * j / nz;
        if (edgeSoft) { const t = Math.min(x - x0, x1 - x) / edgeSoft; const w = halfZ * smooth(0, 1, t) * (0.85 + 0.15 * noise1(x * 2.3)); z = clamp(z, -w, w); }
        pos.push(x, this.terrain(x, z) + lift, z); uv.push(x / (uvScale || 1), z / (uvScale || 1));
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = true;
      return mesh;
    }
    _zones(g) {
      const lv = this.lv, race = this.race;
      this.zoneObjs = [];
      for (const z of race.zones) {
        const cx = (z.x0 + z.x1) / 2, gy = lv.heightAt(cx);
        let obj = null;
        switch (z.type) {
          case 'lama': obj = this._strip(z.x0, z.x1, 1.9, 0.02, this.MT.mud, 1.2); break;
          case 'oleo': obj = this._strip(z.x0, z.x1, 1.7, 0.018, this.MT.oil, 1.0); break;
          case 'areia': obj = this._strip(z.x0 - 0.5, z.x1 + 0.5, 2.0, 0.04, this.MT.sand, 1.5, 4); break;
          case 'pregos': {
            obj = new THREE.Group();
            const L = z.x1 - z.x0;
            const bd = this._strip(z.x0, z.x1, 1.7, 0.03, M.wood('#7a5a32'));
            obj.add(bd);
            const nails = new THREE.InstancedMesh(pg('nail', () => { const c = new THREE.ConeGeometry(0.015, 0.12, 4); c.translate(0, 0.06, 0); return c; }), M.steel(), Math.ceil(L * 12) * 6);
            let n = 0;
            for (let x = z.x0 + 0.1; x < z.x1 - 0.05; x += 0.09) for (let zz = -1.5; zz <= 1.5; zz += 0.6) { tmpP.set(x + (hash1(x * 9 + zz) - 0.5) * 0.04, this.terrain(x, zz) + 0.04, zz + (hash1(x + zz * 3) - 0.5) * 0.3); tmpQ.identity(); tmpS.set(1, 1, 1); if (n < nails.count) nails.setMatrixAt(n++, tmpM.compose(tmpP, tmpQ, tmpS)); }
            nails.count = n; nails.castShadow = true; obj.add(nails);
            break;
          }
          case 'arame': { // rolo de arame farpado (concertina) atravessando a pista
            obj = new THREE.Group();
            const h = z.o.h || 0.55, pts = [];
            for (let i = 0; i <= 160; i++) { const t = i / 160, x = z.x0 + (z.x1 - z.x0) * t, a = t * Math.PI * 2 * 18; pts.push(new THREE.Vector3(x, lv.heightAt(x) + h * 0.5 + Math.sin(a) * h * 0.45, Math.cos(a) * 1.7)); }
            for (const zz of [0]) obj.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.012, 4), M.steel()));
            const pts2 = []; for (let i = 0; i <= 160; i++) { const t = i / 160, x = z.x0 + (z.x1 - z.x0) * t, a = t * Math.PI * 2 * 18 + 1.3; pts2.push(new THREE.Vector3(x, lv.heightAt(x) + h * 0.5 + Math.sin(a) * h * 0.45, Math.cos(a) * 1.7 * 0.6)); }
            obj.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 400, 0.01, 4), M.steel()));
            for (let x = z.x0; x <= z.x1 + 0.01; x += Math.max(0.6, (z.x1 - z.x0) / 3)) for (const zz of [-1.9, 1.9]) { const p = new THREE.Mesh(GEO.post(), M.wood('#6b4423')); p.position.set(x, lv.heightAt(x) - 0.1, zz); p.scale.set(1, h / 1.1, 1); p.castShadow = true; obj.add(p); }
            break;
          }
          case 'mina': {
            obj = new THREE.Group();
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.09, 14), M.plain('#4a5a3a', 0.6, 0.3)); body.position.y = 0.04; obj.add(body);
            const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), M.glow('#ff3030')); led.position.y = 0.11; obj.add(led);
            const scorch = new THREE.Mesh(GEO.disc(), mat('scorch', () => std({ color: srgb(0x15100c), roughness: 1, transparent: true, opacity: 0.85, depthWrite: false })));
            scorch.scale.set(1.3, 1, 1.3); scorch.position.y = 0.02; scorch.visible = false; obj.add(scorch);
            obj.position.set(cx, gy, 0.3);
            obj.userData = { body, led, scorch };
            break;
          }
          case 'mola': {
            obj = new THREE.Group();
            const w = z.x1 - z.x0;
            const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 2.4), M.plain('#5a5f66', 0.4, 0.8)); base.position.y = 0.05; obj.add(base);
            const springs = new THREE.Group();
            for (const zz of [-0.9, 0, 0.9]) for (const xx of [-w * 0.3, w * 0.3]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 8), M.chrome()); s.position.set(xx, 0.22, zz); springs.add(s); }
            obj.add(springs);
            const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.08, 2.5), M.plain('#e74c3c', 0.5)); top.position.y = 0.38; obj.add(top);
            obj.position.set(cx, gy, 0);
            obj.rotation.z = Math.atan(lv.slopeAt(cx));
            obj.userData = { top, springs };
            obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
            break;
          }
        }
        if (obj) { g.add(obj); this.zoneObjs.push({ z, obj }); }
      }
      // trechos de asfalto
      for (const r of lv.roads || []) {
        for (let x = r.x0; x < r.x1; x += 60) g.add(this._strip(x, Math.min(r.x1, x + 60), VIS.trackHalf, 0.012, this.MT.asphalt, 0, 1)).children;
      }
      // a uv do asfalto: x em ladrilhos de 16 m, z na largura de 4 m
      g.traverse(o => { if (o.isMesh && o.material === this.MT.asphalt && !o.userData.uvFix) { const uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 16, uv.getY(i) / 4 + 0.5); o.userData.uvFix = true; } });
    }
    _wires(g) {
      const lv = this.lv;
      this.wireObjs = [];
      for (const wr of this.race.wires) {
        const o = wr.o;
        for (const [px, py] of [[o.x0, o.yA], [o.x1, o.yB]]) {
          const gy = lv.heightAt(px), H = py - gy + 0.6;
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, H, 7), M.wood('#5a4630')); pole.position.set(px, gy + H / 2, -2.8); pole.castShadow = true; g.add(pole);
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.4), M.wood('#5a4630')); arm.position.set(px, py + 0.25, -1.2); arm.castShadow = true; g.add(arm);
          const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 8), M.plain('#9fe3ff', 0.2)); ins.position.set(px, py + 0.1, 0); g.add(ins);
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.35), M.plain('#ffd200', 0.6)); sign.position.set(px, gy + 1.6, -2.62); g.add(sign);
        }
        const pts = []; for (let i = 0; i <= 40; i++) { const x = o.x0 + (o.x1 - o.x0) * i / 40; pts.push(new THREE.Vector3(x, this.race.wireY(o, x), 0)); }
        const wm = std({ color: srgb(0x30343a), roughness: 0.4, metalness: 0.8, emissive: srgb(0x000000) }); wm.userData.level = true;
        const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.025, 5), wm);
        g.add(wire);
        this.wireObjs.push({ wr, wire, wm });
      }
    }
    _winds(g) {
      const lv = this.lv;
      for (const wd of lv.winds || []) {
        const x = wd.x0, gy = lv.heightAt(x);
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3, 6), M.steel()); p.position.set(x, gy + 1.5, -2.6); g.add(p);
        const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.08, 1.1, 10, 1, true), mat('sock', () => std({ color: srgb(0xff7a1a), roughness: 0.8, side: THREE.DoubleSide })));
        sock.rotation.z = Math.PI / 2 + 0.3; sock.position.set(x - 0.55, gy + 2.85, -2.6); g.add(sock);
      }
    }

    // ---------------- cenário em blocos (criado perto da câmera, apagado depois) ----------------
    _updChunks(camX, budget) {
      const CH = VIS.chunk, o = this.x0;
      const c0 = Math.floor((camX - 60 - o) / CH), c1 = Math.floor((camX + (isTouch ? 85 : 110) - o) / CH);
      for (const [k, grp] of this.chunks) if (k < c0 - 1 || k > c1 + 1) { this._disposeGroup(grp); this.chunks.delete(k); }
      let built = 0;
      for (let k = c0; k <= c1; k++) if (!this.chunks.has(k) && built < (budget || 1)) {
        const grp = this._buildChunk(k);
        this.scene.add(grp); this.chunks.set(k, grp); built++;
      }
    }
    _grid(x0, x1, nx, zs, m, uvf, colors) {
      const nz = zs.length, pos = new Float32Array((nx + 1) * nz * 3), uv = new Float32Array((nx + 1) * nz * 2), idx = [];
      for (let j = 0; j < nz; j++) for (let i = 0; i <= nx; i++) {
        const X = lerp(x0, x1, i / nx), Z = zs[j], k = j * (nx + 1) + i;
        pos[k * 3] = X; pos[k * 3 + 1] = this.terrain(X, Z); pos[k * 3 + 2] = Z;
        const u = uvf(X, Z); uv[k * 2] = u[0]; uv[k * 2 + 1] = u[1];
      }
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
        if (zs[j + 1] > zs[j]) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      if (colors) {
        const col = new Float32Array(pos.length), sc = this.sc;
        for (let k = 0; k < pos.length / 3; k++) {
          const X = pos[k * 3], Z = pos[k * 3 + 2], a = fbm2(X * 0.03, Z * 0.03, 3), b = fbm2(X * 0.11 + 5, Z * 0.11, 2);
          const far = smooth(8, 120, -Z);
          col[k * 3] = (0.92 + a * 0.22 + b * 0.08) * (1 - far * 0.15); col[k * 3 + 1] = (0.94 + a * 0.12 - b * 0.05) * (1 - far * 0.1); col[k * 3 + 2] = 0.9 + a * 0.05;
          if (sc.lava) { const lv = smooth(0.3, 0.5, fbm2(X * 0.05, Z * 0.05, 2)) * smooth(6, 20, -Z); col[k * 3] += lv * 0.35; col[k * 3 + 1] += lv * 0.08; }
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
      g.setIndex(idx); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true;
      return mesh;
    }
    _buildChunk(ci) {
      const CH = VIS.chunk, x0 = this.x0 + ci * CH, x1 = x0 + CH, grp = new THREE.Group(), sc = this.sc, th = this.theme, lv = this.lv;
      const R = rng(ci * 7919 + 17 + this.sceneKey.length * 31);
      const TH = VIS.trackHalf;
      // pista: vértices nos mesmos pontos da física (1,5 m) e no meio deles
      const tz = []; for (let k = 0; k <= 8; k++) tz.push(-TH + k * TH * 2 / 8);
      grp.add(this._grid(x0, x1, Math.round(CH / 0.75), tz, this.MT.road, (X, Z) => [X / 16, Z / 4 + 0.5]));
      const back = [-TH, -2.4, -2.8, -3.3, -4, -5, -6.5, -8.5, -11, -15, -20, -27, -36, -48, -64, -85, -115, -155, -210];
      const front = [TH, 2.4, 2.8, 3.4, 4.2, 5.4, 7, 9.5, 13, 18, 26, 40];
      if (!sc.abyss || true) {
        grp.add(this._grid(x0, x1, Math.round(CH / 1.5), back, this.MT.ground, (X, Z) => [X / 6, Z / 6], true));
        grp.add(this._grid(x0, x1, Math.round(CH / 1.5), front, this.MT.ground, (X, Z) => [X / 6, Z / 6], true));
      }
      const inTunnel = (x) => (lv.tunnels || []).some(t => x > t.x0 - 1 && x < t.x1 + 1);
      const b = new Batch();
      // capim ao vento
      const gd = sc.grass * (isTouch ? 0.6 : 1);
      if (gd > 0) {
        const N = Math.round(900 * gd), gcol = new THREE.Color();
        for (let i = 0; i < N; i++) {
          const X = x0 + R() * CH, side = R() < 0.45 ? 1 : -1;
          const Z = side > 0 ? TH + 0.15 + Math.pow(R(), 1.4) * 6 : -(TH + 0.15 + Math.pow(R(), 2.1) * 40);
          if (R() > 0.55 + 0.45 * smooth(-0.3, 0.3, fbm2(X * 0.08, Z * 0.08, 2))) continue;
          const hgt = (side > 0 ? lerp(0.18, 0.45, R()) : lerp(0.4, 1.1, R())) * (0.75 + R() * 0.4);
          const tn = 0.8 + R() * 0.35, dr = R() * 0.15;
          b.add(GEO.tuft(), this.MT.blade[R() < 0.5 ? 0 : 1], X, this.terrain(X, Z) - 0.03, Z, R() * 6.28, hgt * (0.9 + R() * 0.5), hgt, hgt * (0.9 + R() * 0.5), gcol.clone().setRGB(tn + dr, tn, tn - dr));
        }
        for (let k = 0; k < 30 * gd; k++) { // capim no meio da pista, entre os sulcos
          const X = x0 + R() * CH, Z = (R() - 0.5) * 0.35;
          if (inTunnel(X) || (lv.surfaceAt && lv.surfaceAt(X) === 'asfalto')) continue;
          const hgt = 0.1 + R() * 0.14;
          b.add(GEO.tuft(), this.MT.blade[0], X, this.terrain(X, Z) - 0.02, Z, R() * 6.28, hgt * 1.4, hgt, hgt * 1.4);
        }
      }
      // pedrinhas na beira e na pista
      const stoneM = this.MT.rock;
      for (let k = 0; k < 40; k++) {
        const X = x0 + R() * CH, edge = R() < 0.65, Z = edge ? (R() < 0.5 ? 1 : -1) * (TH + 0.1 + R() * 1.6) : (R() - 0.5) * 3.6;
        if (!edge && Math.abs(Math.abs(Z) - 0.62) < 0.3) continue;
        const s = edge ? 0.05 + Math.pow(R(), 2) * 0.16 : 0.025 + R() * 0.04;
        b.add(GEO.stone(), stoneM, X, this.terrain(X, Z) + s * 0.2, Z, R() * 6, s * (1 + R()), s * 0.6, s * (1 + R() * 0.6), null, edge, R() * 3, R() * 3);
      }
      for (const kit of sc.props) this._kit(kit, b, grp, x0, x1, R, inTunnel);
      if (sc.lava) this._kit('embers', b, grp, x0, x1, R, inTunnel);
      b.finish(grp);
      return grp;
    }

    // ---------------- objetos de cenário por tipo ----------------
    _kit(kit, b, grp, x0, x1, R, inTunnel) {
      const sc = this.sc, th = this.theme, T = (x, z) => this.terrain(x, z), CH = x1 - x0;
      const pm = (k, fn) => mat(k + '|' + this.sceneKey, fn);
      const shadowNear = (z) => z > -16;
      switch (kit) {
        case 'araucaria': {
          const bark = pm('bark', () => std({ map: getT('bark').map, normalMap: getT('bark').normal, roughness: 0.95 }));
          const br = mat('branch', () => std({ color: srgb(0x4a3a2c), roughness: 0.95 }));
          const nd = mat('needles', () => std({ color: srgb(0x2a3f22), roughness: 0.9, flatShading: true }));
          const n = 5;
          for (let k = 0; k < n; k++) {
            const X = x0 + (k + R()) * CH / n, Z = -(14 + Math.pow(R(), 1.3) * 120), H = 8 + R() * 6 + Math.max(0, -Z - 40) * 0.04, y0 = T(X, Z) - 0.2;
            b.add(GEO.trunk(), bark, X, y0, Z, 0, H / 18, H, H / 18, null, shadowNear(Z));
            const TR = rng(Math.floor(X * 13 + Z * 7));
            for (let w = 0; w < 4; w++) {
              const t = w / 3, hy = y0 + H * lerp(0.68, 0.99, t), len = H * lerp(0.28, 0.1, t), nb = 6;
              for (let q = 0; q < nb; q++) {
                const az = q / nb * 6.28 + w * 0.7 + TR() * 0.4, ca = Math.cos(az), sa = Math.sin(az), el = 0.2 + t * 0.3;
                const dx = ca * Math.cos(el), dz = sa * Math.cos(el), dy = Math.sin(el);
                tmpV.set(dx, dy, dz); tmpQ.setFromUnitVectors(UP, tmpV); tmpE.setFromQuaternion(tmpQ);
                b.add(GEO.branch(), br, X, hy, Z, tmpE.y, 1 + H * 0.02, len, 1 + H * 0.02, null, false, tmpE.x, tmpE.z);
                const ex = X + dx * len, ey = hy + dy * len + len * 0.12, ez = Z + dz * len, s = H * 0.075 * (0.85 + TR() * 0.3);
                b.add(GEO.clump(), nd, ex, ey, ez, TR() * 6, s * 1.3, s, s * 1.3, null, shadowNear(Z));
                b.add(GEO.clump(), nd, X + dx * len * 0.55, hy + dy * len * 0.55, Z + dz * len * 0.55, TR() * 6, s * 0.9, s * 0.7, s * 0.9);
              }
            }
            b.add(GEO.clump(), nd, X, y0 + H, Z, 0, H * 0.1, H * 0.06, H * 0.1);
          }
          break;
        }
        case 'pine': {
          const bark = pm('bark', () => std({ map: getT('bark').map, normalMap: getT('bark').normal, roughness: 0.95 }));
          const nd = pm('pineNd', () => std({ color: srgb(sc.snow ? 0x2c4430 : 0x24402a), roughness: 0.9, flatShading: true }));
          const sn = mat('snowCap', () => std({ color: srgb(0xf4f8ff), roughness: 0.8, flatShading: true }));
          for (let k = 0; k < 7; k++) {
            const X = x0 + (k + R()) * CH / 7, Z = -(7 + Math.pow(R(), 1.2) * 110), H = 7 + R() * 8, y0 = T(X, Z) - 0.2;
            b.add(GEO.trunk(), bark, X, y0, Z, 0, H / 30, H * 0.4, H / 30, null, shadowNear(Z));
            for (let l = 0; l < 4; l++) { const r = H * (0.32 - l * 0.065), y = y0 + H * (0.22 + l * 0.19); b.add(GEO.cone(), nd, X, y, Z, R() * 6, r, H * 0.3, r, null, shadowNear(Z)); if (sc.snow) b.add(GEO.cone(), sn, X, y + H * 0.12, Z, R() * 6, r * 0.75, H * 0.19, r * 0.75); }
          }
          break;
        }
        case 'tree': case 'bigtree': {
          const big = kit === 'bigtree';
          const bark = pm('bark', () => std({ map: getT('bark').map, normalMap: getT('bark').normal, roughness: 0.95 }));
          const lf = pm('leaf' + big, () => std({ color: srgb(R3.mixHex(th.hill, big ? '#1f4a22' : '#3f6a30', 0.6)), roughness: 0.85, flatShading: true }));
          const n = big ? 9 : 5;
          for (let k = 0; k < n; k++) {
            const X = x0 + (k + R()) * CH / n, Z = -(big ? 11 + Math.pow(R(), 1.1) * 90 : 8 + Math.pow(R(), 1.3) * 100), H = big ? 11 + R() * 8 : 6 + R() * 4, y0 = T(X, Z) - 0.2;
            b.add(GEO.trunk(), bark, X, y0, Z, 0, H / (big ? 20 : 24), H * 0.75, H / (big ? 20 : 24), null, shadowNear(Z));
            for (let c = 0; c < (big ? 6 : 4); c++) {
              const s = H * (big ? 0.2 : 0.28) * (0.7 + R() * 0.5), a = R() * 6.28, r = H * 0.18 * R();
              b.add(GEO.crown(), lf, X + Math.cos(a) * r, y0 + H * (0.72 + R() * 0.25), Z + Math.sin(a) * r, R() * 6, s * 1.2, s * 0.8, s * 1.2, new THREE.Color().setRGB(0.8 + R() * 0.3, 0.85 + R() * 0.3, 0.8), shadowNear(Z));
            }
          }
          break;
        }
        case 'palm': {
          const trunkM = pm('palmT', () => std({ color: srgb(0x8a7458), map: getT('bark').map, roughness: 0.95 }));
          const fr = pm('frond', () => std({ color: srgb(0x3f7a2c), roughness: 0.8, side: THREE.DoubleSide }));
          const top = GEO.palm().userData.top;
          for (let k = 0; k < 4; k++) {
            const X = x0 + (k + R()) * CH / 4, Z = -(5 + Math.pow(R(), 1.4) * 40), s = 0.8 + R() * 0.6, ry = R() * 6.28, y0 = T(X, Z) - 0.1;
            b.add(GEO.palm(), trunkM, X, y0, Z, ry, s, s, s, null, shadowNear(Z));
            const tx = X + Math.cos(ry) * top[0] * s, tz = Z - Math.sin(ry) * top[0] * s, ty = y0 + top[1] * s;
            for (let f = 0; f < 8; f++) b.add(GEO.frond(), fr, tx, ty, tz, f / 8 * 6.28 + R() * 0.3, s * (0.8 + R() * 0.3), s, s, null, shadowNear(Z), 0, 0.1 + R() * 0.4);
          }
          break;
        }
        case 'cactus': {
          const cm = pm('cactus', () => std({ color: srgb(0x5a7a3a), roughness: 0.8 }));
          for (let k = 0; k < 4; k++) { const X = x0 + R() * CH, Z = -(4 + Math.pow(R(), 1.3) * 60), s = 0.7 + R() * 0.9; b.add(GEO.cactus(), cm, X, T(X, Z) - 0.1, Z, R() * 6, s, s * (0.8 + R() * 0.5), s, null, shadowNear(Z)); }
          if (R() < 0.6) { const X = x0 + R() * CH, Z = 3 + R() * 3, s = 0.5 + R() * 0.3; b.add(GEO.cactus(), cm, X, T(X, Z) - 0.1, Z, R() * 6, s, s, s, null, true); }
          break;
        }
        case 'deadtree': {
          const dm = pm('dead', () => std({ color: srgb(sc.night ? 0x2a2420 : 0x5a4a3a), roughness: 0.95 }));
          for (let k = 0; k < 3; k++) { const X = x0 + R() * CH, Z = -(5 + Math.pow(R(), 1.3) * 70), s = 0.9 + R() * 1.2; b.add(GEO.deadtree(), dm, X, T(X, Z) - 0.2, Z, R() * 6, s, s, s, null, shadowNear(Z)); }
          break;
        }
        case 'cane': {
          const cm = pm('cane', () => windy(std({ map: R3.bladeTex(31, '#8aae3a', 0.1), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 }), 0.6));
          for (let k = 0; k < (isTouch ? 260 : 420); k++) { const X = x0 + R() * CH, Z = -(3 + R() * 45); if (Math.abs(((Z % 1.6) + 1.6) % 1.6 - 0.8) > 0.5) continue; const h = 2.2 + R() * 1.2; b.add(GEO.tuft(), cm, X, T(X, Z) - 0.05, Z, R() * 6, h * 0.5, h, h * 0.5); }
          break;
        }
        case 'reeds': {
          const cm = pm('reed', () => windy(std({ map: R3.bladeTex(41, '#6a8a3a', 0.3), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 }), 0.8));
          for (let k = 0; k < 80; k++) { const X = x0 + R() * CH, Z = -(3 + Math.pow(R(), 1.5) * 25), h = 1 + R() * 0.8; b.add(GEO.tuft(), cm, X, T(X, Z) - 0.05, Z, R() * 6, h * 0.6, h, h * 0.6); }
          // poças de água parada
          const wm = mat('swamp', () => std({ color: srgb(0x2a3a2a), roughness: 0.05, envMapIntensity: 1.2 }));
          for (let k = 0; k < 2; k++) { const X = x0 + R() * CH, Z = -(6 + R() * 25), s = 2 + R() * 4; b.add(GEO.disc(), wm, X, T(X, Z) + 0.06, Z, R() * 6, s * 1.6, 1, s); }
          break;
        }
        case 'fence': {
          const pmM = mat('oldpost', () => std({ color: srgb(0x8a7a66), map: getT('wood').map, normalMap: getT('wood').normal, roughness: 0.95 }));
          const posts = [];
          for (let X = Math.ceil(x0 / 3) * 3; X < x1; X += 3) {
            const Z = -4.6 + noise1(X * 0.1) * 0.08, y = T(X, Z);
            b.add(GEO.post(), pmM, X, y - 0.05, Z, 0, 1, 1 + hash1(X) * 0.1, 1, null, true, noise1(X * 0.7 + 3) * 0.06, noise1(X * 0.5) * 0.05);
            posts.push([X, y, Z]);
          }
          const nx = Math.ceil(x1 / 3) * 3; posts.push([nx, T(nx, -4.6), -4.6]);
          const wires = [];
          for (const hy of [0.45, 0.8, 1.15]) for (let k = 0; k < posts.length - 1; k++) {
            const a = posts[k], c = posts[k + 1];
            for (let s = 0; s < 3; s++) { const t0 = s / 3, t1 = (s + 1) / 3, sag = (t) => -Math.sin(t * Math.PI) * 0.04; wires.push(lerp(a[0], c[0], t0), lerp(a[1], c[1], t0) + hy + sag(t0), lerp(a[2], c[2], t0), lerp(a[0], c[0], t1), lerp(a[1], c[1], t1) + hy + sag(t1), lerp(a[2], c[2], t1)); }
          }
          const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
          grp.add(new THREE.LineSegments(wg, mat('wireLine', () => new THREE.LineBasicMaterial({ color: srgb(0x2a2a2a) }))));
          break;
        }
        case 'poles': case 'lamps': {
          const P = kit === 'lamps' ? 24 : 42, Z = kit === 'lamps' ? -3.3 : -8.5, pmM = kit === 'lamps' ? M.plain('#5a5f66', 0.5, 0.7) : mat('oldpost', () => std({ color: srgb(0x8a7a66), map: getT('wood').map, roughness: 0.95 }));
          const wires = [];
          for (let i = Math.ceil(x0 / P); i * P < x1; i++) {
            const X = i * P, y = T(X, Z);
            b.add(kit === 'lamps' ? GEO.lamp() : GEO.pole(), pmM, X, y - 0.3, Z, 0, 1, 1, 1, null, true, 0, noise1(i * 3.1) * 0.02);
            if (kit === 'lamps') { b.add(GEO.box(), M.glow('#fff2c0'), X, y + 6.55, Z + 1.5, 0, 0.26, 0.04, 0.4); continue; }
            const nX = X + P, nY = T(nX, Z);
            for (const dz of [-0.8, 0, 0.8]) for (let s = 0; s < 12; s++) { const t0 = s / 12, t1 = (s + 1) / 12, sag = (t) => -4 * t * (1 - t) * 1.1, hy = dz === 0 ? 9.2 : 8.6; wires.push(lerp(X, nX, t0), lerp(y, nY, t0) + hy + sag(t0), Z + dz, lerp(X, nX, t1), lerp(y, nY, t1) + hy + sag(t1), Z + dz); }
          }
          if (wires.length) { const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); grp.add(new THREE.LineSegments(wg, mat('wireLine', () => new THREE.LineBasicMaterial({ color: srgb(0x2a2a2a) })))); }
          break;
        }
        case 'wreck': {
          const cols = ['#7a3a2a', '#3a5a7a', '#8a8a80', '#5a6a3a', '#a08a50'];
          for (let k = 0; k < 4; k++) {
            const X = x0 + R() * CH, Z = -(4.5 + Math.pow(R(), 1.2) * 40), s = 0.9 + R() * 0.3, stack = R() < 0.3 ? 2 : 1;
            for (let q = 0; q < stack; q++) {
              const m = pm('wreck' + (k + q) % 5, () => std({ color: srgb(cols[(k + q) % 5]), map: R3.designTex(GR.PARTS.design[0]), roughness: 0.75, metalness: 0.4, normalMap: getT('metal').normal }));
              b.add(GEO.wreck(), m, X + q * 0.3, T(X, Z) + 0.55 + q * 1.25, Z, R() * 0.6 - 0.3 + (R() < 0.5 ? Math.PI : 0), s, s, s, null, shadowNear(Z), (R() - 0.5) * 0.15, (R() - 0.5) * 0.15);
            }
          }
          break;
        }
        case 'tirepile': {
          const tm = M.rubber();
          for (let k = 0; k < 3; k++) { const X = x0 + R() * CH, Z = -(4 + R() * 30), n = 2 + Math.floor(R() * 4); for (let q = 0; q < n; q++) b.add(GEO.tire(), tm, X + (R() - 0.5) * 0.1, T(X, Z) + 0.15 + q * 0.3, Z, R() * 6, 1, 1, 1, null, shadowNear(Z), (R() - 0.5) * 0.15, (R() - 0.5) * 0.15); }
          break;
        }
        case 'barrels': {
          const cs = ['#2d6cb3', '#c0281a', '#3a7a3a', '#8a8a80'];
          for (let k = 0; k < 4; k++) { const X = x0 + R() * CH, Z = -(3.5 + R() * 20), tip = R() < 0.3; b.add(GEO.barrel(), M.plain(cs[k % 4], 0.55, 0.5), X, T(X, Z) + (tip ? 0.3 : 0), Z, R() * 6, 1, 1, 1, null, shadowNear(Z), tip ? Math.PI / 2 : 0, 0); }
          break;
        }
        case 'sheetfence': { // cerca de chapas de zinco velhas, com falhas
          const sm = mat('zinc', () => std({ color: srgb(0x8a8a86), map: getT('metal').map, normalMap: getT('metal').normal, roughness: 0.55, metalness: 0.35 }));
          const rust = M.rust();
          for (let X = Math.ceil(x0 / 2) * 2; X < x1; X += 2) {
            if (hash1(X * 1.7) < 0.3) continue;
            const Z = -5.6, y = T(X, Z), rs = hash1(X * 3) < 0.35;
            b.add(GEO.sheet(), rs ? rust : sm, X, y - 0.1, Z, (hash1(X) - 0.5) * 0.12, 1, 0.75 + hash1(X + 1) * 0.3, 1, new THREE.Color().setRGB(0.75 + hash1(X * 5) * 0.3, 0.75 + hash1(X * 5) * 0.25, 0.75 + hash1(X * 7) * 0.2), true, 0, (hash1(X * 7) - 0.5) * 0.1);
          }
          break;
        }
        case 'trash': {
          const tm = pm('trash', () => std({ vertexColors: false, color: srgb(0x6a6250), roughness: 0.95, map: R3.designTex(GR.PARTS.design.find(d => d.id === 'camuflado') || GR.PARTS.design[0]) }));
          for (let k = 0; k < 4; k++) { const X = x0 + R() * CH, Z = -(6 + R() * 40), s = 2 + R() * 4; b.add(GEO.stone(), tm, X, T(X, Z) - s * 0.2, Z, R() * 6, s * 1.5, s * 0.6, s, new THREE.Color().setRGB(0.7 + R() * 0.5, 0.7 + R() * 0.4, 0.7 + R() * 0.3), shadowNear(Z)); }
          break;
        }
        case 'house': {
          const walls = ['#d8b090', '#c8705a', '#e0d0a0', '#8ab0c8', '#b8c890', '#e8e0d0', '#b06040'];
          const brick = mat('houseBrick', () => std({ color: srgb(0xc87a58), map: getT('brick').map, normalMap: getT('brick').normal, roughness: 0.95 }));
          for (let k = 0; k < 9; k++) {
            const X = x0 + R() * CH, Z = -(5 + Math.pow(R(), 1.1) * 45), w = 1.6 + R() * 1.6, h = 1.4 + R() * 1.2, y = T(X, Z);
            const m = R() < 0.35 ? brick : M.plain(walls[k % walls.length], 0.9);
            for (let f = 0; f < (R() < 0.4 ? 2 : 1); f++) b.add(GEO.house(), m, X, y + h * 0.5 + f * h * 1.0, Z, 0, w / 2, h / 2, w / 2, null, shadowNear(Z));
            b.add(GEO.box(), M.dark(), X + w * 0.2, y + h * 0.35, Z + w / 2 + 0.01, 0, w * 0.22, h * 0.25, 0.02); // janela
            if (R() < 0.5) b.add(GEO.barrel(), M.plain('#2a6ab8', 0.5), X - w * 0.2, y + h * 1.2, Z, 0, 0.8, 0.7, 0.8); // caixa d'água
          }
          break;
        }
        case 'building': {
          const win = mat('windows', () => {
            const c = R3.mkCanvas(128, 256), x = c.getContext('2d');
            x.fillStyle = '#8a8a8e'; x.fillRect(0, 0, 128, 256);
            for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { x.fillStyle = Math.random() < 0.3 ? '#e8d890' : '#2a3442'; x.fillRect(8 + i * 30, 8 + j * 31, 20, 20); }
            const t = R3.tex(c, true, 1, 1);
            return std({ map: t, roughness: 0.6, metalness: 0.2, emissiveMap: t, emissive: srgb(sc.night ? 0x886644 : 0x000000) });
          });
          const sw = mat('sidewalk', () => std({ color: srgb(0x9a9a96), map: getT('concrete').map, roughness: 0.95 }));
          b.add(GEO.box(), sw, (x0 + x1) / 2, T((x0 + x1) / 2, -3) - 0.2, -3.6, 0, CH, 0.35, 2.4);
          for (let k = 0; k < 6; k++) {
            const X = x0 + (k + R() * 0.5) * CH / 6, Z = -(9 + R() * 30), w = 5 + R() * 6, h = 8 + R() * 26;
            b.add(GEO.box(), win, X, T(X, Z) - 1, Z, 0, w, h, 6 + R() * 4, new THREE.Color().setRGB(0.75 + R() * 0.4, 0.75 + R() * 0.3, 0.75 + R() * 0.35), shadowNear(Z));
          }
          break;
        }
        case 'tower': {
          const tm = mat('towerC', () => std({ color: srgb(0xb0aca4), map: getT('concrete').map, roughness: 0.95 }));
          if (R() < 0.5) { const X = x0 + R() * CH, Z = -(50 + R() * 80), s = 12 + R() * 8; b.add(GEO.tower(), tm, X, T(X, Z) - 1, Z, 0, s, s, s); }
          if (R() < 0.6) { const X = x0 + R() * CH, Z = -(25 + R() * 50); b.add(GEO.chimney(), M.plain('#8a5a4a', 0.9), X, T(X, Z) - 1, Z, 0, 1, 1.5 + R(), 1); }
          break;
        }
        case 'boulder': {
          const rm = this.MT.rock;
          for (let k = 0; k < 5; k++) { const X = x0 + R() * CH, Z = -(3.4 + Math.pow(R(), 1.2) * 60), s = 0.5 + Math.pow(R(), 2) * 4; b.add(GEO.stone(), rm, X, T(X, Z) + s * 0.1, Z, R() * 6, s * (1 + R() * 0.6), s * (0.6 + R() * 0.4), s, null, shadowNear(Z)); }
          if (R() < 0.5) { const X = x0 + R() * CH, Z = 3 + R() * 4, s = 0.3 + R() * 0.5; b.add(GEO.stone(), rm, X, T(X, Z), Z, R() * 6, s * 1.3, s * 0.7, s, null, true); }
          break;
        }
        case 'mesa': {
          const rm = this.MT.rock;
          if (R() < 0.7) { const X = x0 + R() * CH, Z = -(30 + R() * 90), s = 8 + R() * 14; b.add(GEO.mesa(), rm, X, T(X, Z) - 1, Z, R() * 6, s, s * (0.6 + R() * 0.8), s * 0.8); }
          break;
        }
        case 'ice': {
          const im = mat('iceChunk', () => std({ color: srgb(0xbfe6ff), roughness: 0.08, metalness: 0, transparent: true, opacity: 0.85, envMapIntensity: 1.5, flatShading: true }));
          for (let k = 0; k < 5; k++) { const X = x0 + R() * CH, Z = -(4 + Math.pow(R(), 1.2) * 50), s = 0.6 + Math.pow(R(), 2) * 4; b.add(GEO.ice(), im, X, T(X, Z) + s * 0.3, Z, R() * 6, s, s, s * (0.7 + R() * 0.5), null, false, R() * 0.4, R() * 0.4); }
          break;
        }
        case 'lava': {
          const lm = mat('lava', () => new THREE.MeshBasicMaterial({ color: srgb(0xff5a10), toneMapped: false }));
          for (let k = 0; k < 3; k++) { const X = x0 + R() * CH, Z = -(22 + R() * 60), s = 1.5 + R() * 3; if (Math.abs(T(X + s, Z) - T(X - s, Z)) > 0.6) continue; b.add(GEO.disc(), lm, X, T(X, Z) + 0.1, Z, R() * 6, s * 1.6, 1, s); }
          break;
        }
        case 'spike': {
          const sm = pm('spike', () => std({ color: srgb(th.rock), roughness: 0.7, flatShading: true }));
          for (let k = 0; k < 5; k++) { const X = x0 + R() * CH, Z = -(4 + R() * 50), s = 0.6 + R() * 1.6; b.add(GEO.cone(), sm, X, T(X, Z) - 0.2, Z, R() * 6, s * 0.5, s * (2 + R() * 3), s * 0.5, null, shadowNear(Z), (R() - 0.5) * 0.3, (R() - 0.5) * 0.3); }
          break;
        }
        case 'umbrella': {
          const cs = ['#e63946', '#f4d03f', '#3a86ff', '#2ecc71'];
          if (R() < 0.5) { const X = x0 + R() * CH, Z = -(4 + R() * 8); b.add(GEO.umbrella(), M.plain(cs[Math.floor(R() * 4)], 0.7), X, T(X, Z) - 0.1, Z, 0, 1, 1, 1, null, true, 0, (R() - 0.5) * 0.2); }
          break;
        }
        case 'embers': this._embers = true; break;
        case 'float': break;
      }
    }

    // ---------------- carro ----------------
    _buildCar() {
      const race = this.race, d = race.stats.design, car = race.car;
      if (this.carGrp) this._disposeGroup(this.carGrp);
      const grp = this.carGrp = new THREE.Group();
      this.scene.add(grp);
      this.blockObjs = new Map();
      const cols = car.cols, rows = car.rows;
      for (const b of race.blocks) {
        const list = R3.partModel(b.cat, b.part, d);
        const o = new THREE.Group();
        // junta por material (menos chamadas de desenho)
        const byMat = new Map();
        for (const [geo, m] of list) { if (!byMat.has(m)) byMat.set(m, []); byMat.get(m).push(geo); }
        for (const [m, geos] of byMat) {
          let geo = geos.length > 1 ? mergeGeos(geos) : geos[0].clone();
          if (m.userData.carUV) { // pintura corrida pela lateral do carro
            const p = geo.attributes.position, uv = geo.attributes.uv;
            for (let i = 0; i < p.count; i++) uv.setXY(i, (b.c + 0.5 + p.getX(i) / CELL) / cols, (rows - b.r - 0.5 + p.getY(i) / CELL) / rows);
          }
          const mesh = new THREE.Mesh(geo, m);
          mesh.castShadow = true; mesh.receiveShadow = true;
          mesh.userData.base = m;
          o.add(mesh);
        }
        // parafuso frouxo: pontinho que pisca
        const bolt = new THREE.Mesh(pg('bolt', () => new THREE.SphereGeometry(0.035, 6, 4)), M.glow('#ffd200'));
        bolt.position.set(0.17, 0.17, DEPTH / 2 + 0.02); bolt.visible = false; o.add(bolt);
        o.userData = { bolt, stage: -1, mud: -1, jit: [(hash1(b.c * 7 + b.r) - 0.5), (hash1(b.c + b.r * 13) - 0.5)] };
        grp.add(o);
        this.blockObjs.set(b, o);
      }
      this.wheelObjs = new Map();
      for (const wh of race.wheels) {
        const wm = R3.wheelModel(wh.part), o = new THREE.Group();
        const zOff = DEPTH / 2 + wm.w / 2 + 0.03;
        for (const s of [1, -1]) {
          const side = new THREE.Group(); side.position.z = s * zOff;
          const byMat = new Map();
          for (const [geo, m] of wm.list) { if (!byMat.has(m)) byMat.set(m, []); byMat.get(m).push(geo); }
          for (const [m, geos] of byMat) { const mesh = new THREE.Mesh(geos.length > 1 ? mergeGeos(geos) : geos[0].clone(), m); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.base = m; side.add(mesh); }
          o.add(side);
        }
        // amortecedor: haste do chassi até o cubo (dos dois lados)
        const struts = [];
        for (const s of [1, -1]) {
          const st = new THREE.Mesh(pg('strut', () => { const g = new THREE.CylinderGeometry(0.035, 0.035, 1, 6); g.translate(0, 0.5, 0); return g; }), M.plain('#3a3a3a', 0.5, 0.6));
          const sp = new THREE.Mesh(pg('spring', () => { const pts = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 12; pts.push(new THREE.Vector3(Math.cos(a) * 0.06, 0.15 + i / 60 * 0.6, Math.sin(a) * 0.06)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.012, 4); }), M.plain('#d8b020', 0.4, 0.6));
          st.userData.z = s * (DEPTH / 2 - 0.06); sp.userData.z = st.userData.z;
          st.castShadow = true; grp.add(st, sp); struts.push(st, sp);
        }
        o.userData = { struts, stage: -1, mud: -1 };
        grp.add(o);
        this.wheelObjs.set(wh, o);
      }
      // escapamento do motor mais atrás
      this.exhaust = null;
      if (race.engines.length && EXHAUST[race.engines.reduce((a, b) => (b.x < a.x ? b : a)).part.style]) {
        const e = race.engines.reduce((a, b) => (b.x < a.x ? b : a));
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.32, 8), M.chrome());
        pipe.rotation.z = Math.PI / 2; this.blockObjs.get(e).add(pipe); pipe.position.set(-0.27, -0.15, -DEPTH * 0.3);
      }
      // chamas (foguetes e turbina)
      this.flames = [];
      const flameMat = mat('flame', flameMatFn);
      const flameCore = mat('flameCore', () => new THREE.MeshBasicMaterial({ color: srgb(0xfff4c0), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      for (const b of race.blocks) {
        const isRocket = b.cat === 'acessorios' && b.part.thrust, isJet = b.cat === 'motor' && b.part.style === 'jet';
        if (!isRocket && !isJet) continue;
        const f = new THREE.Group();
        const outer = new THREE.Mesh(flameGeo(), flameMat), core = new THREE.Mesh(flameGeo(), flameCore); core.scale.set(0.6, 0.5, 0.5);
        f.add(outer, core); f.position.set(-0.27, 0, 0); f.visible = false;
        this.blockObjs.get(b).add(f);
        this.flames.push({ b, f, jet: isJet });
      }
      this._debrisN = -1;
    }
    // material com sujeira/estrago (clone guardado por estágio)
    _variant(base, stage, mud) {
      if (!stage && !mud) return base;
      base.userData.vars = base.userData.vars || {};
      const k = stage + '|' + mud;
      let m = base.userData.vars[k];
      if (!m) {
        m = base.clone();
        if (m.color) {
          m.color = base.color.clone().multiplyScalar(1 - stage * 0.2);
          if (mud) m.color.lerp(srgb(0x4a3520), mud * 0.22);
          m.roughness = Math.min(1, (base.roughness || 0.5) + stage * 0.15 + mud * 0.12);
        }
        base.userData.vars[k] = m;
      }
      return m;
    }

    _updCar(dt) {
      const race = this.race, ch = race.chassis, t = race.t;
      if (race.debris.length !== this._debrisN) {
        this._debrisN = race.debris.length;
        this.debrisOf = new Map();
        for (const dbr of race.debris) for (const b of dbr.blocks) this.debrisOf.set(b, dbr.body);
      }
      const cp = ch.getPosition(), ca = ch.getAngle(), cc = Math.cos(ca), cs = Math.sin(ca);
      for (const [b, o] of this.blockObjs) {
        if (!b.alive) { o.visible = false; continue; }
        const body = b.attached ? ch : this.debrisOf.get(b);
        if (!body) { o.visible = false; continue; }
        o.visible = true;
        const p = body === ch ? cp : body.getPosition(), a = body === ch ? ca : body.getAngle(), c = body === ch ? cc : Math.cos(a), s = body === ch ? cs : Math.sin(a);
        let jx = 0, jy = 0;
        if (b.attached && b.vib > 0.05) { const k = b.vib * 0.035; jx = (Math.random() - 0.5) * 2 * k; jy = (Math.random() - 0.5) * 2 * k; }
        const stage = b.hp / b.maxHp > 0.66 ? 0 : b.hp / b.maxHp > 0.33 ? 1 : 2;
        const lx = b.x + jx + (stage === 2 ? o.userData.jit[0] * 0.03 : 0), ly = b.y + jy + (stage === 2 ? o.userData.jit[1] * 0.03 : 0);
        o.position.set(p.x + c * lx - s * ly, p.y + s * lx + c * ly, 0);
        o.rotation.z = a + (stage ? o.userData.jit[0] * 0.05 * stage : 0);
        const mud = Math.min(3, Math.ceil((b._mud || 0) * 3 - 0.2));
        if (stage !== o.userData.stage || mud !== o.userData.mud) {
          o.userData.stage = stage; o.userData.mud = mud;
          for (const mesh of o.children) if (mesh.isMesh && mesh.userData.base) mesh.material = this._variant(mesh.userData.base, stage, Math.max(0, mud));
        }
        const bolt = o.userData.bolt;
        bolt.visible = b.attached && b.loose > 0.5 && Math.floor(performance.now() / 180 + b.c) % 2 === 0;
        if (bolt.visible) bolt.material = M.glow(b.loose > 0.9 ? '#ff3b30' : '#ffd200');
      }
      for (const [wh, o] of this.wheelObjs) {
        const bp = wh.body.getPosition();
        const wb = wh.attached && wh.vib > 0.1 ? Math.sin(t * 40 + wh.c) * wh.vib * 0.06 : 0;
        o.position.set(bp.x + wb, bp.y, 0);
        o.rotation.z = wh.body.getAngle();
        const stage = wh.alive ? (wh.hp / wh.maxHp > 0.5 ? 0 : 1) : 2, mud = Math.min(3, Math.ceil((wh._mud || 0) * 3 - 0.2));
        if (stage !== o.userData.stage || mud !== o.userData.mud) {
          o.userData.stage = stage; o.userData.mud = mud;
          o.traverse(m => { if (m.isMesh && m.userData.base) m.material = this._variant(m.userData.base, stage, Math.max(0, mud)); });
          o.scale.set(1, stage === 2 ? 0.88 : 1, 1); // pneu furado
        }
        // amortecedores
        const show = wh.attached;
        let ax = 0, ay = 0;
        if (show) { const lx = wh.x, ly = wh.y + 0.2; ax = cp.x + cc * lx - cs * ly; ay = cp.y + cs * lx + cc * ly; }
        const dx = ax - bp.x, dy = ay - bp.y, L = Math.hypot(dx, dy);
        for (const st of o.userData.struts) {
          st.visible = show && L > 0.05;
          if (!st.visible) continue;
          st.position.set(bp.x, bp.y, st.userData.z);
          tmpV.set(dx / L, dy / L, 0); st.quaternion.setFromUnitVectors(UP, tmpV);
          st.scale.set(1, st.geometry === PG.spring ? L / 0.9 : L, 1);
        }
      }
      // chamas
      const gas = race.input.gas && race.state === 'running';
      for (const fl of this.flames) {
        const on = fl.b.alive && fl.b.attached && (fl.jet ? gas : race.turboOn);
        fl.f.visible = on;
        if (on) { const k = (fl.jet ? 0.5 : 0.8) + Math.random() * 0.35; fl.f.scale.set(k, 1 + Math.random() * 0.3, 1 + Math.random() * 0.3); }
      }
    }

    // ---------------- obstáculos ----------------
    _obsMesh(kind, e, ud) {
      const o = ud && ud.o, th = this.theme, grp = new THREE.Group();
      const addM = (geo, m, x, y, z) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x || 0, y || 0, z || 0); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.base = m; grp.add(mesh); return mesh; };
      switch (kind) {
        case 'pedra': addM(R3.rockGeo(o.verts, 1.4 + o.size * 1.6, (o.seed || 1) % 97), this.MT.rock); break;
        case 'barreira': {
          const m = mat('barrier', () => { const t = getT('barrier'); const mm = std({ map: t.map, normalMap: t.normal, roughness: 0.9 }); return mm; });
          const g = R3.extrudePoly(o.verts, 3.4, 0.03);
          const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) / 1.2, p.getY(i) / (o.h || 1));
          addM(g, m);
          break;
        }
        case 'rampa': {
          const g = R3.extrudePoly(o.verts, 2.6, 0.02);
          const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 1.2, p.getZ(i) / 0.6 + p.getY(i));
          addM(g, M.wood('#b07a40'));
          for (const zz of [-1.32, 1.32]) { const f = R3.extrudePoly(o.verts, 0.06); addM(f, M.plain('#5a5f66', 0.4, 0.8), 0, 0.01, zz); }
          break;
        }
        case 'cerca': {
          const wm = M.wood('#e8e0cc');
          for (let i = 0; i < 7; i++) addM(new THREE.BoxGeometry(0.1, o.h, 0.16), wm, 0, o.h / 2, -1.5 + i * 0.5);
          for (const yy of [0.3, 0.75]) addM(new THREE.BoxGeometry(0.05, 0.08, 3.3), wm, 0.07, o.h * yy, 0);
          break;
        }
        case 'caixa': {
          const s = e.w, wm = M.wood('#c58a3e');
          addM(roundBox(s, s, s, 0.02), wm);
          const bm = M.wood('#8a5a28');
          for (const zz of [s / 2 + 0.01, -s / 2 - 0.01]) { const br = addM(new THREE.BoxGeometry(s * 1.3, 0.08, 0.03), bm, 0, 0, zz); br.rotation.z = 0.785; for (const yy of [s / 2 - 0.05, -s / 2 + 0.05]) addM(new THREE.BoxGeometry(s, 0.08, 0.03), bm, 0, yy, zz); }
          break;
        }
        case 'pneu': { const g = R3.helpers.tireGeo(0.38, 0.32, 0.55).clone(); g.rotateX(-Math.PI / 2); addM(g, mat('tireStack', () => std({ color: srgb(0x2a2a2a), map: getT('tire', 0).map, normalMap: getT('tire', 0).normal, roughness: 0.9 }))); break; }
        case 'tambor': case 'barril': {
          const m = kind === 'barril' ? mat('hazardBarrel', () => std({ map: getT('hazard').map, roughness: 0.45, metalness: 0.4 })) : M.plain('#2d6cb3', 0.45, 0.5);
          const g = new THREE.CylinderGeometry(0.3, 0.3, 0.84, 16, 1); addM(g, m);
          for (const yy of [-0.2, 0.2]) addM(new THREE.TorusGeometry(0.3, 0.015, 4, 20), M.plain(kind === 'barril' ? '#8a1a10' : '#1a3f6b', 0.5, 0.6), 0, yy, 0).rotation.x = Math.PI / 2;
          addM(new THREE.CylinderGeometry(0.28, 0.28, 0.01, 16), M.dark(), 0, 0.425, 0);
          break;
        }
        case 'botijao': {
          const pts = [[0, -0.34], [0.2, -0.34], [0.22, -0.3], [0.22, 0.14], [0.2, 0.22], [0.12, 0.3], [0.06, 0.32], [0, 0.32]].map(p => new THREE.Vector2(p[0], p[1]));
          addM(new THREE.LatheGeometry(pts, 18), M.plain('#d8501a', 0.45, 0.4));
          addM(new THREE.TorusGeometry(0.1, 0.018, 6, 16), M.plain('#d8501a', 0.45, 0.4), 0, 0.36, 0);
          addM(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), M.steel(), 0, 0.34, 0);
          break;
        }
        case 'tijolo': addM(new THREE.BoxGeometry(0.5, 0.3, 1.0), mat('brickObs', () => std({ color: srgb(0xc06040), map: getT('brick').map, normalMap: getT('brick').normal, roughness: 0.95 }))); break;
        case 'tora': {
          const ring = mat('logEnd', () => {
            const c = R3.mkCanvas(128, 128), x = c.getContext('2d'); x.fillStyle = '#d2a56c'; x.fillRect(0, 0, 128, 128);
            for (let r = 60; r > 2; r -= 6) { x.strokeStyle = 'rgba(120,80,40,0.5)'; x.lineWidth = 2; x.beginPath(); x.arc(64, 64, r, 0, 7); x.stroke(); }
            return std({ map: R3.tex(c, true), roughness: 0.9 });
          });
          const bark = mat('bark|log', () => std({ map: getT('bark').map, normalMap: getT('bark').normal, roughness: 0.95 }));
          const g = new THREE.CylinderGeometry(e.r, e.r, 2.4, 14); g.rotateX(Math.PI / 2);
          const mesh = new THREE.Mesh(g, [bark, ring, ring]); mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
          break;
        }
        case 'canhao': {
          const olive = M.plain('#5a5a30', 0.7, 0.3);
          addM(roundBox(1.0, 0.8, 1.2, 0.05), olive, 0, 0.4, 0);
          for (const zz of [-0.62, 0.62]) for (let i = 0; i < 3; i++) addM(new THREE.BoxGeometry(0.12, 0.12, 0.02), M.plain('#ffd200', 0.6), -0.3 + i * 0.3, 0.55, zz);
          const piv = new THREE.Group(); piv.position.set(0, 0.95, 0); grp.add(piv);
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.9, 12), M.plain('#4a4f56', 0.4, 0.8)); bar.rotation.z = -Math.PI / 2; bar.position.x = 0.4; bar.castShadow = true; piv.add(bar);
          const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.08, 12), M.plain('#d62c1a', 0.5)); tip.rotation.z = -Math.PI / 2; tip.position.x = 0.85; piv.add(tip);
          const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, 6.29, 0, 1.6), olive); dome.position.y = 0.8; grp.add(dome);
          grp.userData.piv = piv;
          break;
        }
        case 'viga': {
          const L = o.len, om = M.plain('#d35400', 0.5, 0.4);
          addM(new THREE.BoxGeometry(L, 0.06, 0.32), om, 0, 0.17, 0); addM(new THREE.BoxGeometry(L, 0.06, 0.32), om, 0, -0.17, 0); addM(new THREE.BoxGeometry(L, 0.34, 0.06), om, 0, 0, 0);
          const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 40, 5), M.steel()); ch.position.y = 20.2; grp.add(ch);
          addM(new THREE.TorusGeometry(0.1, 0.02, 4, 10), M.steel(), 0, 0.3, 0);
          break;
        }
      }
      this.scene.add(grp);
      return grp;
    }
    _updObstacles() {
      const race = this.race, x0 = this.cam.x - 26, x1 = this.cam.x + 34, stamp = (this._stamp = (this._stamp || 0) + 1);
      const run = (e, kind, dyn) => {
        const p = e.body.getPosition();
        if (p.x < x0 || p.x > x1) return;
        let m = this.obsMeshes.get(e.body);
        const ud = e.body.getFixtureList() && e.body.getFixtureList().getUserData();
        if (!m) { m = this._obsMesh(kind, e, ud); this.obsMeshes.set(e.body, m); }
        m.userData.stamp = stamp; m.visible = true;
        m.position.set(p.x, p.y, 0); m.rotation.z = e.body.getAngle();
        if (kind === 'canhao' && ud && m.userData.piv) m.userData.piv.rotation.z = ud.aim - e.body.getAngle();
        const frac = ud && ud.maxHp ? Math.max(0, ud.hp / ud.maxHp) : 1, stage = frac > 0.75 ? 0 : frac > 0.4 ? 1 : 2;
        if (stage !== m.userData.stage && kind !== 'barril' && kind !== 'botijao') { m.userData.stage = stage; m.traverse(c => { if (c.isMesh && c.userData.base) c.material = this._variant(c.userData.base, stage, 0); }); }
      };
      for (const s of race.staticObs) run(s, s.o.type, false);
      for (const d of race.dynamicObs) run(d, d.type, true);
      for (const [body, m] of this.obsMeshes) if (m.userData.stamp !== stamp) {
        m.visible = false;
        if (!race.staticObs.some(s => s.body === body) && !race.dynamicObs.some(d => d.body === body)) { this._disposeGroup(m); this.obsMeshes.delete(body); }
      }
    }
    _airMesh(a) {
      const g = new THREE.Group();
      const add = (geo, m, x, y, z) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x || 0, y || 0, z || 0); mesh.castShadow = true; g.add(mesh); return mesh; };
      switch (a.type) {
        case 'balao': {
          const cols = ['#e63946', '#f4d03f', '#3a86ff', '#2ecc71'];
          add(new THREE.SphereGeometry(0.42, 18, 14), M.plain(cols[a.cor % 4], 0.25, 0.05)).scale.set(1, 1.15, 1);
          add(new THREE.ConeGeometry(0.06, 0.08, 8), M.plain(cols[a.cor % 4], 0.3), 0, -0.5, 0).rotation.x = Math.PI;
          add(new THREE.CylinderGeometry(0.006, 0.006, 0.9, 3), M.plain('#d9dee2'), 0, -0.98, 0);
          add(new THREE.BoxGeometry(0.2, 0.16, 0.16), M.plain('#c0392b', 0.6), 0, -1.48, 0);
          break;
        }
        case 'urubu': {
          const bk = M.plain('#1c1712', 0.8);
          add(new THREE.SphereGeometry(0.2, 10, 8), bk).scale.set(1.6, 0.8, 0.9);
          add(new THREE.SphereGeometry(0.09, 8, 6), M.plain('#d9a3a3', 0.7), -0.36, 0.06, 0);
          add(new THREE.ConeGeometry(0.03, 0.1, 5), M.plain('#e0c040', 0.5), -0.47, 0.04, 0).rotation.z = Math.PI / 2;
          add(new THREE.BoxGeometry(0.22, 0.03, 0.18), bk, 0.32, 0, 0);
          const wings = [];
          for (const s of [1, -1]) { const w = new THREE.Group(); w.position.z = s * 0.1; const wm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.75), bk); wm.position.z = s * 0.38; wm.castShadow = true; w.add(wm); g.add(w); wings.push([w, s]); }
          g.userData.wings = wings;
          break;
        }
        case 'missil': {
          add(new THREE.CylinderGeometry(0.07, 0.07, 0.55, 10), M.plain('#c9d1d9', 0.4, 0.6)).rotation.z = Math.PI / 2;
          add(new THREE.ConeGeometry(0.07, 0.18, 10), M.plain('#d62c1a', 0.4), 0.36, 0, 0).rotation.z = -Math.PI / 2;
          const f = new THREE.Mesh(flameGeo(), mat('flame', flameMatFn));
          f.position.x = -0.28; f.scale.set(0.6, 0.6, 0.6); g.add(f); g.userData.flame = f;
          break;
        }
        case 'drone': {
          add(roundBox(0.5, 0.14, 0.5, 0.04), M.plain('#3a3f44', 0.4, 0.6));
          const rot = [];
          for (const [xx, zz] of [[0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]]) {
            const arm = add(new THREE.BoxGeometry(0.64, 0.04, 0.05), M.plain('#5a5f66', 0.4, 0.6), xx / 2, 0, zz / 2); arm.rotation.y = Math.atan2(-zz, xx);
            const r = add(new THREE.BoxGeometry(0.4, 0.01, 0.04), M.plain('#c9d1d9', 0.3), xx, 0.08, zz); rot.push(r);
          }
          add(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 10), M.plain('#c0392b', 0.5), 0, -0.2, 0);
          const led = add(new THREE.SphereGeometry(0.035, 6, 4), M.glow('#ff3030'), 0, 0.1, 0.25);
          g.userData.rot = rot; g.userData.led = led;
          break;
        }
      }
      this.scene.add(g);
      return g;
    }
    _updAir(dt) {
      const race = this.race, t = race.t, x0 = this.cam.x - 26, x1 = this.cam.x + 46;
      const seen = new Set();
      for (const a of race.airObs) {
        if (a.dead) continue;
        const p = a.body.getPosition();
        if (p.x < x0 || p.x > x1) continue;
        let m = this.airMeshes.get(a);
        if (!m) { m = this._airMesh(a); this.airMeshes.set(a, m); }
        seen.add(a);
        m.position.set(p.x, p.y, 0);
        if (a.type === 'urubu') { const fl = Math.sin(t * 9 + a.ph * 3) * 0.7; for (const [w, s] of m.userData.wings) w.rotation.x = s * fl; m.rotation.z = Math.sin(t * 2 + a.ph) * 0.1; }
        if (a.type === 'missil') { m.rotation.z = a.ang; this.spawn(p.x - Math.cos(a.ang) * 0.35, p.y - Math.sin(a.ang) * 0.35, 0, (Math.random() - 0.5) * 0.4, 0.3, 0, 0.9, 0.12, 0.25, 'rgba(160,160,160,0.6)', 0.5, false); this.spawn(p.x - Math.cos(a.ang) * 0.32, p.y - Math.sin(a.ang) * 0.32, 0, 0, 0, 0, 0.1, 0.18, 0, '#ffb020', 0, false, true); }
        if (a.type === 'drone') { for (const r of m.userData.rot) r.rotation.y += dt * 60; m.userData.led.visible = Math.floor(t * 4) % 2 === 0; m.rotation.z = Math.sin(t * 1.7 + a.ph) * 0.06; }
        if (a.type === 'balao') m.rotation.z = Math.sin(t * 1.3 + a.ph) * 0.08;
      }
      for (const [a, m] of this.airMeshes) if (!seen.has(a)) { if (a.dead || !race.airObs.includes(a)) { this._disposeGroup(m); this.airMeshes.delete(a); } else m.visible = false; }
      for (const a of seen) this.airMeshes.get(a).visible = true;
      // fios: brilham quando dão choque
      for (const w of this.wireObjs) {
        const hot = race.zapT > 1.1 && w.wr.cd > 0;
        w.wm.emissive.setRGB(hot ? 0.4 : 0, hot ? 0.8 : 0, hot ? 1 : 0);
        const o = w.wr.o;
        if (o.x1 > x0 && o.x0 < x1 && (hot || Math.random() < 0.05)) { const x = o.x0 + Math.random() * (o.x1 - o.x0); this.spawn(x, race.wireY(o, x), 0, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5), 0.25, 0.06, 0, Math.random() < 0.5 ? '#9fe3ff' : '#ffffff', -6, false, true); }
      }
    }
    _updZones(t) {
      for (const { z, obj } of this.zoneObjs) {
        if (z.type === 'mina') { const u = obj.userData; u.body.visible = !z.dead; u.led.visible = !z.dead && Math.floor(t * 3) % 2 === 0; u.scorch.visible = z.dead; }
        if (z.type === 'mola') { const c = z.cd > 0.75 ? 0.6 : 1; obj.userData.springs.scale.y = c; obj.userData.top.position.y = 0.12 + 0.26 * c; }
      }
      // moedas girando
      const im = this.coinIM, coins = this.lv.coins, x0 = this.cam.x - 25, x1 = this.cam.x + 35;
      for (let i = 0; i < coins.length; i++) {
        const c = coins[i];
        if (c.taken || c.x < x0 || c.x > x1) tmpS.set(0, 0, 0); else tmpS.set(1, 1, 1);
        tmpQ.setFromAxisAngle(UP, t * 3 + c.x * 1.7);
        im.setMatrixAt(i, tmpM.compose(tmpP.set(c.x, c.y, 0), tmpQ, tmpS));
      }
      im.instanceMatrix.needsUpdate = true;
    }

    // ---------------- eventos da física -> efeitos ----------------
    handleEvents(race, events) {
      const th = race.level.def.theme;
      for (const e of events) {
        if (e.type === 'hit') {
          const col = { estrutura: '#ff7a4a', motor: '#ffb020', rodas: '#cccccc', vidro: '#9fe3ff', piloto: '#ff4a4a', acessorios: '#c9d1d9' }[e.part] || '#fff';
          this.popup(e.x, e.y + 0.6, '-' + e.dmg + ' ' + e.label, col);
          if (e.fast && (!this._fastT || race.t - this._fastT > 1)) { this._fastT = race.t; this.popup(e.x, e.y + 1.4, 'ALTA VELOCIDADE!', '#ff5050'); }
          this.emit(e.x, e.y, Math.min(16, 4 + e.dmg), { color: ['#ffd35a', '#fff3b0', '#ff9a1a'], speed: 6, life: 0.35, g: -12, add: true });
          if (e.part === 'vidro') this.emit(e.x, e.y, 10, { color: ['#bfefff', '#ffffff'], speed: 3, life: 0.8 });
          this.shake = Math.min(1, this.shake + e.dmg * FX.hitK);
        } else if (e.type === 'broken') {
          this.popup(e.x, e.y + 1, e.label + ' QUEBROU!', '#ff5050');
          const cols = { estrutura: ['#8a5a2a', '#5a5a5a', '#a0522d'], motor: ['#555', '#888', '#ffb020'], rodas: ['#222', '#555'], vidro: ['#bfefff', '#ffffff'], piloto: ['#2c5aa0', '#f2c12e'] }[e.part];
          this.emit(e.x, e.y, 18, { color: cols || '#888', speed: 5, life: 1.1, size: 2 });
          this.emit(e.x, e.y, 8, { color: 'rgba(90,90,90,0.7)', speed: 1.2, life: 1.2, size: 3, g: 1.5, grow: 2 });
          this.shake = Math.min(1, this.shake + 0.4);
        } else if (e.type === 'detach') {
          const p = race.chassis.getPosition();
          this.popup(p.x, p.y + 1.6, 'SOLTOU UM PEDAÇO!', '#ffd35a');
        } else if (e.type === 'smash') {
          const col = { pedra: [th.rock, '#5a5650'], barreira: ['#cfcbc3', '#d62c1a'], caixa: ['#c58a3e', '#7a5020'], pneus: ['#222', '#444'], tambor: ['#2d6cb3', '#1a3f6b'], tora: ['#d2a56c', '#6b4423'] }[e.obstacle] || '#888';
          this.emit(e.x, e.y, 26, { color: col, speed: 6, life: 1.1, size: 2 });
          this.emit(e.x, e.y, 10, { color: ['#ffd35a', '#ff7a1a'], speed: 4, life: 0.4, add: true });
          this.emit(e.x, e.y, 8, { color: 'rgba(200,190,170,0.6)', speed: 1.5, life: 1.0, size: 3, g: 1, grow: 3 });
          this.popup(e.x, e.y + 1, 'QUEBROU!', '#ffffff');
          this.shake = Math.min(1, this.shake + 0.45);
        } else if (e.type === 'explode') {
          this.emit(e.x, e.y, 50, { color: ['#ffd200', '#ff8a00', '#ff3b00', '#ffffff'], speed: e.radius * 3, life: 0.5, size: 3, g: -2, add: true, z: 2.5 });
          this.emit(e.x, e.y, 24, { color: ['rgba(60,50,45,0.8)', 'rgba(110,100,90,0.7)'], speed: e.radius, life: 1.8, size: 5, g: 1.5, grow: 5, z: 2.5 });
          this.emit(e.x, e.y, 16, { color: ['#3a2a20', '#5a4a3a'], speed: e.radius * 2.2, life: 1.2, size: 2 });
          this.rings.push({ x: e.x, y: e.y, r: 0, max: e.radius, life: 0.35 });
          this.popup(e.x, e.y + 1.5, 'BUUM!', '#ffd200');
          this.shake = 0.9;
          this.flash = 0.6;
        } else if (e.type === 'spark') {
          this.emit(e.x, e.y, e.n || 3, { color: ['#ffffff', '#ffe066', '#ffb020'], speed: 4, angle: Math.PI * 0.8, spread: 1.2, life: 0.25, size: 0.5, g: -14, add: true });
        } else if (e.type === 'loose') {
          this.popup(e.x, e.y + 0.8, e.label.toUpperCase() + ' FROUXO!', '#ffd200');
        } else if (e.type === 'fell') {
          this.popup(e.x, e.y + 1, 'CAIU: ' + e.label.toUpperCase() + '!', '#ff7a1a');
          this.emit(e.x, e.y, 10, { color: ['#ffe066', '#ffffff', '#8a8a8a'], speed: 4, life: 0.4, size: 1, g: -10 });
          this.shake = Math.min(1, this.shake + 0.4);
        } else if (e.type === 'zap') {
          this.emit(e.x, e.y, 30, { color: ['#9fe3ff', '#ffffff', '#ffe066'], speed: 6, life: 0.35, g: 0, add: true });
          this.popup(e.x, e.y + 1, 'CHOQUE! SEM TURBO', '#9fe3ff');
          this.shake = Math.min(1, this.shake + 0.5);
          this.flash = 0.4;
        } else if (e.type === 'fire') {
          this.emit(e.x, e.y, 12, { color: ['#ffd200', '#ffffff'], speed: 3, life: 0.4, size: 2, g: 1, add: true });
          this.emit(e.x, e.y, 6, { color: 'rgba(120,120,120,0.7)', speed: 1.5, life: 0.9, size: 3, g: 1, grow: 3 });
          this.popup(e.x, e.y + 1, 'FOGO!', '#ff7a1a');
        } else if (e.type === 'pop') {
          this.emit(e.x, e.y, 14, { color: ['#e63946', '#f4d03f', '#3a86ff', '#2ecc71'][e.cor % 4], speed: 4, life: 0.7, size: 2 });
        } else if (e.type === 'feathers') {
          this.emit(e.x, e.y, 20, { color: ['#1c1712', '#3a3330', '#5a5050'], speed: 3, life: 1.4, size: 2, g: -1.5 });
          this.popup(e.x, e.y + 0.8, 'URUBU!', '#ffffff');
          this.shake = Math.min(1, this.shake + 0.4);
        } else if (e.type === 'bounce') {
          this.emit(e.x, e.y + 0.3, 10, { color: ['#ffffff', '#e74c3c'], speed: 3, life: 0.4, angle: Math.PI / 2, spread: 1.6 });
          this.popup(e.x, e.y + 1.2, 'BOING!', '#ffffff');
        } else if (e.type === 'jump') {
          const p = race.chassis.getPosition();
          this.emit(p.x, p.y - 0.6, 12, { color: R3.shadeHex(th.ground, 0.35), speed: 2.5, life: 0.6, size: 2, angle: -Math.PI / 2, spread: 2.2, g: -4 });
        } else if (e.type === 'crack') {
          this.emit(e.x, e.y, 6, { color: '#cccccc', speed: 3, life: 0.4 });
        } else if (e.type === 'coin') {
          this.emit(e.x, e.y, 10, { color: ['#ffe066', '#ffffff', '#f5b700'], speed: 2.5, life: 0.5, g: 0, add: true });
          this.popup(e.x, e.y + 0.5, '+' + Math.round(10 * race.stats.coinMult), '#ffe066');
        } else if (e.type === 'lost' && race.pilot && !race.pilot.alive) {
          const p = race.chassis.getPosition();
          this.emit(p.x, p.y, 40, { color: ['#ff5a00', '#ffd200', '#555'], speed: 7, life: 1.2, size: 2 });
          this.shake = 0.8;
        }
      }
    }

    // fumaça do escapamento, motor estragado, poeira e lama das rodas (mesma lógica da versão 2D)
    _carFx(race, dt) {
      const ch = race.chassis, gas = race.input.gas && race.state === 'running', ang = ch.getAngle();
      for (const e of race.engines) {
        const f = e.hp / e.maxHp;
        if (f < 0.5 && Math.random() < (f < 0.25 ? 0.5 : 0.25)) {
          const wp = ch.getWorldPoint(planck.Vec2(e.x, e.y + 0.2));
          this.spawn(wp.x, wp.y, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.5, 0.6 + Math.random() * 0.4, 0, 1.6, 0.18, 0.45, f < 0.25 ? 'rgba(30,30,30,0.8)' : 'rgba(90,90,90,0.6)', 1.2);
        }
      }
      if (race.engines.length && (race.state === 'running' || race.state === 'won')) {
        const e = race.engines.reduce((a, b) => (b.x < a.x ? b : a)), ex = EXHAUST[e.part.style];
        if (ex) {
          const rpm = Math.min(1.2, race.engineRpm || 0);
          let burst = 0;
          if (gas && !this._gasWas) burst = 4;
          if (race.gear && this._gearWas && race.gear !== this._gearWas) burst = 3;
          this._gasWas = gas; this._gearWas = race.gear;
          this._exAcc += dt * (FX.exhIdle + (gas ? FX.exhGas * rpm : 0));
          let n = Math.floor(this._exAcc); this._exAcc -= n; n += burst;
          if (n) {
            const wp = ch.getWorldPoint(planck.Vec2(e.x - CELL * 0.6, e.y - CELL * 0.3)), v = ch.getLinearVelocity();
            const bx = -Math.cos(ang), by = -Math.sin(ang);
            for (let i = 0; i < n; i++) {
              const big = i >= n - burst, sp = 1 + Math.random() * 1.2 + (gas ? rpm : 0);
              this.spawn(wp.x, wp.y, -DEPTH * 0.3, v.x * 0.6 + bx * sp + (Math.random() - 0.5) * 0.5, v.y * 0.6 + by * sp + Math.random() * 0.4, -0.3 - Math.random() * 0.5,
                big ? 1.2 : 0.8 + rpm * 0.3, 0.06 + ex[1] * 0.04 * (big ? 1.4 : 1), ex[1] * 0.12, big && e.part.style !== 'steam' ? 'rgba(35,35,35,0.8)' : ex[0], ex[2] * 0.8);
            }
          }
        }
      }
      // rodas
      const th = race.level.def.theme, rain = race.level.def.scene === 'tempestade';
      const dustCol = [R3.shadeHex(th.ground, 0.35), R3.shadeHex(th.top, 0.1), R3.shadeHex(th.ground, 0.15)];
      const land = this._landDust; this._landDust = 0;
      for (const wh of race.liveWheels) {
        if (!wh.touching) continue;
        const bp = wh.body.getPosition(), v = wh.body.getLinearVelocity(), w = wh.body.getAngularVelocity();
        const slip = v.x + w * wh.radius, as = Math.abs(slip), speed = Math.abs(v.x), surf = wh.surface || 'terra';
        const zone = race.zones.find(z => !z.dead && bp.x >= z.x0 && bp.x <= z.x1 && (z.type === 'areia' || z.type === 'oleo'));
        const gx = bp.x, gy = bp.y - wh.radius * 0.9, back = slip < 0 ? -1 : 1;
        const zz = () => (Math.random() < 0.5 ? 1 : -1) * (DEPTH / 2 + 0.12) + (Math.random() - 0.5) * 0.15;
        if (surf === 'lama') {
          let n = Math.min(FX.dustMax, as * FX.dustPerSlip + speed * 0.12); n = Math.random() < n % 1 ? Math.ceil(n) : Math.floor(n);
          for (let i = 0; i < n * 2; i++) this.spawn(gx, gy + 0.1, zz(), back * (1.5 + as * 0.6) * Math.random() + v.x * 0.3, 1.5 + Math.random() * (2 + as * 0.5), (Math.random() - 0.5) * 1.2, 0.8, 0.07 + Math.random() * 0.05, 0, ['#4a3520', '#5e4428', '#3a2814'][i % 3], -12, true);
          const amt = dt * FX.mudRate * (0.3 + speed * 0.15 + as * 0.25);
          for (const b of race.blocks) { if (!b.alive || !b.attached) continue; const d = Math.hypot(b.x - wh.x, (b.y - wh.y) * 1.6); if (d < FX.mudReach) b._mud = Math.min(1, (b._mud || 0) + amt * (1 - d / FX.mudReach)); }
          wh._mud = Math.min(1, (wh._mud || 0) + amt * 2);
          continue;
        }
        const sand = zone && zone.type === 'areia';
        if (surf === 'asfalto' && !sand) {
          if (as > FX.tireSmokeSlip && Math.random() < 0.6) this.spawn(gx, gy + 0.1, zz(), back * 0.8 + v.x * 0.2, 0.4 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4, 1.0, 0.25, 0.5, 'rgba(225,225,225,0.45)', 0.8);
          continue;
        }
        let n = as > FX.dustSlip ? (as - FX.dustSlip) * FX.dustPerSlip : 0;
        if (Math.random() < speed * FX.dustRoll) n += 1;
        n = Math.min(FX.dustMax, n + land * 6);
        n = Math.random() < n % 1 ? Math.ceil(n) : Math.floor(n);
        const col = sand ? ['#e8cc88', '#d8b870', '#f0dca0'] : dustCol;
        for (let i = 0; i < n * 2; i++) {
          const heavy = i % 2 === 0;
          if (heavy) this.spawn(gx, gy, zz(), back * (1 + as * 0.5) * (0.5 + Math.random()) + v.x * 0.25, 1 + Math.random() * 2, (Math.random() - 0.5), 0.6, 0.035, 0, col[i % 3], -12, true);
          else this.spawn(gx, gy + 0.08, zz(), back * (0.5 + as * 0.25) * (0.5 + Math.random()) + v.x * 0.25, 0.3 + Math.random() * 0.7, (Math.random() - 0.3) * 0.8, 1.4 + Math.random(), 0.3 + Math.random() * 0.25, 0.9 + as * 0.1, this._dustRGBA(col[i % 3], Math.min(0.35, 0.12 + as * 0.03 + speed * 0.006)), 0.1);
        }
      }
      if (rain) for (const b of race.blocks) if (b._mud) b._mud = Math.max(0, b._mud - dt * FX.rainWash);
    }
    _dustRGBA(hex, a) { const c = parseCol(hex); return [c[0], c[1], c[2], a]; }

    // clima: chuva, neve, brasas, raios
    _weather(dt) {
      const sc = this.sc, cx = this.cam.x, cy = this.cam.y;
      if (sc.rain) for (let i = 0; i < 6; i++) this.spawn(cx - 8 + Math.random() * 28, cy + 9, (Math.random() - 0.6) * 14, -3, -18, 0, 0.8, 0.05, 0, 'rgba(190,200,220,0.5)', 0, false);
      if (sc.snow) for (let i = 0; i < 2; i++) this.spawn(cx - 10 + Math.random() * 30, cy + 9, (Math.random() - 0.6) * 16, -0.6, -1.2, 0, 7, 0.07, 0, 'rgba(255,255,255,0.9)', 0, false);
      if (sc.lava && Math.random() < 0.5) this.spawn(cx - 10 + Math.random() * 30, this.lv.heightAt(cx) - 1, -3 - Math.random() * 20, 0.3, 1.2 + Math.random(), 0, 4, 0.07, 0, '#ff8a20', 0.2, false, true);
      if (sc.space) return;
      if (sc.rain && Math.random() < dt * 0.15) this.flash = 1;
    }

    // ---------------- quadro ----------------
    draw(race, dt) {
      const gl = this.gl, lv = race.level, ch = race.chassis, cp = ch.getPosition(), cv = ch.getLinearVelocity();
      const t0 = performance.now();
      timeU.value = race.t;
      // câmera (mesma lógica do 2D: olha um pouco à frente)
      const tx = cp.x + clamp(2.5 + cv.x * 0.25, -2, 5), ty = cp.y + 1 + clamp(cv.y * 0.15, -2, 2);
      const k = 1 - Math.pow(0.02, dt);
      this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
      if (this._vy !== undefined && dt > 0) {
        const dec = Math.exp(-dt * 6);
        this._bump = this._bump * dec + Math.max(0, cv.y - this._vy);
        this._bumpUsed *= dec;
        const excess = Math.max(0, this._bump - FX.landMin), add = excess - this._bumpUsed;
        if (add > 0.05) { this.shake = Math.min(1, this.shake + add * FX.landK); this._landDust = Math.min(1, this._landDust + add * 0.12); this._bumpUsed = excess; }
      }
      this._vy = cv.y;
      this.shake = Math.max(0, Math.min(1, this.shake) - dt * FX.shakeDecay * (0.4 + this.shake));
      this._st = (this._st || 0) + dt;
      const tr = this.shake * this.shake * FX.shakeMaxM, st = this._st;
      const nx = Math.sin(st * 61) * 0.6 + Math.sin(st * 37.3 + 1.3) * 0.4, ny = Math.sin(st * 53.7 + 2.1) * 0.6 + Math.sin(st * 29.1) * 0.4;
      const cam = this.camera, asp = cam.aspect;
      const minW = 11, fitDist = minW / (2 * Math.tan(VIS.fov * Math.PI / 360) * asp);
      const dist = Math.max(VIS.camDist, fitDist) + Math.min(VIS.camDistMax, Math.abs(cv.x) * VIS.camDistSpeed);
      const camX = this.cam.x + nx * tr, camY = this.cam.y + ny * tr;
      cam.position.set(camX - 0.6, camY + VIS.camUp * dist / VIS.camDist, dist);
      cam.lookAt(camX, camY + VIS.camLook, 0);
      this.sky.position.copy(cam.position);
      for (const f of this.followers) f.position.x = camX * f.userData.follow;

      // túnel: escurece a luz de fora
      const inT = (lv.tunnels || []).reduce((m, tn) => Math.max(m, smooth(tn.x0 - 4, tn.x0 + 3, cp.x) * smooth(tn.x1 + 4, tn.x1 - 3, cp.x)), 0);
      this.flash = Math.max(0, (this.flash || 0) - dt * 4);
      this.sun.intensity = this.sunI * (1 - 0.85 * inT) + (this.sc.rain ? this.flash * 3 : 0);
      this.hemi.intensity = this.hemiI * (1 - 0.6 * inT) + this.flash * 0.8;
      this.skyU.uFlash.value = this.sc.rain ? this.flash * 0.5 : 0;
      // sol e sombra seguem a câmera (área de sombra presa à grade dos texels para não tremer)
      const sh = this.sun.shadow, half = VIS.shadowHalf, texel = (half * 2) / sh.mapSize.x;
      const sxp = Math.round(camX / texel) * texel, syp = Math.round(camY / texel) * texel;
      this.sun.target.position.set(sxp, syp, -1.5);
      this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 90);
      // farol: na peça mais à frente do carro
      const headOn = (this.headOn || inT > 0.3) && race.state !== 'lost';
      if (headOn) {
        let fx = -1e9, fy = 0;
        for (const b of race.blocks) if (b.alive && b.attached && b.x > fx) { fx = b.x; fy = b.y; }
        const a = ch.getAngle(), c = Math.cos(a), s = Math.sin(a);
        const hx = cp.x + c * (fx + 0.3) - s * fy, hy = cp.y + s * (fx + 0.3) + c * fy;
        this.head.position.set(hx, hy, 0.2);
        this.head.target.position.set(hx + c * 10 - s * -1.6, hy + s * 10 + c * -1.6, 0);
        this.head.intensity = 6;
      } else this.head.intensity = 0;

      this._updChunks(this.cam.x, 1);
      this._updCar(dt);
      this._updObstacles();
      this._updAir(dt);
      this._updZones(race.t);
      if (dt > 0) { this._carFx(race, dt); this._weather(dt); }
      // vento: riscos no ar
      for (const wd of lv.winds || []) if (wd.x1 > this.cam.x - 15 && wd.x0 < this.cam.x + 20 && Math.random() < 0.7)
        this.spawn(wd.x0 + Math.random() * (wd.x1 - wd.x0), lv.heightAt(wd.x0) + 1 + Math.random() * 8, (Math.random() - 0.5) * 4, -wd.back * 2 - 3, -wd.down * 3, 0, 0.7, 0.06, 0, 'rgba(230,240,255,0.55)', 0);
      // anéis de explosão (onda de choque em partículas)
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i]; r.life -= dt; r.r += r.max * dt / 0.35;
        if (r.life <= 0) { this.rings.splice(i, 1); continue; }
        for (let a = 0; a < 10; a++) { const an = Math.random() * 6.28; this.spawn(r.x + Math.cos(an) * r.r, r.y + Math.sin(an) * r.r, (Math.random() - 0.5) * 2, 0, 0, 0, 0.12, 0.14, 0, r.life > 0.2 ? '#fff6c8' : '#ff8a00', 0, false, true); }
      }
      this._updParticles(dt);
      // luz das partículas acompanha o ambiente
      this.pMat.uniforms.uLight.value.setScalar(this.night ? 0.45 : 1 - 0.5 * inT);

      gl.render(this.scene, cam);
      this._updPopups(dt, race);
      this._autoRes(dt, (performance.now() - t0) / 1000);
    }

    _updPopups(dt, race) {
      const cam = this.camera, W = this.W, H = this.H;
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.life -= dt; p.y += dt * 0.8;
        if (p.life <= 0) { p.el.remove(); this.popups.splice(i, 1); continue; }
        tmpV.set(p.x, p.y, 0.6).project(cam);
        const sx = (tmpV.x * 0.5 + 0.5) * W, sy = (-tmpV.y * 0.5 + 0.5) * H;
        p.el.style.transform = 'translate(' + Math.round(sx) + 'px,' + Math.round(sy) + 'px) translate(-50%,-50%)';
        p.el.style.visibility = p.life < 0.3 && Math.floor(p.life * 20) % 2 ? 'hidden' : 'visible';
      }
      // aviso de obstáculo aéreo fora da tela
      const marks = this._marks || (this._marks = []);
      let used = 0;
      for (const a of race.airObs) {
        if (a.dead) continue;
        const p = a.body.getPosition();
        if (p.x < this.cam.x - 8 || p.x > this.cam.x + 45) continue;
        tmpV.set(p.x, p.y, 0).project(cam);
        const sx = (tmpV.x * 0.5 + 0.5) * W, sy = (-tmpV.y * 0.5 + 0.5) * H;
        if ((sy < 0 || sx > W) && sx > 0 && used < 4) {
          let el = marks[used];
          if (!el) { el = marks[used] = document.createElement('div'); el.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;width:22px;height:22px;border:3px solid #1c1712;font-size:16px;line-height:16px;text-align:center;font-weight:700;color:#1c1712'; this.layer.appendChild(el); }
          el.textContent = '!'; el.style.background = a.type === 'urubu' ? '#ffffff' : '#ff3030';
          el.style.display = Math.floor(race.t * 4) % 2 ? 'block' : 'none';
          el.style.transform = 'translate(' + Math.round(Math.min(W - 34, sx)) + 'px,' + Math.round(clamp(sy, 60, H - 90)) + 'px)';
          used++;
        }
      }
      for (let i = used; i < marks.length; i++) marks[i].style.display = 'none';
    }

    // resolução automática: baixa se o quadro passar do limite, sobe de novo devagar
    _autoRes(dt, cpu) {
      if (!VIS.autoRes || !(dt > 0) || dt > 0.25) return;
      this.frameAvg = this.frameAvg * 0.93 + dt * 0.07;
      if (this.frameAvg > VIS.slowFrame && this.pr > 0.55) {
        this.pr = Math.max(0.55, this.pr * 0.85); this.gl.setPixelRatio(this.pr); this.resize(); this.frameAvg = 1 / 60; this.goodT = 0;
        if (this.pr <= 0.56 && this.gl.shadowMap.enabled && isTouch) { this.lowCount = (this.lowCount || 0) + 1; }
      } else if (this.frameAvg < VIS.fastFrame && this.pr < this.maxPR) {
        this.goodT += dt;
        if (this.goodT > 4) { this.pr = Math.min(this.maxPR, this.pr * 1.1); this.gl.setPixelRatio(this.pr); this.resize(); this.goodT = 0; }
      } else this.goodT = 0;
      if (this.lowCount > 2 && this.gl.shadowMap.enabled) { // ainda travando na resolução mínima: tira as sombras suaves
        this.gl.shadowMap.type = THREE.BasicShadowMap; this.lowCount = 0;
        this.scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
      }
    }
  }

  GR.Renderer3D = Renderer3D;
  GR.R3D.SCN = SCN;
  GR.R3D.VIS = VIS;
})(typeof window !== 'undefined' ? window : globalThis);
