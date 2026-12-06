/* Soft contact shadows under the princess and Sir Biscuit. One disc each. */
(function () {
  function boot() {
    const PE = window.PrincessExplorer;
    if (!PE || !PE.princess || !PE.gfx43 || !PE.scene) {
      setTimeout(boot, 250);
      return;
    }
    const THREE = PE.gfx43.THREE;
    function shade(parent, radius) {
      if (!parent || parent.getObjectByName("pe-contact")) return;
      const mesh = new THREE.Mesh(
        new THREE.CircleGeometry(radius, 18),
        new THREE.MeshBasicMaterial({ color: "#1a2430", transparent: true, opacity: 0.2, depthWrite: false })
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
