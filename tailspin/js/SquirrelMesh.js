import * as THREE from 'three';

export const FUR_PALETTES = {
  ginger:   { main: 0xe06726, rich: 0xc44e18, dark: 0x8e3310, cream: 0xfff1d6, wing: 0xeb985e },
  silver:   { main: 0x8d99ae, rich: 0x6c757d, dark: 0x3d4450, cream: 0xf4f7fb, wing: 0xb0bac9 },
  midnight: { main: 0x2b2d42, rich: 0x1e2030, dark: 0x11131e, cream: 0x9aa5ce, wing: 0x45496b },
  snow:     { main: 0xf2f7ff, rich: 0xd8e6f8, dark: 0xa2b8d4, cream: 0xffffff, wing: 0xe6f2ff },
  golden:   { main: 0xffbe0b, rich: 0xe09f00, dark: 0x9c6500, cream: 0xfff8d6, wing: 0xffd166 },
  sakura:   { main: 0xff8fab, rich: 0xfb6f92, dark: 0xc9184a, cream: 0xfff0f5, wing: 0xffb3c6 }
};

function smoothMat(color, roughness = 0.72, metalness = 0.04, emissive = null, emissiveInt = 0, side = THREE.FrontSide) {
  const opts = {
    color,
    roughness,
    metalness,
    flatShading: false,
    side
  };
  if (emissive !== null) {
    opts.emissive = new THREE.Color(emissive);
    opts.emissiveIntensity = emissiveInt;
  }
  return new THREE.MeshStandardMaterial(opts);
}

/**
 * Mark micro-details (whiskers, teeth, eye gleams, claws) so StyleKit's inverted-hull
 * outliner doesn't draw chunky black blobs over tiny facial features.
 */
function noOutline(mesh) {
  mesh.userData.skipInkOutline = true;
  return mesh;
}

export function createSquirrelRig() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const trickPivot = new THREE.Group();
  root.add(bodyPivot);
  bodyPivot.add(trickPivot);

  // Track fur-bearing meshes by slot so setFurPalette() works both BEFORE and AFTER StyleKit toon conversion!
  const furSlots = { main: [], rich: [], dark: [], cream: [], wing: [] };
  const tagFur = (mesh, slot) => {
    mesh.userData.furSlot = slot;
    if (furSlots[slot]) furSlots[slot].push(mesh);
    return mesh;
  };

  // Rich Borderlands palette
  const furMain    = smoothMat(FUR_PALETTES.ginger.main, 0.78);
  const furRich    = smoothMat(FUR_PALETTES.ginger.rich, 0.8);
  const furDark    = smoothMat(FUR_PALETTES.ginger.dark, 0.82);
  const furCream   = smoothMat(FUR_PALETTES.ginger.cream, 0.82);
  const innerEar   = smoothMat(0xf4a3a8, 0.78);
  const noseMat    = smoothMat(0x231612, 0.3);
  const browMat    = smoothMat(0x4a1d0b, 0.85);
  const irisMat    = smoothMat(0xd9822b, 0.2);
  const pupilMat   = smoothMat(0x101116, 0.1);
  const whiteMat   = smoothMat(0xffffff, 0.15);
  const clawMat    = smoothMat(0x2d2320, 0.55);
  const wingMat    = smoothMat(FUR_PALETTES.ginger.wing, 0.75);
  const wingRimMat = smoothMat(0xa84318, 0.8);

  /* =========================================================================
   * 1. SCULPTED HIGH-POLY TORSO, CHEST RUFF & GLIDE WINGS
   * ========================================================================= */
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.36, 0);
  trickPivot.add(torsoGroup);

  const torso = tagFur(new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.34, 14, 28), furMain), 'main');
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(1.04, 1.0, 0.94);
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoGroup.add(torso);

  const haunch = tagFur(new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 18), furRich), 'rich');
  haunch.position.set(0, -0.02, -0.18);
  haunch.scale.set(1.05, 0.92, 1.02);
  haunch.castShadow = true;
  torsoGroup.add(haunch);

  const belly = tagFur(new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 16), furCream), 'cream');
  belly.position.set(0, -0.095, 0.04);
  belly.scale.set(0.86, 0.68, 1.56);
  torsoGroup.add(noOutline(belly));

  const chestRuff = tagFur(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 16), furCream), 'cream');
  chestRuff.rotation.x = Math.PI * 0.72;
  chestRuff.position.set(0, -0.04, 0.34);
  torsoGroup.add(noOutline(chestRuff));

  const backStripe = tagFur(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.34, 8, 16), furDark), 'dark');
  backStripe.rotation.x = Math.PI / 2;
  backStripe.position.set(0, 0.175, -0.04);
  backStripe.scale.set(1.1, 1.0, 0.32);
  torsoGroup.add(noOutline(backStripe));

  // Sculpted cambered patagium glide flap geometries (billowing airfoil curve instead of flat slab!)
  const wingMembraneGeo = new THREE.BoxGeometry(0.46, 0.026, 0.56, 8, 1, 8);
  {
    const wPos = wingMembraneGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i);
      const wy = wPos.getY(i);
      const wz = wPos.getZ(i);
      const spanU = Math.min(1, Math.abs(wx) / 0.23);
      const chordV = wz / 0.28; // -1 (trailing) .. +1 (leading)
      const camber = (1 - chordV * chordV * 0.72) * Math.sin(spanU * Math.PI) * 0.036;
      const scallop = chordV < -0.5 ? Math.sin(spanU * Math.PI * 2) * 0.014 * ((-chordV - 0.5) * 2) : 0;
      wPos.setXYZ(i, wx, wy + camber, wz + scallop);
    }
    wPos.needsUpdate = true;
    wingMembraneGeo.computeVertexNormals();
  }
  const wingEdgeGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.56, 12);

  const makeGlideFlap = (side) => {
    const flapGroup = new THREE.Group();
    flapGroup.position.set(side * 0.23, -0.02, 0.0);
    flapGroup.scale.set(0.01, 1, 0.85);

    const membrane = tagFur(new THREE.Mesh(wingMembraneGeo, wingMat), 'wing');
    membrane.position.x = side * 0.02;
    membrane.castShadow = true;
    flapGroup.add(membrane);

    const leadEdge = tagFur(new THREE.Mesh(wingEdgeGeo, wingRimMat), 'dark');
    leadEdge.rotation.x = Math.PI / 2;
    leadEdge.position.x = side * 0.24;
    flapGroup.add(noOutline(leadEdge));

    torsoGroup.add(flapGroup);
    return flapGroup;
  };
  const glideFlapL = makeGlideFlap(-1);
  const glideFlapR = makeGlideFlap(1);

  /* =========================================================================
   * 2. EXPRESSIVE SCULPTED HEAD, CHEEKS, BROWS, EYES, TEETH & TUFTED EARS
   * ========================================================================= */
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.17, 0.38);
  torsoGroup.add(headGroup);

  const cranium = tagFur(new THREE.Mesh(new THREE.SphereGeometry(0.215, 26, 20), furMain), 'main');
  cranium.scale.set(0.98, 0.92, 1.1);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const cheekGeo = new THREE.SphereGeometry(0.115, 20, 14);
  for (const s of [-1, 1]) {
    const cheek = tagFur(new THREE.Mesh(cheekGeo, furCream), 'cream');
    cheek.position.set(s * 0.125, -0.055, 0.105);
    cheek.scale.set(1.02, 0.85, 0.95);
    headGroup.add(cheek);
  }

  const snout = tagFur(new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), furMain), 'main');
  snout.position.set(0, -0.032, 0.2);
  snout.scale.set(0.95, 0.78, 1.18);
  headGroup.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 12), noseMat);
  nose.position.set(0, -0.015, 0.315);
  nose.scale.set(1.18, 0.85, 0.88);
  headGroup.add(noOutline(nose));

  const toothGeo = new THREE.BoxGeometry(0.028, 0.042, 0.016);
  for (const s of [-1, 1]) {
    const tooth = new THREE.Mesh(toothGeo, whiteMat);
    tooth.position.set(s * 0.018, -0.088, 0.255);
    tooth.rotation.x = 0.15;
    headGroup.add(noOutline(tooth));
  }

  const whiskerGeo = new THREE.CylinderGeometry(0.004, 0.002, 0.19, 5);
  for (const s of [-1, 1]) {
    for (let w = 0; w < 2; w++) {
      const wh = new THREE.Mesh(whiskerGeo, noseMat);
      wh.rotation.z = Math.PI / 2 + s * (w === 0 ? 0.14 : -0.1);
      wh.rotation.y = -s * 0.22;
      wh.position.set(s * 0.19, -0.045 - w * 0.022, 0.2);
      headGroup.add(noOutline(wh));
    }
  }

  const eyeGeo = new THREE.SphereGeometry(0.056, 20, 16);
  const pupilGeo = new THREE.SphereGeometry(0.042, 16, 14);
  const gleamBigGeo = new THREE.SphereGeometry(0.016, 12, 10);
  const gleamSmallGeo = new THREE.SphereGeometry(0.008, 8, 8);
  const browGeo = new THREE.CapsuleGeometry(0.018, 0.068, 8, 12);
  const brows = [];

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, irisMat);
    eye.position.set(s * 0.128, 0.052, 0.135);
    headGroup.add(noOutline(eye));

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(s * 0.142, 0.054, 0.158);
    headGroup.add(noOutline(pupil));

    const gleamA = new THREE.Mesh(gleamBigGeo, whiteMat);
    gleamA.position.set(s * 0.155, 0.072, 0.185);
    headGroup.add(noOutline(gleamA));

    const gleamB = new THREE.Mesh(gleamSmallGeo, whiteMat);
    gleamB.position.set(s * 0.132, 0.036, 0.192);
    headGroup.add(noOutline(gleamB));

    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(s * 0.125, 0.122, 0.16);
    brow.rotation.z = Math.PI / 2 + s * 0.28;
    brow.rotation.y = -s * 0.35;
    headGroup.add(noOutline(brow));
    brows.push({ mesh: brow, side: s, baseRotZ: Math.PI / 2 + s * 0.28, baseY: 0.122 });
  }

  // Shared ear geometries
  const earOuterGeo = new THREE.ConeGeometry(0.082, 0.24, 18);
  const earInnerGeo = new THREE.ConeGeometry(0.048, 0.16, 14);
  const earTuftGeo = new THREE.ConeGeometry(0.038, 0.105, 12);
  const ears = [];

  for (const s of [-1, 1]) {
    const earPivot = new THREE.Group();
    earPivot.position.set(s * 0.125, 0.165, -0.02);
    earPivot.rotation.z = -s * 0.22;

    const earOuter = tagFur(new THREE.Mesh(earOuterGeo, furRich), 'rich');
    earOuter.position.y = 0.095;
    earOuter.scale.set(0.95, 1.0, 0.65);
    earOuter.castShadow = true;
    earPivot.add(earOuter);

    const earInner = new THREE.Mesh(earInnerGeo, innerEar);
    earInner.position.set(0, 0.085, 0.026);
    earInner.scale.set(0.9, 1.0, 0.45);
    earPivot.add(noOutline(earInner));

    const tuft = tagFur(new THREE.Mesh(earTuftGeo, furCream), 'cream');
    tuft.position.y = 0.225;
    earPivot.add(noOutline(tuft));

    headGroup.add(earPivot);
    ears.push(earPivot);
  }

  /* =========================================================================
   * 3. HIGH-POLY UNLOCKABLE WARDROBE COSMETICS (ALL 6 HATS & REGALIA!)
   * ========================================================================= */
  // 1. Tiny Red Bandana (5 Acorns)
  const bandanaGroup = new THREE.Group();
  const redCloth = smoothMat(0xe63946, 0.62);
  const bandRing = new THREE.Mesh(new THREE.TorusGeometry(0.202, 0.042, 14, 32), redCloth);
  bandRing.rotation.x = Math.PI / 2;
  bandRing.position.set(0, 0.1, 0.01);
  bandanaGroup.add(bandRing);

  const bandanaRibbonPivot = new THREE.Group();
  bandanaRibbonPivot.position.set(0, 0.1, -0.205);
  bandanaGroup.add(bandanaRibbonPivot);

  const knotCore = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), redCloth);
  bandanaRibbonPivot.add(knotCore);

  const ribbonGeo = new THREE.CapsuleGeometry(0.022, 0.22, 8, 12);
  for (const s of [-1, 1]) {
    const tailRibbon = new THREE.Mesh(ribbonGeo, redCloth);
    tailRibbon.rotation.set(Math.PI / 2 - 0.25, 0, -s * 0.34);
    tailRibbon.position.set(s * 0.06, -0.02, -0.115);
    tailRibbon.scale.set(1.3, 1.0, 0.5);
    bandanaRibbonPivot.add(tailRibbon);
  }
  bandanaGroup.visible = false;
  headGroup.add(bandanaGroup);

  // 2. Aviator Goggles (10 Acorns)
  const gogglesGroup = new THREE.Group();
  const strapMat = smoothMat(0x4a2f1d, 0.8);
  const brassMat = smoothMat(0xe2b144, 0.28, 0.72);
  const lensMat = smoothMat(0x22e8ff, 0.12, 0.55, 0x00b4d8, 0.55);

  const gStrap = new THREE.Mesh(new THREE.TorusGeometry(0.206, 0.025, 12, 32), strapMat);
  gStrap.rotation.x = Math.PI / 2;
  gStrap.position.set(0, 0.065, 0.0);
  gogglesGroup.add(gStrap);

  const gBridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.024, 0.028), brassMat);
  gBridge.position.set(0, 0.065, 0.19);
  gogglesGroup.add(noOutline(gBridge));

  const gRimGeo = new THREE.TorusGeometry(0.068, 0.016, 12, 26);
  const gLensGeo = new THREE.SphereGeometry(0.062, 20, 14);
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(gRimGeo, brassMat);
    rim.position.set(s * 0.095, 0.065, 0.185);
    gogglesGroup.add(rim);

    const lens = new THREE.Mesh(gLensGeo, lensMat);
    lens.scale.set(1.0, 1.0, 0.42);
    lens.position.set(s * 0.095, 0.065, 0.184);
    gogglesGroup.add(noOutline(lens));
  }
  gogglesGroup.visible = false;
  headGroup.add(gogglesGroup);

  // 3. Barnaby's Golden Monocle & Top Hat (15 Acorns)
  const tophatGroup = new THREE.Group();
  const hatBlack = smoothMat(0x1b1e26, 0.65);
  const goldMetal = smoothMat(0xffd700, 0.22, 0.82, 0xffaa00, 0.2);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.032, 28), hatBlack);
  brim.position.set(0, 0.2, 0.0);
  tophatGroup.add(brim);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.145, 0.3, 28), hatBlack);
  crown.position.set(0, 0.355, 0.0);
  crown.castShadow = true;
  tophatGroup.add(crown);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.152, 0.058, 28), goldMetal);
  hatBand.position.set(0, 0.245, 0.0);
  tophatGroup.add(noOutline(hatBand));

  const monocle = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 10, 24), goldMetal);
  monocle.position.set(0.132, 0.054, 0.195);
  tophatGroup.add(noOutline(monocle));

  const monoGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.062, 24),
    new THREE.MeshBasicMaterial({ color: 0xb8f5ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  );
  monoGlass.position.set(0.132, 0.054, 0.195);
  tophatGroup.add(noOutline(monoGlass));

  const monoChain = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.11, 5), goldMetal);
  monoChain.position.set(0.188, -0.004, 0.165);
  monoChain.rotation.set(0.45, 0, -0.28);
  tophatGroup.add(noOutline(monoChain));

  tophatGroup.visible = false;
  headGroup.add(tophatGroup);

  // 4. Santa's Pom Hat (20 Acorns)
  const santaHatGroup = new THREE.Group();
  const santaRed = smoothMat(0xd62828, 0.72);
  const santaFluff = smoothMat(0xf8fbff, 0.9);

  const santaTrim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.052, 14, 30), santaFluff);
  santaTrim.rotation.x = Math.PI / 2;
  santaTrim.position.set(0, 0.18, 0.0);
  santaHatGroup.add(santaTrim);

  const santaBaseCone = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.34, 22), santaRed);
  santaBaseCone.position.set(0, 0.32, -0.04);
  santaBaseCone.rotation.set(-0.28, 0, -0.18);
  santaBaseCone.castShadow = true;
  santaHatGroup.add(santaBaseCone);

  const santaPomPivot = new THREE.Group();
  santaPomPivot.position.set(0.06, 0.45, -0.14);
  const santaTip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.18, 16), santaRed);
  santaTip.position.set(0.03, 0.01, -0.07);
  santaTip.rotation.set(-1.15, 0, -0.35);
  santaPomPivot.add(santaTip);

  const santaPom = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 14), santaFluff);
  santaPom.position.set(0.06, -0.04, -0.15);
  santaPom.castShadow = true;
  santaPomPivot.add(santaPom);
  santaHatGroup.add(santaPomPivot);

  santaHatGroup.visible = false;
  headGroup.add(santaHatGroup);

  // 5. Duchess's Royal Tiara + Velvet Purple Cape (25 Acorns)
  const royalHeadGroup = new THREE.Group();
  const gemMat = smoothMat(0xc77dff, 0.18, 0.4, 0xc77dff, 0.65);

  const tiaraBase = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 12, 28), goldMetal);
  tiaraBase.rotation.x = Math.PI / 2;
  tiaraBase.position.set(0, 0.205, 0.03);
  royalHeadGroup.add(tiaraBase);

  const tiaraSideSpikeGeo = new THREE.ConeGeometry(0.036, 0.1, 12);
  const tiaraMidSpikeGeo = new THREE.ConeGeometry(0.036, 0.15, 12);
  for (let i = -1; i <= 1; i++) {
    const spike = new THREE.Mesh(i === 0 ? tiaraMidSpikeGeo : tiaraSideSpikeGeo, goldMetal);
    spike.position.set(i * 0.078, 0.255 + (i === 0 ? 0.025 : 0), 0.115 - Math.abs(i) * 0.03);
    royalHeadGroup.add(spike);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 1), gemMat);
  gem.position.set(0, 0.25, 0.15);
  royalHeadGroup.add(noOutline(gem));
  royalHeadGroup.visible = false;
  headGroup.add(royalHeadGroup);

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.17, 0.18);
  const purpleVelvet = smoothMat(0x7b2cbf, 0.68);
  const capeGeo = new THREE.BoxGeometry(0.44, 0.034, 0.68, 10, 1, 10);
  {
    const cPos = capeGeo.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      const cx = cPos.getX(i);
      const cy = cPos.getY(i);
      const cz = cPos.getZ(i);
      const downT = THREE.MathUtils.clamp((0.34 - cz) / 0.68, 0, 1); // 0 at clasp -> 1 at hem
      const flare = 0.72 + downT * 0.42;
      const pleat = Math.cos((cx / 0.22) * Math.PI * 2.5) * 0.016 * downT;
      const arch = (1 - Math.pow(cx / 0.24, 2)) * 0.028 * Math.sin(downT * Math.PI);
      cPos.setXYZ(i, cx * flare, cy + arch + pleat, cz);
    }
    cPos.needsUpdate = true;
    capeGeo.computeVertexNormals();
  }
  const capeMesh = new THREE.Mesh(capeGeo, purpleVelvet);
  capeMesh.position.set(0, 0.02, -0.35);
  capeMesh.castShadow = true;
  capePivot.add(capeMesh);

  const capeTrim = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.44, 8, 16), furCream);
  capeTrim.rotation.z = Math.PI / 2;
  capeTrim.position.set(0, 0.02, -0.68);
  capePivot.add(capeTrim);

  const capeClasp = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 12), goldMetal);
  capeClasp.position.set(0, 0.04, -0.02);
  capePivot.add(noOutline(capeClasp));

  capePivot.visible = false;
  torsoGroup.add(capePivot);

  // 6. Borderlands Neon Cyber-Visor & Holo-Crest (35 Acorns)
  const cyberVisorGroup = new THREE.Group();
  const techDark = smoothMat(0x1b2230, 0.35, 0.72);
  const holoCyan = smoothMat(0x38e8ff, 0.1, 0.4, 0x00d4ff, 1.35, THREE.DoubleSide);
  const holoPink = smoothMat(0xff2e63, 0.15, 0.4, 0xff2e63, 1.25);

  const visorBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.215, 0.21, 0.088, 28, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
    holoCyan
  );
  visorBand.position.set(0, 0.056, 0.02);
  cyberVisorGroup.add(noOutline(visorBand));

  // Level, front-aligned (+Z symmetric) upper & lower cyber-visor tech rims
  const visorFrameGeo = new THREE.TorusGeometry(0.218, 0.014, 10, 28, Math.PI * 0.88);
  visorFrameGeo.rotateX(Math.PI / 2);
  visorFrameGeo.rotateY(-Math.PI * 0.06);

  const visorFrameTop = new THREE.Mesh(visorFrameGeo, techDark);
  visorFrameTop.position.set(0, 0.102, 0.02);
  cyberVisorGroup.add(noOutline(visorFrameTop));

  const visorFrameBot = new THREE.Mesh(visorFrameGeo, techDark);
  visorFrameBot.position.set(0, 0.012, 0.02);
  cyberVisorGroup.add(noOutline(visorFrameBot));

  const earPodGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.038, 16);
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(earPodGeo, techDark);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(s * 0.212, 0.058, 0.01);
    cyberVisorGroup.add(pod);
  }

  const holoCrest = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 10, 24), holoPink);
  holoCrest.position.set(0, 0.265, 0.08);
  cyberVisorGroup.add(noOutline(holoCrest));

  const holoCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 1), holoCyan);
  holoCore.position.set(0, 0.265, 0.08);
  cyberVisorGroup.add(noOutline(holoCore));

  cyberVisorGroup.visible = false;
  headGroup.add(cyberVisorGroup);

  /* =========================================================================
   * 4. ARTICULATED SMOOTH LIMBS & CLAWED PAWS (SHARED MIRRORED GEOMETRIES)
   * ========================================================================= */
  const clawGeo = new THREE.ConeGeometry(0.012, 0.045, 8);
  const frontLimbGeo = new THREE.CapsuleGeometry(0.056, 0.14, 10, 18);
  const backLimbGeo = new THREE.CapsuleGeometry(0.072, 0.16, 10, 18);
  const frontPawGeo = new THREE.SphereGeometry(0.062, 18, 14);
  const backPawGeo = new THREE.SphereGeometry(0.076, 18, 14);

  const makeLeg = (isBack, side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (isBack ? 0.205 : 0.175), -0.08, isBack ? -0.23 : 0.22);

    const upper = tagFur(new THREE.Mesh(isBack ? backLimbGeo : frontLimbGeo, furRich), 'rich');
    upper.position.y = -0.11;
    upper.scale.set(0.95, 1.0, isBack ? 1.25 : 0.95);
    upper.castShadow = true;
    pivot.add(upper);

    const paw = tagFur(new THREE.Mesh(isBack ? backPawGeo : frontPawGeo, furCream), 'cream');
    paw.position.set(0, -0.235, 0.05);
    paw.scale.set(0.92, 0.56, isBack ? 1.55 : 1.25);
    paw.castShadow = true;
    pivot.add(paw);

    for (const cx of [-0.026, 0, 0.026]) {
      const claw = new THREE.Mesh(clawGeo, clawMat);
      claw.rotation.x = Math.PI / 2;
      claw.position.set(cx, -0.245, isBack ? 0.15 : 0.118);
      pivot.add(noOutline(claw));
    }

    torsoGroup.add(pivot);
    return pivot;
  };

  const legFL = makeLeg(false, -1);
  const legFR = makeLeg(false, 1);
  const legBL = makeLeg(true, -1);
  const legBR = makeLeg(true, 1);

  /* =========================================================================
   * 5. PLUSH HIGH-POLY STRIPED 6-SEGMENT SQUIRREL TAIL (2 SHARED UNIT GEOS!)
   * ========================================================================= */
  const tailPuffGeo = new THREE.SphereGeometry(1.0, 26, 20);
  const tailTuftGeo = new THREE.ConeGeometry(0.56, 1.15, 14);

  const segSpecs = [
    { r: 0.165, len: 0.20, mat: furDark,  slot: 'dark',  tuft: furRich,  tuftSlot: 'rich'  },
    { r: 0.225, len: 0.23, mat: furMain,  slot: 'main',  tuft: furDark,  tuftSlot: 'dark'  },
    { r: 0.275, len: 0.25, mat: furMain,  slot: 'main',  tuft: furCream, tuftSlot: 'cream' },
    { r: 0.295, len: 0.26, mat: furMain,  slot: 'main',  tuft: furDark,  tuftSlot: 'dark'  },
    { r: 0.255, len: 0.24, mat: furCream, slot: 'cream', tuft: furMain,  tuftSlot: 'main'  },
    { r: 0.165, len: 0.19, mat: furCream, slot: 'cream', tuft: furCream, tuftSlot: 'cream' }
  ];

  const tailSegments = [];
  let parent = torsoGroup;
  for (let i = 0; i < segSpecs.length; i++) {
    const spec = segSpecs[i];
    const segPivot = new THREE.Group();
    if (i === 0) segPivot.position.set(0, 0.08, -0.34);
    else segPivot.position.set(0, 0, -segSpecs[i - 1].len);

    const puff = tagFur(new THREE.Mesh(tailPuffGeo, spec.mat), spec.slot);
    puff.position.set(0, 0, -spec.len * 0.45);
    puff.scale.set(spec.r * 0.96, spec.r * 1.08, spec.r * 1.2);
    puff.castShadow = true;
    segPivot.add(puff);

    if (i >= 1 && i <= 4) {
      const tuft = tagFur(new THREE.Mesh(tailTuftGeo, spec.tuft), spec.tuftSlot);
      tuft.position.set(0, spec.r * 0.72, -spec.len * 0.45);
      tuft.scale.setScalar(spec.r);
      tuft.rotation.x = -0.55;
      segPivot.add(noOutline(tuft));
    }

    parent.add(segPivot);
    tailSegments.push({
      pivot: segPivot,
      rotX: 0,
      rotY: 0,
      basePitch: i < 2 ? 0.52 : (i < 4 ? 0.25 : -0.18)
    });
    parent = segPivot;
  }

  const cosmetics = {
    bandana: bandanaGroup,
    goggles: gogglesGroup,
    tophat: tophatGroup,
    santaHat: santaHatGroup,
    royalHead: royalHeadGroup,
    royalCape: capePivot,
    cyberVisor: cyberVisorGroup
  };

  /**
   * Extensibility helper: attach a custom 3D hat or backpack mesh to the rig.
   */
  const attachCosmetic = (id, object3D, anchor = 'head') => {
    if (!id || !object3D) return;
    if (cosmetics[id]) detachCosmetic(id);
    const host = anchor === 'torso' ? torsoGroup : headGroup;
    object3D.visible = false;
    host.add(object3D);
    cosmetics[id] = object3D;
  };

  const detachCosmetic = (id) => {
    const obj = cosmetics[id];
    if (!obj) return false;
    if (obj.parent) obj.parent.remove(obj);
    delete cosmetics[id];
    return true;
  };

  /**
   * Runtime fur palette helper — updates the live material on every tagged mesh,
   * so it works reliably both before and after StyleKit's MeshToonMaterial upgrade!
   */
  const setFurPalette = (mainHex, richHex, darkHex, creamHex, wingHex = null) => {
    const recolorSlot = (slotName, hex) => {
      if (hex === undefined || hex === null) return;
      const meshes = furSlots[slotName];
      const visited = new Set();
      for (let i = 0; i < meshes.length; i++) {
        const m = meshes[i].material;
        if (m && m.color && !visited.has(m)) {
          visited.add(m);
          m.color.set(hex);
        }
      }
    };
    recolorSlot('main', mainHex);
    recolorSlot('rich', richHex);
    recolorSlot('dark', darkHex);
    recolorSlot('cream', creamHex);
    recolorSlot('wing', wingHex !== null ? wingHex : mainHex);
  };

  const setFurPreset = (presetName) => {
    const p = FUR_PALETTES[presetName];
    if (!p) return false;
    setFurPalette(p.main, p.rich, p.dark, p.cream, p.wing);
    return true;
  };

  return {
    root,
    bodyPivot,
    trickPivot,
    torsoGroup,
    headGroup,
    ears,
    brows,
    glideFlapL,
    glideFlapR,
    legFL,
    legFR,
    legBL,
    legBR,
    tailSegments,
    capePivot,
    bandanaRibbonPivot,
    santaPomPivot,
    cosmetics,
    attachCosmetic,
    detachCosmetic,
    setFurPalette,
    setFurPreset
  };
}
