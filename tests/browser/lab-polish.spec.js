import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
async function setup(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /WebGLProgram|shader error|VALIDATE_STATUS/.test(m.text())
    )
      errors.push(m.text());
  });
  await page.route("**/src/game/Game.ts*", async (r) => {
    const response = await r.fetch();
    await r.fulfill({
      response,
      body: (await response.text()).replace(
        "constructor(container) {",
        "constructor(container) { window.__game=this;",
      ),
    });
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__game?.campaign?.restored);
  await page
    .getByRole("button", { name: "Start campaign", exact: true })
    .click();
  await page.waitForFunction(() => !!document.pointerLockElement);
  await page.evaluate(async () => {
    const g = window.__game,
      c = g.campaign;
    cancelAnimationFrame(g.frame);
    c.state.phase = "lab";
    c.applyPhase();
    await c.lab.ready;
    c.lab.enter();
    g.renderer.setPixelRatio(0.65);
    g.resize();
    const f = c.lab;
    window.L = f;
    window.tick = (n = 0.1) => {
      for (let t = 0; t < n - 0.00001; t += 0.1) {
        g.stats.heal(100);
        f.update(Math.min(0.1, n - t), true, g.camera);
      }
    };
    window.aim = (x, z, tx, ty, tz, y = 0) => {
      c.setPose({ x, y, z });
      g.camera.lookAt(tx, ty, tz);
      g.controller.yaw = g.camera.rotation.y;
      g.controller.pitch = g.camera.rotation.x;
      g.camera.updateMatrixWorld();
      f.update(0, true, g.camera);
    };
    window.use = (x, z, tx, ty, tz, y = 0) => {
      window.aim(x, z, tx, ty, tz, y);
      const label = f.interaction(g.camera);
      if (!label)
        throw Error("No target at " + JSON.stringify([x, z, tx, ty, tz]));
      if (!f.interact(g.camera)) throw Error("Action rejected: " + label);
      return label;
    };
    window.tick(6.1);
  });
  return errors;
}

test("Polish: real wheel input, physical drain states, four damaged clamps and save restoration", async ({
  page,
}) => {
  test.setTimeout(300000);
  const errors = await setup(page);
  console.log("POLISH BOOTED");
  await page.mouse.wheel(0, -120);
  await page.waitForTimeout(140);
  expect(await page.evaluate(() => window.L.s.tool)).toBe("saw");
  await page.mouse.wheel(0, -120);
  await page.waitForTimeout(140);
  expect(await page.evaluate(() => window.L.s.tool)).toBe("crowbar"); // locked plasma excluded
  await page.evaluate(() => {
    window.L.s.flags.push("plasma");
    window.L.s.cartridges = [40, 40, 40];
  });
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(140);
  expect(await page.evaluate(() => window.L.s.tool)).toBe("plasma");
  await page.evaluate(() => {
    const f = window.L,
      s = f.s;
    window.use(-22, -85.4, -22, 1.1, -86.9);
    window.tick(1);
    if (f.apparatus.lights[0].material !== f.materials.green)
      throw Error("Drain I did not show green");
    if (f.apparatus.lights[1].material !== f.materials.green)
      throw Error("Closed bypass must show correct green");
    window.use(-18, -85.4, -18, 1.1, -86.9);
    window.tick(2);
    if (!s.flags.includes("a-ready") || f.apparatus.drains[0].scale.y > 0.5)
      throw Error("No visible coolant drain");
    if (f.apparatus.wheels[0].rotation.z < 2)
      throw Error("Physical wheel did not rotate");
    f.equip("crowbar");
    window.aim(-18, -122.3, -18, 1, -124.1);
    if (!f.interaction(window.__game.camera)?.includes("скобы"))
      throw Error("No contextual protection prompt");
    for (let i = 0; i < 2; i++) {
      f.press(0, true);
      f.press(0, false);
      window.tick(0.7);
    }
    if (s.cageHits !== 2 || s.flags.includes("c-ready"))
      throw Error("Partial cage damage skipped stage");
    window.__game.campaign.save();
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__game?.campaign?.restored);
  await page
    .getByRole("button", { name: "Continue campaign", exact: true })
    .click();
  await page.evaluate(async () => {
    const g = window.__game;
    cancelAnimationFrame(g.frame);
    const f = g.campaign.lab;
    await f.ready;
    if (f.s.cageHits !== 2 || f.s.flags.includes("c-ready"))
      throw Error("Cage save damaged");
    g.campaign.setPose({ x: -18, y: 0, z: -122.3 });
    g.camera.lookAt(-18, 1, -124.1);
    g.camera.updateMatrixWorld();
    for (let j = 0; j < 2; j++) {
      f.press(0, true);
      f.press(0, false);
      for (let i = 0; i < 8; i++) f.update(0.1, true, g.camera);
    }
    if (f.s.cageHits !== 4 || !f.s.flags.includes("c-ready"))
      throw Error("Final clamps did not release");
    for (let i = 0; i < 20; i++) f.update(0.1, true, g.camera);
    if (f.apparatus.gate.rotation.y > -1.7)
      throw Error("Protection vanished instead of opening");
    if (f.world.colliders.find((c) => c.name === "Клетка ядра C").enabled)
      throw Error("Cage collider remains");
    window.L = f;
    g.publishStatus();
    g.renderer.render(f.scene, g.camera);
  });
  await page.screenshot({ path: "reports/lab/polish-c-open.png" });
  await page.evaluate(() => window.__game.openMap());
  const tool = await page.evaluate(() => window.L.s.tool);
  await page.mouse.wheel(0, -120);
  expect(await page.evaluate(() => window.L.s.tool)).toBe(tool);
  expect(errors).toEqual([]);
});

test("Polish: distinct articulated anatomy, reference instrument, pooled effects and concealed Courier", async ({
  page,
}) => {
  test.setTimeout(300000);
  const errors = await setup(page);
  console.log("POLISH BOOTED");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(async () => {
    const f = window.L,
      g = window.__game,
      { poseSpider, createSpiderAnatomy } =
        await import("/src/game/lab/LabSpiderVisuals.ts");
    for (const kind of ["sample", "jumper", "guardian"]) {
      const root = createSpiderAnatomy(f.models, kind),
        rig = root.userData.rig;
      if (rig.limbs.length !== 8 || rig.palps.length !== 2)
        throw Error("Missing anatomy " + kind);
      const e = { kind, mode: "chase", hp: 20, time: 0.5 };
      poseSpider(root, e, { phase: 0, speed: 0, time: 1, reaction: 0 });
      const before = rig.limbs[0].lower.matrixWorld.clone();
      poseSpider(root, e, { phase: 1.2, speed: 2, time: 1.2, reaction: 0 });
      if (before.equals(rig.limbs[0].lower.matrixWorld))
        throw Error("Legs slide without stride " + kind);
      const walk = rig.body.matrixWorld.clone();
      poseSpider(
        root,
        { ...e, mode: "dead", hp: 0, time: 1 },
        { phase: 1.2, speed: 0, time: 2, reaction: 1 },
      );
      if (walk.equals(rig.body.matrixWorld))
        throw Error("No death pose " + kind);
    }
    if (
      f.world.hasLineOfSight(
        { x: 16, y: 1.6, z: -185 },
        f.courier.position.clone().add({ x: 0, y: 1.4, z: 0 }),
      )
    )
      throw Error("Courier visible from hangar");
    const emitter = f.gun.getObjectByName("Plasma muzzle");
    if (!emitter) throw Error("No physical muzzle");
    const p = emitter.getWorldPosition(new g.camera.position.constructor());
    for (let i = 0; i < 100; i++) f.plasmaEffects.burst(p, "guardian", true);
    if (f.plasmaEffects.particles.length > 192)
      throw Error("Unbounded particle allocation");
    g.renderer.setPixelRatio(1);
    g.resize();
  });
  const views = [
    ["gun", [18, 0, -44], [18, 1.6, -48]],
    ["drains", [-20, 0, -83.4], [-20, 1.25, -87]],
    ["c-protection", [-18, 0, -121.8], [-18, 1.1, -125]],
    ["shuttle", [8, 0, -168], [0, 1.65, -179]],
    ["service-bay", [20.8, 0, -183.6], [18, 1.6, -190]],
  ];
  for (const [name, p, target] of views) {
    await page.evaluate(
      ({ name, p, target }) => {
        const f = window.L,
          g = window.__game;
        f.s.flags.push("plasma");
        f.s.cartridges = [40, 40, 40];
        f.equip(name === "gun" ? "plasma" : "crowbar");
        g.campaign.setPose({ x: p[0], y: p[1], z: p[2] });
        g.camera.lookAt(...target);
        g.camera.updateMatrixWorld();
        f.update(0.3, true, g.camera);
        g.publishStatus();
        g.renderer.render(f.scene, g.camera);
      },
      { name, p, target },
    );
    await page.screenshot({ path: `reports/lab/polish-${name}.png` });
  }
  for (const kind of ["sample", "jumper", "guardian"]) {
    await page.evaluate((kind) => {
      const f = window.L,
        g = window.__game;
      for (const e of f.s.enemies) {
        e.mode = "dormant";
      }
      const e = f.s.enemies.find((e) => e.kind === kind);
      e.mode = "rest";
      e.hp = 20;
      e.x = 0;
      e.z = kind === "guardian" ? -151 : -48;
      e.y = 0;
      e.time = 1;
      g.campaign.setPose({
        x: kind === "guardian" ? 4 : 1.1,
        y: 0,
        z: e.z + (kind === "guardian" ? 7 : 2.8),
      });
      g.camera.position.y = kind === "guardian" ? 2 : 1;
      g.camera.lookAt(0, kind === "guardian" ? 0.9 : 0.35, e.z);
      g.camera.updateMatrixWorld();
      f.update(0, false, g.camera);
      f.spiders.render(g.camera.position);
      g.publishStatus();
      g.renderer.render(f.scene, g.camera);
    }, kind);
    await page.screenshot({ path: `reports/lab/polish-spider-${kind}.png` });
  }
  const counters = await page.evaluate(() => {
    const g = window.__game;
    return {
      render: g.renderer.info.render,
      memory: g.renderer.info.memory,
      programs: g.renderer.info.programs.length,
      visibleSpiders: window.L.spiders.active.length,
      particleCapacity: 192,
    };
  });
  writeFileSync(
    "reports/lab/polish-renderer-counters.json",
    JSON.stringify(counters, null, 2) + "\n",
  );
  expect(errors).toEqual([]);
});
