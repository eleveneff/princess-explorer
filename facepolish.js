/* Soft contact shadows under the princess and Sir Biscuit. One disc each. */
(function () {
  function boot() {
    const PE = window.PrincessExplorer;
    if (!PE || !PE.princess || !PE.gfx43 || !PE.scene) {
      setTimeout(boot, 250);
      return;
    }
    const THREE = PE.gfx43.THREE;
    const blob = (PE.fx && PE.fx.contact && PE.fx.contact()) || (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d");
      const ink = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      ink.addColorStop(0, "rgba(20,34,48,0.55)");
      ink.addColorStop(0.55, "rgba(20,34,48,0.22)");
      ink.addColorStop(1, "rgba(20,34,48,0)");
      g.fillStyle = ink;
      g.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    })();
    function shade(parent, radius) {
      if (!parent || parent.getObjectByName("pe-contact")) return;
      const mesh = new THREE.Mesh(
        new THREE.CircleGeometry(radius, 18),
        new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.025;
      mesh.name = "pe-contact";
      mesh.renderOrder = 2;
      parent.add(mesh);
    }
    shade(PE.princess, 0.55);
    shade(PE.scene.getObjectByName("v34-biscuit"), 0.38);
  }
  if (document.readyState === "complete") boot();
  else window.addEventListener("load", boot);
})();
