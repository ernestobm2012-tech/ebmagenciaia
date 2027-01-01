'use strict';
// Chozas Vice. Animaciones del protagonista: posturas calculadas sobre su esqueleto (correr, agacharse, saltar, voltereta, trepar, coger).
function crearAnimador(heroe) {
  const { huesos: H, pon, gira, quieto } = heroe, cuerpo = heroe.grupo, V = THREE.Vector3;
  const huesos = Object.values(H).map(h => h.b);
  const previo = huesos.map(b => new THREE.Quaternion().copy(b.quaternion));
  const raiz = new THREE.Group(), eje = new THREE.Group();   // eje: centro de giro de la voltereta
  raiz.add(eje); eje.add(cuerpo); eje.position.y = 0.9; cuerpo.position.y = -0.9;
  // posición de un hueso en el espacio del cuerpo
  const donde = n => { const p = H[n].b.getWorldPosition(new V()); return cuerpo.worldToLocal(p); };
  quieto();
  const pieR = Math.min(donde('foot_l').y, donde('foot_r').y);
  const largo = (a, b) => donde(a).distanceTo(donde(b));
  const L = { brazo: largo('upperarm_l', 'lowerarm_l'), ante: largo('lowerarm_l', 'hand_l'), muslo: largo('thigh_l', 'calf_l'), pierna: largo('calf_l', 'foot_l') };
  const LADOS = [['l', 1], ['r', -1]];

  // pierna: muslo adelante (th) y rodilla doblada (dob)
  function pierna(l, s, th, dob, abre = 0.07, planta = 0) {
    pon('thigh_' + l, [s * abre, -Math.cos(th), Math.sin(th)]);
    const a = th - dob;
    pon('calf_' + l, [s * abre * 0.5, -Math.cos(a), Math.sin(a)]);
    const g = a * (1 - planta);                      // apoyado, el pie queda plano
    pon('foot_' + l, [s * 0.14, -0.55 * Math.cos(g) + 0.83 * Math.sin(g), 0.83 * Math.cos(g) + 0.55 * Math.sin(g)]);
  }
  function brazo(l, s, th, dob, abre = 0.2) {
    pon('upperarm_' + l, [s * abre, -Math.cos(th), Math.sin(th)]);
    const a = th + dob, d = [s * abre * 0.35, -Math.cos(a), Math.sin(a)];
    pon('lowerarm_' + l, d); pon('hand_' + l, d);
  }
  function tronco(inclina, giro = 0) {
    gira('pelvis', inclina * 0.45); gira('spine_01', inclina * 0.3); gira('spine_02', 0, giro); gira('spine_03', inclina * 0.25, giro * 0.5);
    gira('neck_01', -inclina * 0.3); gira('head', 0.08 - inclina * 0.45, -giro);
  }
  // cinemática inversa de dos huesos: lleva la mano o el tobillo a un punto
  function alcanza(alto, bajo, punto, a, b, codo) {
    const o = donde(alto), d = punto.clone().sub(o);
    const dist = Math.max(Math.abs(a - b) + 0.02, Math.min(a + b - 0.004, d.length())), n = d.normalize();
    const p = new V(...codo); p.addScaledVector(n, -p.dot(n)).normalize();
    const cos = Math.max(-1, Math.min(1, (a * a + dist * dist - b * b) / (2 * a * dist)));
    const e = n.clone().multiplyScalar(cos).addScaledVector(p, Math.sqrt(1 - cos * cos));
    pon(alto, [e.x, e.y, e.z]);
    const fin = n.multiplyScalar(dist).sub(e.multiplyScalar(a));
    pon(bajo, [fin.x, fin.y, fin.z]);
  }

  const POSTURAS = {
    quieto(p) { gira('spine_03', 0.018 * Math.sin(p.t * 1.7)); gira('head', 0.09, 0.22 * Math.sin(p.t * 0.31) * Math.max(0, Math.sin(p.t * 0.13))); },
    andar(p) {
      tronco(0.09, 0.07 * Math.sin(p.fase));
      for (const [l, s] of LADOS) {
        const f = p.fase + (s > 0 ? 0 : Math.PI);
        pierna(l, s, 0.03 + 0.44 * Math.sin(f), 0.08 + 0.75 * Math.max(0, Math.cos(f)) ** 2, 0.06, 0.55);
        brazo(l, s, -0.34 * Math.sin(f), 0.32, 0.17);
      }
    },
    correr(p) {
      tronco(0.3, 0.17 * Math.sin(p.fase));
      for (const [l, s] of LADOS) {
        const f = p.fase + (s > 0 ? 0 : Math.PI);
        pierna(l, s, 0.22 + 0.8 * Math.sin(f), 0.38 + 1.55 * Math.max(0, Math.cos(f)) ** 1.5, 0.05, 0.25);
        brazo(l, s, -0.15 - 0.85 * Math.sin(f), 1.55 - 0.2 * Math.sin(f), 0.2);
      }
    },
    agachado(p) {
      tronco(0.75);
      pierna('l', 1, 1.15, 1.95, 0.24, 1); pierna('r', -1, 0.55, 1.75, 0.2, 0.8);
      brazo('l', 1, 0.62, 0.75, 0.24); brazo('r', -1, 0.15 + 0.03 * Math.sin(p.t * 1.5), 1.1, 0.3);
    },
    sigilo(p) {
      tronco(0.72, 0.1 * Math.sin(p.fase));
      for (const [l, s] of LADOS) {
        const f = p.fase + (s > 0 ? 0 : Math.PI);
        pierna(l, s, 0.85 + 0.42 * Math.sin(f), 1.65 + 0.4 * Math.max(0, Math.cos(f)), 0.17, 0.8);
        brazo(l, s, 0.4 - 0.25 * Math.sin(f), 0.85, 0.3);
      }
    },
    salto(p) {
      const sube = Math.max(-1, Math.min(1, p.vy / 6));
      tronco(0.22 - 0.1 * sube);
      pierna('l', 1, 0.95, 1.35 + 0.2 * sube, 0.1); pierna('r', -1, -0.3 + 0.35 * (1 - sube) * 0.5, 0.75 - 0.3 * sube, 0.08);
      brazo('l', 1, -0.5 + 1.2 * sube, 0.7, 0.55); brazo('r', -1, 0.9 - 0.4 * sube, 0.6, 0.55);
    },
    voltereta() {
      tronco(1.35); gira('head', 0.55);
      for (const [l, s] of LADOS) { pierna(l, s, 1.95, 2.35, 0.14); brazo(l, s, 1.05, 1.5, 0.25); }
    },
    // subir el último tramo: empuja con los brazos y planta una pierna arriba
    coronar(p) {
      const k = p.k;
      tronco(0.2 + 0.65 * Math.sin(k * Math.PI));
      brazo('l', 1, 2.5 - 2.6 * k, 0.5 + Math.sin(k * Math.PI), 0.25); brazo('r', -1, 2.5 - 2.6 * k, 0.5 + Math.sin(k * Math.PI), 0.25);
      pierna('l', 1, 1.7 - 1.6 * k, 2.1 - 2 * k, 0.15, k); pierna('r', -1, 0.1 + 0.9 * Math.sin(k * Math.PI), 0.3 + 1.3 * Math.sin(k * Math.PI), 0.08, k);
      if (p.manos) for (const [l, s] of LADOS) {
        alcanza('upperarm_' + l, 'lowerarm_' + l, p.manos[l], L.brazo, L.ante, [s * 1, -0.3, -0.4]);
        pon('hand_' + l, [s * 0.05, 0.2, 1]);
      }
    },
    // sentado al volante: las manos van a los puntos del volante (en el espacio del cuerpo)
    conducir(p) {
      tronco(-0.06, p.giro ? p.giro * 0.08 : 0); gira('neck_01', 0.03); gira('head', 0.04, (p.giro || 0) * 0.22);
      pierna('l', 1, 1.42, 0.95, 0.12, 0.5); pierna('r', -1, 1.38, 0.8 - 0.15 * (p.gas || 0), 0.12, 0.5);
      for (const [l, s] of LADOS) {
        alcanza('upperarm_' + l, 'lowerarm_' + l, p.manos[l], L.brazo, L.ante, [s * 1, -0.8, -0.2]);
        pon('hand_' + l, [-s * 0.25, 0.15, 0.95]);
      }
    },
    sentado() {
      tronco(-0.08); gira('head', 0.12);
      for (const [l, s] of LADOS) { pierna(l, s, 1.46, 1.5, 0.1, 0.35); brazo(l, s, 0.42, 0.85, 0.14); }
    },
    // trepar: manos y pies en los puntos que le llegan (ya en el espacio del cuerpo)
    trepar(p) {
      tronco(0.14, p.balanceo || 0); gira('head', -0.32);
      for (const [l, s] of LADOS) {
        const mano = p.manos[l], pie = p.pies[l];
        alcanza('upperarm_' + l, 'lowerarm_' + l, mano, L.brazo, L.ante, [s * 1, -0.6, -0.35]);
        pon('hand_' + l, [s * 0.08, 0.75, 0.65]);
        alcanza('thigh_' + l, 'calf_' + l, pie, L.muslo, L.pierna, [s * 1, 0.25, 0.4]);
        pon('foot_' + l, [s * 0.3, -0.45, 0.85]);
      }
    }
  };

  let alturaY = -0.9;
  // p.estado: nombre de la postura; p.suelo: si hay que apoyar los pies; p.coger: {punto, k}
  function actualiza(dt, p) {
    quieto();
    POSTURAS[p.estado](p);
    if (p.coger) {
      const w = Math.sin(Math.min(1, p.coger.k) * Math.PI), h = H.upperarm_r.b, h2 = H.lowerarm_r.b;
      const q1 = h.quaternion.clone(), q2 = h2.quaternion.clone();
      alcanza('upperarm_r', 'lowerarm_r', p.coger.punto, L.brazo, L.ante, [-1, -0.5, -0.2]);
      h.quaternion.copy(q1.slerp(h.quaternion, w)); h2.quaternion.copy(q2.slerp(h2.quaternion, w));
    }
    // que los pies toquen el suelo en cualquier postura
    let y = -0.9;
    if (p.suelo) y += pieR - Math.min(donde('foot_l').y, donde('foot_r').y);
    // suavizado entre posturas
    const s = p.estado === 'trepar' ? 1 - Math.exp(-dt * 30) : 1 - Math.exp(-dt * (p.estado === 'correr' || p.estado === 'voltereta' ? 26 : 14));
    huesos.forEach((b, i) => { previo[i].slerp(b.quaternion, s); b.quaternion.copy(previo[i]); });
    alturaY += (y - alturaY) * Math.min(1, dt * 20);
    // voltereta: gira entero alrededor de la cadera
    const v = p.estado === 'voltereta' ? p.k : 0;
    eje.rotation.x = v * Math.PI * 2;
    eje.position.y = 0.9 - (v ? 0.42 * Math.sin(v * Math.PI) ** 0.5 : 0);
    cuerpo.position.y = p.estado === 'voltereta' ? -0.72 : alturaY;
  }
  return { raiz, cuerpo, actualiza, L };
}
