/* Shared graphics helpers: contact blob, gradient skies, color jitter, parked instances. */
(function () {
  function boot() {
    const PE = window.PrincessExplorer;
    const THREE = PE && PE.gfx43 && PE.gfx43.THREE;
    if (!PE || !THREE || !PE.scene) {
      setTimeout(boot, 40);
      return;
    }
    if (PE.fx) return;
    const cache = {};
    function canvasTex(key, w, h, draw) {
      if (cache[key]) return cache[key];
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      draw(c.getContext("2d"), c);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      cache[key] = tex;
      return tex;
    }
    function contact() {
      return canvasTex("contact", 64, 64, (g) => {
        const ink = g.createRadialGradient(32, 32, 2, 32, 32, 31);
        ink.addColorStop(0, "rgba(20,34,48,0.55)");
        ink.addColorStop(0.55, "rgba(20,34,48,0.22)");
        ink.addColorStop(1, "rgba(20,34,48,0)");
        g.fillStyle = ink;
        g.fillRect(0, 0, 64, 64);
      });
    }
    function skyTex(id, stops) {
      return canvasTex("sky-" + id, 64, 48, (g) => {
        const grd = g.createLinearGradient(0, 0, 0, 48);
        stops.forEach(([t, col]) => grd.addColorStop(t, col));
        g.fillStyle = grd;
        g.fillRect(0, 0, 64, 48);
        g.fillStyle = "rgba(255,255,255,0.82)";
        [[12, 14, 8], [30, 10, 6], [48, 16, 7]].forEach(([x, y, r]) => {
          g.beginPath();
          g.ellipse(x, y, r, r * 0.42, 0, 0, 7);
          g.fill();
        });
      });
    }
    function jitter(mesh) {
      if (!mesh || !mesh.isInstancedMesh || mesh.userData.fxJitter || !mesh.setColorAt) return;
      mesh.userData.fxJitter = 1;
      const n = mesh.count || 0;
      for (let i = 0; i < n; i++) {
        const c = new THREE.Color(0xffffff);
        c.offsetHSL(0, 0, (Math.random() - 0.5) * 0.12);
        mesh.setColorAt(i, c);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    function paintSky(mesh) {
      if (!mesh.isMesh || mesh.userData.fxSky || !mesh.geometry || !mesh.material || Array.isArray(mesh.material)) return;
      if (mesh.geometry.type !== "SphereGeometry" || mesh.material.map || !mesh.material.color) return;
      const r = mesh.geometry.parameters && mesh.geometry.parameters.radius;
      if (!(r > 18) || mesh.material.side !== THREE.BackSide) return;
      mesh.userData.fxSky = 1;
      const bot = "#" + mesh.material.color.getHexString();
      mesh.material.map = skyTex(bot, [[0, "#4aa8f0"], [0.42, "#9fd8ff"], [1, bot]]);
      mesh.material.color.set("#ffffff");
      mesh.material.fog = false;
      mesh.material.toneMapped = false;
      mesh.material.needsUpdate = true;
    }
    function visit(o) {
      if (!o || !o.traverse) return;
      o.traverse((n) => {
        if (n.isInstancedMesh) jitter(n);
        paintSky(n);
      });
    }
    visit(PE.scene);
    const add = THREE.Object3D.prototype.add;
    THREE.Object3D.prototype.add = function () {
      const out = add.apply(this, arguments);
      for (let i = 0; i < arguments.length; i++) visit(arguments[i]);
      return out;
    };
    const park = new THREE.Matrix4();
    park.makeTranslation(0, -100, 0);
    const setMatrix = THREE.InstancedMesh.prototype.setMatrixAt;
    THREE.InstancedMesh.prototype.setMatrixAt = function (index, matrix) {
      const e = matrix.elements;
      const sx = Math.hypot(e[0], e[1], e[2]);
      const sy = Math.hypot(e[4], e[5], e[6]);
      const sz = Math.hypot(e[8], e[9], e[10]);
      if (sx < 0.001 && sy < 0.001 && sz < 0.001) return setMatrix.call(this, index, park);
      return setMatrix.call(this, index, matrix);
    };
    if (PE.renderer && PE.renderer.shadowMap) PE.renderer.shadowMap.type = THREE.PCFShadowMap;
    PE.fx = { canvasTex, contact, skyTex, jitter };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
