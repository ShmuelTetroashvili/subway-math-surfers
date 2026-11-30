/* ============================================================================
   SUBWAY MATH SURFERS — TRUE WEBGL2 / THREE.JS PBR 3D GRAPHICS ENGINE
   High-DPI GPU rendering, ACES Filmic tone mapping, soft PCF shadows,
   procedural PBR textures, sculpted organic 3D characters (all 10) +
   all 28 cosmetic 3D accessories, Subway Surfers 3-lane railway worlds (12),
   and real-time GPU 360° Character Turntable Studio.
============================================================================ */
(function (global) {
  "use strict";

  const THREE = global.THREE;
  if (!THREE) {
    console.warn("Three.js not loaded; Engine3D unavailable.");
    return;
  }

  /* ==========================================================================
     1. PROCEDURAL HIGH-RES PBR TEXTURE FORGE (512x512 ALBEDO + BUMP + EMISSIVE)
  ========================================================================== */
  const TexForge = (() => {
    const cache = new Map();

    function makeCanvas(w, h) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return c;
    }

    function finalize(canvas, repeatX = 1, repeatY = 1, isColor = true) {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      tex.anisotropy = 8;
      if (isColor && THREE.SRGBColorSpace) {
        tex.colorSpace = THREE.SRGBColorSpace;
      }
      tex.needsUpdate = true;
      return tex;
    }

    function drawWrapped(ctx, size, drawFn) {
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          ctx.save();
          ctx.translate(ox, oy);
          drawFn();
          ctx.restore();
        }
      }
    }

    function getBallastTexture(baseHex, accentHex, repeatX = 3, repeatY = 60) {
      const key = `ballast_${baseHex}_${accentHex}_${repeatX}_${repeatY}`;
      if (cache.has(key)) return cache.get(key);
      const S = 512;
      const c = makeCanvas(S, S);
      const ctx = c.getContext("2d");

      // Rich Subway Surfers railway ballast bed (1 full lane width per tile)
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, S, S);

      // Clean recessed track shoulders & raised center gravel bed (100% seamless vertically!)
      const laneGrad = ctx.createLinearGradient(0, 0, S, 0);
      laneGrad.addColorStop(0.0, "rgba(15,23,42,0.44)");
      laneGrad.addColorStop(0.07, "rgba(15,23,42,0.20)");
      laneGrad.addColorStop(0.16, "rgba(255,255,255,0.06)");
      laneGrad.addColorStop(0.50, "rgba(15,23,42,0.12)");
      laneGrad.addColorStop(0.84, "rgba(255,255,255,0.06)");
      laneGrad.addColorStop(0.93, "rgba(15,23,42,0.20)");
      laneGrad.addColorStop(1.0, "rgba(15,23,42,0.44)");
      ctx.fillStyle = laneGrad;
      ctx.fillRect(0, 0, S, S);

      // Subtle dark compacted track lines right under the two rails (x ≈ 120 & x ≈ 392)
      ctx.fillStyle = "rgba(15,23,42,0.18)";
      ctx.fillRect(102, 0, 36, S);
      ctx.fillRect(374, 0, 36, S);

      // Seamless toroidal-wrapped crushed stone pebbles (shadow + body + top glint)
      let seed = 1337;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < 1100; i++) {
        const x = rnd() * S;
        const y = rnd() * S;
        const rx = 2.6 + rnd() * 6.0;
        const ry = rx * (0.58 + rnd() * 0.42);
        const rot = rnd() * Math.PI;
        const tone = rnd();
        const col = tone > 0.72
          ? "rgba(255,255,255,0.24)"
          : (tone < 0.34 ? "rgba(15,23,42,0.28)" : accentHex);
        const alpha = 0.35 + rnd() * 0.40;
        const nearEdge = x < 14 || x > S - 14 || y < 14 || y > S - 14;
        const paint = () => {
          ctx.globalAlpha = 0.22;
          ctx.fillStyle = "#0F172A";
          ctx.beginPath();
          ctx.ellipse(x + 1.5, y + 2, rx, ry, rot, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
          ctx.fill();
        };
        if (nearEdge) drawWrapped(ctx, S, paint);
        else paint();
      }
      ctx.globalAlpha = 1;

      const tex = finalize(c, repeatX, repeatY, true);
      cache.set(key, tex);
      return tex;
    }

    function getBallastBumpTexture(repeatX = 3, repeatY = 60) {
      const key = `ballast_bump_${repeatX}_${repeatY}`;
      if (cache.has(key)) return cache.get(key);
      const S = 256;
      const c = makeCanvas(S, S);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, S, S);
      let seed = 1337;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      for (let i = 0; i < 700; i++) {
        const x = rnd() * S, y = rnd() * S, r = 1.6 + rnd() * 3.8;
        const v = Math.floor(85 + rnd() * 145);
        const col = `rgb(${v},${v},${v})`;
        const paint = () => {
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        };
        if (x < 8 || x > S - 8 || y < 8 || y > S - 8) drawWrapped(ctx, S, paint);
        else paint();
      }
      const tex = finalize(c, repeatX, repeatY, false);
      cache.set(key, tex);
      return tex;
    }

    function getGroundTexture(colA, colB, style = "grass") {
      const key = `ground_v2_${colA}_${colB}_${style}`;
      if (cache.has(key)) return cache.get(key);
      const S = 512;
      const c = makeCanvas(S, S);
      const ctx = c.getContext("2d");

      // Solid seamless base (NO diagonal gradient that causes ugly tiling seams!)
      ctx.fillStyle = colA;
      ctx.fillRect(0, 0, S, S);

      let seed = 4242;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

      if (style === "grid") {
        // Sleek seamless cyber-plaza flagstones with glowing neon seams
        const step = 128;
        for (let gx = 0; gx < S; gx += step) {
          for (let gy = 0; gy < S; gy += step) {
            ctx.fillStyle = ((gx + gy) / step) % 2 === 0 ? colA : colB;
            ctx.fillRect(gx + 5, gy + 5, step - 10, step - 10);
            ctx.strokeStyle = "rgba(255,255,255,0.08)";
            ctx.lineWidth = 2;
            ctx.strokeRect(gx + 10, gy + 10, step - 20, step - 20);
          }
        }
        ctx.strokeStyle = "rgba(34,211,238,0.62)";
        ctx.lineWidth = 4;
        for (let i = 0; i <= S; i += step) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
        }
        ctx.fillStyle = "#F472B6";
        for (let gx = 0; gx < S; gx += step) {
          for (let gy = 0; gy < S; gy += step) {
            ctx.beginPath(); ctx.arc(gx, gy, 5, 0, Math.PI * 2); ctx.fill();
          }
        }
      } else if (style === "lava") {
        // Seamless dark basalt volcanic flagstones with glowing molten lava seams!
        ctx.fillStyle = "#EA580C";
        ctx.fillRect(0, 0, S, S);
        // Inner bright lava core in the mortar channels
        const rows = 4;
        const rowH = S / rows;
        const cols = 4;
        const colW = S / cols;
        for (let r = 0; r < rows; r++) {
          const xOff = (r % 2) * (colW * 0.5);
          for (let col = -1; col <= cols; col++) {
            const bx = col * colW + xOff;
            const by = r * rowH;
            // Warm glow halo around each volcanic stone slab
            ctx.fillStyle = "rgba(251,146,60,0.45)";
            ctx.beginPath();
            ctx.roundRect(bx + 4, by + 4, colW - 8, rowH - 8, 12);
            ctx.fill();
            // Dark textured basalt stone slab
            ctx.fillStyle = (r + col) % 2 === 0 ? colA : colB;
            ctx.beginPath();
            ctx.roundRect(bx + 9, by + 9, colW - 18, rowH - 18, 9);
            ctx.fill();
            // Top-left stone bevel highlight
            ctx.strokeStyle = "rgba(255,255,255,0.08)";
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
      } else if (style === "frost" || style === "candy" || style === "sand") {
        // Seamless stylized architectural plaza / ice / sandstone / candy courtyard tiles
        const step = 128;
        ctx.fillStyle = colB;
        ctx.fillRect(0, 0, S, S);
        for (let r = 0; r < 4; r++) {
          const xOff = (r % 2) * 64;
          for (let col = -1; col <= 4; col++) {
            const bx = col * step + xOff;
            const by = r * step;
            ctx.fillStyle = (r + col) % 2 === 0 ? colA : colB;
            ctx.globalAlpha = 0.88;
            ctx.beginPath();
            ctx.roundRect(bx + 5, by + 5, step - 10, step - 10, 12);
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.strokeStyle = "rgba(255,255,255,0.22)";
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
        }
        // Subtle wrapped surface grain
        for (let i = 0; i < 240; i++) {
          const x = rnd() * S, y = rnd() * S, r = 2 + rnd() * 4;
          ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.07)";
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        // Lush seamless park turf with subtle horizontal-safe mowed stripes + wrapped grass tufts!
        ctx.fillStyle = colB;
        ctx.globalAlpha = 0.22;
        ctx.fillRect(0, 0, S * 0.5, S);
        ctx.globalAlpha = 1;

        // Soft seamless dappled foliage patches (toroidal wrapped!)
        for (let i = 0; i < 80; i++) {
          const x = rnd() * S, y = rnd() * S, r = 16 + rnd() * 34;
          const isLight = rnd() > 0.5;
          const paint = () => {
            ctx.fillStyle = isLight ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)";
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
          };
          if (x < r || x > S - r || y < r || y > S - r) drawWrapped(ctx, S, paint);
          else paint();
        }

        // Crisp stylized grass blades & occasional bright meadow flowers
        for (let i = 0; i < 320; i++) {
          const x = rnd() * S, y = rnd() * S, h = 7 + rnd() * 9;
          const col = rnd() > 0.45 ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.12)";
          const paint = () => {
            ctx.strokeStyle = col;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - 3, y - h);
            ctx.moveTo(x, y);
            ctx.lineTo(x + 3, y - h * 0.85);
            ctx.stroke();
          };
          if (x < 12 || x > S - 12 || y < 18 || y > S - 18) drawWrapped(ctx, S, paint);
          else paint();
        }
      }

      // Exact 1:1 square world aspect ratio on 240x220 groundPlane (8.0 x 7.86 world units per tile!)
      const tex = finalize(c, 30, 28, true);
      cache.set(key, tex);
      return tex;
    }

    function getSidewalkTexture(accentHex) {
      const key = `sidewalk_${accentHex}`;
      if (cache.has(key)) return cache.get(key);
      const S = 512;
      const c = makeCanvas(S, S);
      const ctx = c.getContext("2d");

      // Clean Subway Surfers architectural concrete platform slabs
      ctx.fillStyle = "#CBD5E1";
      ctx.fillRect(0, 0, S, S);

      // Subtle concrete slab panels (2x2 seamless tiles)
      const step = 256;
      for (let gx = 0; gx < S; gx += step) {
        for (let gy = 0; gy < S; gy += step) {
          ctx.fillStyle = ((gx + gy) / step) % 2 === 0 ? "#D8E1EC" : "#CBD5E1";
          ctx.fillRect(gx + 4, gy + 4, step - 8, step - 8);
          ctx.strokeStyle = "#94A3B8";
          ctx.lineWidth = 4;
          ctx.strokeRect(gx + 2, gy + 2, step - 4, step - 4);
        }
      }

      // Subtle concrete micro-speckle
      let seed = 9191;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      for (let i = 0; i < 360; i++) {
        ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.22)" : "rgba(51,65,85,0.12)";
        ctx.fillRect(rnd() * S, rnd() * S, 3, 3);
      }

      // Iconic yellow/accent tactile platform edge stripe
      ctx.fillStyle = accentHex || "#FACC15";
      ctx.fillRect(0, 0, 34, S);
      ctx.fillRect(S - 34, 0, 34, S);
      ctx.fillStyle = "rgba(15,23,42,0.18)";
      for (let y = 8; y < S; y += 24) {
        ctx.fillRect(8, y, 18, 10);
        ctx.fillRect(S - 26, y, 18, 10);
      }

      const tex = finalize(c, 1, 46, true);
      cache.set(key, tex);
      return tex;
    }

    function getCurbTexture(colA, colB) {
      const key = `curb_${colA}_${colB}`;
      if (cache.has(key)) return cache.get(key);
      const c = makeCanvas(128, 256);
      const ctx = c.getContext("2d");
      ctx.fillStyle = colA;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = colB;
      ctx.fillRect(0, 128, 128, 128);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(0, 0, 128, 10);
      ctx.fillRect(0, 128, 128, 10);
      ctx.fillStyle = "rgba(15,23,42,0.28)";
      ctx.fillRect(0, 124, 128, 5);
      ctx.fillRect(0, 251, 128, 5);
      const tex = finalize(c, 1, 46, true);
      cache.set(key, tex);
      return tex;
    }

    function getCurbSideTexture(colA, colB, suffix = "p") {
      const key = `curb_side_${colA}_${colB}_${suffix}`;
      if (cache.has(key)) return cache.get(key);
      const c = makeCanvas(256, 128);
      const ctx = c.getContext("2d");
      ctx.fillStyle = colA;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = colB;
      ctx.fillRect(128, 0, 128, 128);
      // Darker lower concrete base shadow
      const sg = ctx.createLinearGradient(0, 0, 0, 128);
      sg.addColorStop(0, "rgba(255,255,255,0.14)");
      sg.addColorStop(0.55, "rgba(0,0,0,0)");
      sg.addColorStop(1, "rgba(15,23,42,0.42)");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = "rgba(15,23,42,0.32)";
      ctx.fillRect(124, 0, 5, 128);
      ctx.fillRect(251, 0, 5, 128);
      const tex = finalize(c, 46, 1, true);
      cache.set(key, tex);
      return tex;
    }

    function getWoodTexture() {
      if (cache.has("wood")) return cache.get("wood");
      const c = makeCanvas(256, 128);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#5C3A21";
      ctx.fillRect(0, 0, 256, 128);
      for (let y = 0; y < 128; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? "rgba(30,15,6,0.38)" : "rgba(255,215,170,0.09)";
        ctx.fillRect(0, y, 256, 2);
      }
      // Weathered end darkening
      const eg = ctx.createLinearGradient(0, 0, 256, 0);
      eg.addColorStop(0, "rgba(0,0,0,0.32)");
      eg.addColorStop(0.12, "rgba(0,0,0,0)");
      eg.addColorStop(0.88, "rgba(0,0,0,0)");
      eg.addColorStop(1, "rgba(0,0,0,0.32)");
      ctx.fillStyle = eg;
      ctx.fillRect(0, 0, 256, 128);
      // Heavy steel rail tie plates + bolts
      ctx.fillStyle = "#334155";
      ctx.fillRect(38, 14, 28, 100);
      ctx.fillRect(190, 14, 28, 100);
      ctx.fillStyle = "#94A3B8";
      [[44, 24], [58, 24], [44, 100], [58, 100], [196, 24], [210, 24], [196, 100], [210, 100]].forEach(([bx, by]) => {
        ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();
      });
      const tex = finalize(c, 1, 1, true);
      cache.set("wood", tex);
      return tex;
    }

    function getTrainTexture(bodyHex, stripeHex, accentHex) {
      const key = `train_${bodyHex}_${stripeHex}_${accentHex}`;
      if (cache.has(key)) return cache.get(key);
      const c = makeCanvas(512, 256);
      const ctx = c.getContext("2d");

      // Glossy painted Subway Surfers metro car side
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, bodyHex);
      grad.addColorStop(0.75, bodyHex);
      grad.addColorStop(1, "#1E293B");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);

      // Bold vibrant speed stripe & graffiti accent waves
      ctx.fillStyle = stripeHex;
      ctx.fillRect(0, 142, 512, 34);
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, 176, 512, 12);

      // Playful stylized street-art star/lightning decals
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.moveTo(40, 185); ctx.lineTo(135, 130); ctx.lineTo(160, 185);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(310, 185); ctx.lineTo(420, 126); ctx.lineTo(455, 185);
      ctx.closePath(); ctx.fill();

      // Framed glossy metro windows & sliding doors
      for (let i = 0; i < 4; i++) {
        const wx = 26 + i * 122;
        // Window frame
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.roundRect(wx, 34, 92, 84, 14);
        ctx.fill();
        // Reflective sky glass
        const wg = ctx.createLinearGradient(wx, 34, wx + 92, 118);
        wg.addColorStop(0, "#7DD3FC");
        wg.addColorStop(0.45, "#0284C7");
        wg.addColorStop(1, "#1E3A8A");
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.roundRect(wx + 6, 40, 80, 72, 10);
        ctx.fill();
        // Diagonal glass reflection shine
        ctx.fillStyle = "rgba(255,255,255,0.34)";
        ctx.beginPath();
        ctx.moveTo(wx + 14, 42); ctx.lineTo(wx + 42, 42);
        ctx.lineTo(wx + 24, 110); ctx.lineTo(wx + 10, 110);
        ctx.closePath(); ctx.fill();
      }

      // Vertical door panel seams
      ctx.strokeStyle = "rgba(15,23,42,0.45)";
      ctx.lineWidth = 4;
      [135, 256, 378].forEach(dx => {
        ctx.beginPath(); ctx.moveTo(dx, 14); ctx.lineTo(dx, 240); ctx.stroke();
      });

      const tex = finalize(c, 1, 1, true);
      cache.set(key, tex);
      return tex;
    }

    function getBuildingTexture(wallHex, trimHex, windowHex, isNight = false) {
      const key = `bld_${wallHex}_${trimHex}_${windowHex}_${isNight ? 1 : 0}`;
      if (cache.has(key)) return cache.get(key);
      const c = makeCanvas(512, 512);
      const ctx = c.getContext("2d");

      ctx.fillStyle = wallHex;
      ctx.fillRect(0, 0, 512, 512);

      // Subtle architectural brick/panel horizontal bands
      ctx.fillStyle = "rgba(0,0,0,0.06)";
      for (let y = 0; y < 512; y += 24) ctx.fillRect(0, y, 512, 4);

      // Decorative trim cornice bands
      ctx.fillStyle = trimHex;
      ctx.fillRect(0, 0, 512, 22);
      ctx.fillRect(0, 248, 512, 14);
      ctx.fillRect(0, 488, 512, 24);

      // Multi-story framed windows with sills & glowing interiors
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 3; col++) {
          const x = 44 + col * 154;
          const y = 44 + row * 112;
          ctx.fillStyle = "#1E293B";
          ctx.beginPath(); ctx.roundRect(x - 6, y - 6, 108, 76, 8); ctx.fill();
          const wg = ctx.createLinearGradient(x, y, x, y + 64);
          if (isNight) {
            wg.addColorStop(0, windowHex);
            wg.addColorStop(1, "#F59E0B");
          } else {
            wg.addColorStop(0, "#BAE6FD");
            wg.addColorStop(0.6, windowHex);
            wg.addColorStop(1, "#1D4ED8");
          }
          ctx.fillStyle = wg;
          ctx.beginPath(); ctx.roundRect(x, y, 96, 64, 5); ctx.fill();
          // Mullions
          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.fillRect(x + 46, y, 4, 64);
          ctx.fillRect(x, y + 30, 96, 4);
          // Window sill
          ctx.fillStyle = trimHex;
          ctx.fillRect(x - 10, y + 64, 116, 10);
        }
      }

      const tex = finalize(c, 1, 1, true);
      cache.set(key, tex);
      return tex;
    }

    function makeGateSignTexture(numText, bgHex, selected) {
      const c = makeCanvas(512, 256);
      const ctx = c.getContext("2d");

      // Rich glossy 3D rounded sign plaque
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, bgHex);
      grad.addColorStop(1, "#111827");
      ctx.fillStyle = bgHex;
      ctx.beginPath();
      ctx.roundRect(12, 12, 488, 232, 44);
      ctx.fill();

      // Subtle glossy highlight on top half
      const shine = ctx.createLinearGradient(0, 12, 0, 130);
      shine.addColorStop(0, "rgba(255,255,255,0.42)");
      shine.addColorStop(1, "rgba(255,255,255,0.02)");
      ctx.fillStyle = shine;
      ctx.beginPath();
      ctx.roundRect(24, 22, 464, 102, 34);
      ctx.fill();

      // Crisp border
      ctx.strokeStyle = selected ? "#FDE047" : "#FFFFFF";
      ctx.lineWidth = selected ? 18 : 13;
      ctx.beginPath();
      ctx.roundRect(16, 16, 480, 224, 42);
      ctx.stroke();

      // Bold ultra-legible number
      const str = String(numText);
      const fSize = str.length >= 3 ? 132 : (str.length === 2 ? 156 : 168);
      ctx.font = `900 ${fSize}px Rubik, Heebo, "Segoe UI", Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
      ctx.fillText(str, 256, 140);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(str, 256, 132);

      const tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
      return tex;
    }

    function makePowerUpIconTexture(emoji, bgHex) {
      const key = `pu_${emoji}_${bgHex}`;
      if (cache.has(key)) return cache.get(key);
      const c = makeCanvas(256, 256);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#FFFDF7";
      ctx.beginPath(); ctx.arc(128, 128, 114, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = bgHex;
      ctx.lineWidth = 18;
      ctx.stroke();
      ctx.font = "130px Segoe UI Emoji, Apple Color Emoji, Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(emoji, 128, 136);
      const tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      cache.set(key, tex);
      return tex;
    }

    function wrapCanvasLines(ctx, text, maxWidth, maxLines = 2) {
      const words = String(text || "").trim().split(/\s+/).filter(Boolean);
      if (!words.length) return [];
      const lines = [];
      let cur = words[0];
      for (let i = 1; i < words.length; i++) {
        const test = cur + " " + words[i];
        if (ctx.measureText(test).width <= maxWidth) {
          cur = test;
        } else {
          lines.push(cur);
          cur = words[i];
          if (lines.length === maxLines - 1) {
            const rest = words.slice(i).join(" ");
            lines.push(rest);
            return lines;
          }
        }
      }
      lines.push(cur);
      return lines.slice(0, maxLines);
    }

    function makeCardRevealTexture(card) {
      const W = 560, H = 740;
      const c = makeCanvas(W, H);
      const ctx = c.getContext("2d");
      const rBorder = (card && card.rarityBorder) || "#FACC15";
      const rBg = (card && card.rarityBg) || "#FEF3C7";
      const rColor = (card && card.rarityColor) || "#B45309";
      const rLabel = (card && card.rarityLabel) || "אגדי";
      const rStars = (card && card.rarityStars) || "★★★★★";
      const reasonText = (card && (card.earnReason || card.req)) || "הישג חדש נפתח!";

      // Radiant metallic outer border
      const outerGrad = ctx.createLinearGradient(0, 0, W, H);
      outerGrad.addColorStop(0, rBorder);
      outerGrad.addColorStop(0.5, "#FFFFFF");
      outerGrad.addColorStop(1, rColor);
      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.roundRect(10, 10, W - 20, H - 20, 48);
      ctx.fill();

      // Inner card body
      const innerGrad = ctx.createLinearGradient(0, 28, 0, H - 28);
      innerGrad.addColorStop(0, "#FFFFFF");
      innerGrad.addColorStop(0.58, rBg);
      innerGrad.addColorStop(1, rBorder);
      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.roundRect(28, 28, W - 56, H - 56, 36);
      ctx.fill();

      // Soft diagonal holographic sheen
      ctx.fillStyle = "rgba(255,255,255,0.40)";
      ctx.beginPath();
      ctx.moveTo(28, 210); ctx.lineTo(350, 28); ctx.lineTo(460, 28); ctx.lineTo(28, 320);
      ctx.closePath();
      ctx.fill();

      // Rarity ribbon pill at top
      ctx.fillStyle = rColor;
      ctx.beginPath();
      ctx.roundRect(66, 48, W - 132, 68, 34);
      ctx.fill();
      ctx.font = '900 34px Rubik, Heebo, "Segoe UI", Arial, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(`${rLabel}  ${rStars}`, W * 0.5, 83, W - 160);

      // Glowing medallion behind emoji
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.beginPath();
      ctx.arc(W * 0.5, 274, 126, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rBorder;
      ctx.lineWidth = 10;
      ctx.stroke();

      // Big crisp card emoji
      ctx.font = "154px Segoe UI Emoji, Apple Color Emoji, Arial";
      ctx.fillText((card && card.icon) || "🌟", W * 0.5, 288);

      // Dark high-contrast title + earn-reason panel at bottom
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.beginPath();
      ctx.roundRect(44, 434, W - 88, 248, 28);
      ctx.fill();
      ctx.strokeStyle = rBorder;
      ctx.lineWidth = 6;
      ctx.stroke();

      // Card title
      ctx.font = '900 42px Rubik, Heebo, "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText((card && card.title) || "קלף חדש!", W * 0.5, 488, W - 120);

      // Divider highlight
      ctx.fillStyle = rBorder;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(100, 524, W - 200, 4);
      ctx.globalAlpha = 1;

      // Clear achievement reason ("על מה הקלף ניתן") wrapped cleanly across 1-2 lines!
      ctx.font = '800 30px Rubik, Heebo, "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = "#FEF08A";
      const reasonLines = wrapCanvasLines(ctx, reasonText, W - 130, 2);
      if (reasonLines.length <= 1) {
        ctx.fillText(reasonLines[0] || reasonText, W * 0.5, 588, W - 120);
      } else {
        ctx.fillText(reasonLines[0], W * 0.5, 566, W - 120);
        ctx.fillText(reasonLines[1], W * 0.5, 610, W - 120);
      }

      // Subtle celebration sparkle footer
      ctx.font = '800 22px Rubik, Heebo, "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = "#BAE6FD";
      ctx.fillText("✨ קלף חדש נפתח! ✨", W * 0.5, 654, W - 120);

      const tex = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 16;
      tex.needsUpdate = true;
      return tex;
    }

    function getCharacterStyleMaps(avatarId, mainHex) {
      const key = `charStyle_${avatarId}_${mainHex}`;
      if (cache.has(key)) return cache.get(key);
      const S = 256;
      const cA = makeCanvas(S, S);
      const ctxA = cA.getContext("2d");
      const cB = makeCanvas(S, S);
      const ctxB = cB.getContext("2d");

      // Cheerful stylized Brawl-Stars toy gradient base (bright top highlight -> rich mid -> warm shaded bottom)
      const grad = ctxA.createLinearGradient(0, 0, 0, S);
      grad.addColorStop(0.0, "#FFFFFF");
      grad.addColorStop(0.18, mainHex);
      grad.addColorStop(0.82, mainHex);
      grad.addColorStop(1.0, "#0F172A");
      ctxA.fillStyle = mainHex;
      ctxA.fillRect(0, 0, S, S);
      ctxA.globalAlpha = 0.20;
      ctxA.fillStyle = grad;
      ctxA.fillRect(0, 0, S, S);
      ctxA.globalAlpha = 1;

      ctxB.fillStyle = "#808080";
      ctxB.fillRect(0, 0, S, S);

      if (avatarId === "dragon") {
        // Friendly rounded painted cartoon dragon scales!
        for (let row = 0; row < 12; row++) {
          const y = row * 24;
          const ox = (row % 2) * 16;
          for (let col = -1; col < 10; col++) {
            const x = col * 32 + ox;
            ctxA.strokeStyle = "rgba(6, 78, 59, 0.24)";
            ctxA.lineWidth = 3;
            ctxA.beginPath();
            ctxA.arc(x, y, 15, 0.15 * Math.PI, 0.85 * Math.PI);
            ctxA.stroke();
            ctxA.fillStyle = "rgba(167, 243, 208, 0.16)";
            ctxA.beginPath();
            ctxA.arc(x, y - 3, 9, 0, Math.PI * 2);
            ctxA.fill();

            ctxB.fillStyle = "#B4B4B4";
            ctxB.beginPath();
            ctxB.arc(x, y, 12, 0, Math.PI * 2);
            ctxB.fill();
          }
        }
      } else if (avatarId === "owl") {
        // Painted cartoon scalloped feathers!
        for (let row = 0; row < 10; row++) {
          const y = row * 28;
          const ox = (row % 2) * 18;
          for (let col = -1; col < 9; col++) {
            const x = col * 36 + ox;
            ctxA.fillStyle = row % 2 === 0 ? "rgba(237, 233, 254, 0.16)" : "rgba(76, 29, 149, 0.15)";
            ctxA.beginPath();
            ctxA.arc(x, y, 14, 0, Math.PI);
            ctxA.fill();
            ctxB.fillStyle = "#A4A4A4";
            ctxB.beginPath();
            ctxB.arc(x, y, 12, 0, Math.PI);
            ctxB.fill();
          }
        }
      } else if (avatarId === "unicorn") {
        // Magical pearlescent pastel vinyl shimmer + painted stars!
        const rGrad = ctxA.createLinearGradient(0, 0, S, S);
        rGrad.addColorStop(0, "rgba(244, 114, 182, 0.18)");
        rGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.15)");
        rGrad.addColorStop(1, "rgba(192, 132, 252, 0.18)");
        ctxA.fillStyle = rGrad;
        ctxA.fillRect(0, 0, S, S);
        for (let i = 0; i < 24; i++) {
          const sx = ((i * 67) % 230) + 12;
          const sy = ((i * 97) % 230) + 12;
          ctxA.fillStyle = i % 2 === 0 ? "rgba(250, 204, 21, 0.35)" : "rgba(244, 114, 182, 0.32)";
          ctxA.beginPath();
          ctxA.arc(sx, sy, 3.2, 0, Math.PI * 2);
          ctxA.fill();
        }
      } else if (avatarId === "astronaut") {
        // Crisp toy spacesuit quilted panel seams!
        ctxA.strokeStyle = "rgba(100, 116, 139, 0.25)";
        ctxA.lineWidth = 3;
        ctxB.strokeStyle = "#484848";
        ctxB.lineWidth = 4;
        for (let p = 32; p < S; p += 64) {
          ctxA.beginPath(); ctxA.moveTo(0, p); ctxA.lineTo(S, p); ctxA.stroke();
          ctxB.beginPath(); ctxB.moveTo(0, p); ctxB.lineTo(S, p); ctxB.stroke();
          ctxA.beginPath(); ctxA.moveTo(p, 0); ctxA.lineTo(p, S); ctxA.stroke();
          ctxB.beginPath(); ctxB.moveTo(p, 0); ctxB.lineTo(p, S); ctxB.stroke();
        }
      } else if (avatarId === "cat") {
        // Sleek woven shinobi fabric diamond pattern!
        ctxA.strokeStyle = "rgba(129, 140, 248, 0.18)";
        ctxA.lineWidth = 2;
        ctxB.strokeStyle = "#9E9E9E";
        ctxB.lineWidth = 2;
        for (let i = -S; i < S * 2; i += 28) {
          ctxA.beginPath(); ctxA.moveTo(i, 0); ctxA.lineTo(i + S, S); ctxA.stroke();
          ctxA.beginPath(); ctxA.moveTo(i, S); ctxA.lineTo(i + S, 0); ctxA.stroke();
          ctxB.beginPath(); ctxB.moveTo(i, 0); ctxB.lineTo(i + S, S); ctxB.stroke();
        }
      } else {
        // Soft painted plush toy strokes for Fox, Lion, Panda, Penguin!
        for (let i = 0; i < 160; i++) {
          const fx = (i * 53) % S;
          const fy = (i * 89) % S;
          ctxA.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.11)" : "rgba(15,23,42,0.06)";
          ctxA.beginPath();
          ctxA.ellipse(fx, fy, 4, 11, 0.08, 0, Math.PI * 2);
          ctxA.fill();
          ctxB.fillStyle = i % 2 === 0 ? "#969696" : "#6E6E6E";
          ctxB.beginPath();
          ctxB.ellipse(fx, fy, 3, 9, 0.08, 0, Math.PI * 2);
          ctxB.fill();
        }
      }

      const out = {
        map: finalize(cA, 1, 1, true),
        bumpMap: finalize(cB, 1, 1, false)
      };
      cache.set(key, out);
      return out;
    }

    return {
      getBallastTexture,
      getBallastBumpTexture,
      getGroundTexture,
      getSidewalkTexture,
      getCurbTexture,
      getCurbSideTexture,
      getWoodTexture,
      getTrainTexture,
      getBuildingTexture,
      makeGateSignTexture,
      makePowerUpIconTexture,
      makeCardRevealTexture,
      getCharacterStyleMaps
    };
  })();

  const assetListeners = new Set();
  function notifyAssetChange() {
    assetListeners.forEach(fn => {
      try { fn(); } catch (_) {}
    });
  }

  /* ==========================================================================
     1B. REAL HDRI IBL ENVIRONMENT MANAGER (PMREM + INSTANT ROOM FALLBACK)
  ========================================================================== */
  const EnvForge = (() => {
    const HDRI_URL = "assets/hdri/venice_sunset_1k.hdr";
    let hdrTexture = null;
    let loadStarted = false;
    let hdriLoaded = false;
    const targets = [];

    function applyTextureToTarget(target, tex) {
      if (!target || !target.renderer || !target.scene) return;
      try {
        const pmrem = new THREE.PMREMGenerator(target.renderer);
        pmrem.compileEquirectangularShader();
        const envRT = pmrem.fromEquirectangular(tex);
        if (target.prevEnvTex && target.prevEnvTex !== envRT.texture) {
          target.prevEnvTex.dispose();
        }
        target.scene.environment = envRT.texture;
        if ("environmentIntensity" in target.scene) {
          target.scene.environmentIntensity = target.intensity;
        }
        target.prevEnvTex = envRT.texture;
        pmrem.dispose();
      } catch (err) {
        console.warn("HDRI PMREM apply failed:", err);
      }
    }

    function startLoad() {
      if (loadStarted) return;
      loadStarted = true;
      const LoaderCtor = global.HDRLoader || global.RGBELoader;
      if (!LoaderCtor) return;
      try {
        const loader = new LoaderCtor();
        loader.load(
          HDRI_URL,
          (tex) => {
            tex.mapping = THREE.EquirectangularReflectionMapping;
            hdrTexture = tex;
            hdriLoaded = true;
            for (const t of targets) {
              applyTextureToTarget(t, tex);
            }
            notifyAssetChange();
          },
          undefined,
          (err) => {
            console.warn("HDRI load fallback to RoomEnvironment:", err);
          }
        );
      } catch (err) {
        console.warn("HDRI loader init failed:", err);
      }
    }

    function attachToScene(renderer, scene, opts = {}) {
      const intensity = opts.intensity !== undefined ? opts.intensity : 1.0;
      const target = { renderer, scene, intensity, prevEnvTex: null };
      if (global.RoomEnvironment) {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envRT = pmrem.fromScene(new global.RoomEnvironment(), 0.04);
        scene.environment = envRT.texture;
        if ("environmentIntensity" in scene) {
          scene.environmentIntensity = intensity;
        }
        target.prevEnvTex = envRT.texture;
        pmrem.dispose();
      }
      targets.push(target);
      if (hdrTexture) {
        applyTextureToTarget(target, hdrTexture);
      } else {
        startLoad();
      }
    }

    return {
      attachToScene,
      isLoaded: () => hdriLoaded,
      getUrl: () => HDRI_URL
    };
  })();

  /* ==========================================================================
     1C. GLTF / .GLB RIGGED CHARACTER ASSET PIPELINE (SKELETAL + MORPH + MIXER)
         Plug-and-play registry: add any Blender/Mixamo .glb character below!
  ========================================================================== */
  const GLB_CHARACTER_CONFIGS = {
    robot: {
      url: "assets/models/RobotExpressive.glb",
      targetHeight: 2.02,
      yawOffset: 0,
      torsoAnchor: [0, 0.52, 0],
      torsoScale: 0.90,
      headAnchor: [0, 1.62, 0.02],
      headScale: 0.86,
      envMapIntensity: 1.28,
      runTimeScale: 1.08,
      morphHead: "Head",
      clips: {
        idle: "Idle",
        run: "Running",
        walk: "Walking",
        jump: "Jump",
        cheer: "ThumbsUp",
        celebrate: "Dance",
        zap: "No",
        fall: "Death",
        tricks: ["Wave", "ThumbsUp", "Dance", "Jump"]
      }
    }
  };

  const ModelForge = (() => {
    const cache = new Map();
    const loading = new Set();

    function isGLBCharacter(avatarId) {
      return Boolean(GLB_CHARACTER_CONFIGS[avatarId] && global.GLTFLoader);
    }

    function load(avatarId) {
      const cfg = GLB_CHARACTER_CONFIGS[avatarId];
      if (!cfg || !global.GLTFLoader || cache.has(avatarId) || loading.has(avatarId)) return;
      loading.add(avatarId);
      const loader = new global.GLTFLoader();
      loader.load(
        cfg.url,
        (gltf) => {
          loading.delete(avatarId);
          gltf.scene.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const safeH = Math.max(0.001, size.y);
          const normScale = cfg.targetHeight / safeH;
          const normOffset = new THREE.Vector3(
            -center.x * normScale,
            -box.min.y * normScale,
            -center.z * normScale
          );
          cache.set(avatarId, { gltf, cfg, normScale, normOffset });
          notifyAssetChange();
        },
        undefined,
        (err) => {
          loading.delete(avatarId);
          console.warn("GLB model load failed for " + avatarId + " (falling back to procedural 3D):", err);
        }
      );
    }

    function preloadAll() {
      Object.keys(GLB_CHARACTER_CONFIGS).forEach(id => load(id));
    }

    function getKeyTag(avatarId) {
      if (!isGLBCharacter(avatarId)) return "proc";
      if (!cache.has(avatarId)) {
        load(avatarId);
        return "proc";
      }
      return "glb";
    }

    function createInstance(avatarId) {
      if (!isGLBCharacter(avatarId)) return null;
      const entry = cache.get(avatarId);
      if (!entry) {
        load(avatarId);
        return null;
      }
      const { gltf, cfg, normScale, normOffset } = entry;
      const cloned = (global.SkeletonUtils && typeof global.SkeletonUtils.clone === "function")
        ? global.SkeletonUtils.clone(gltf.scene)
        : gltf.scene.clone(true);

      let morphMesh = null;
      cloned.traverse(obj => {
        if (obj.isMesh || obj.isSkinnedMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.isSkinnedMesh) obj.frustumCulled = false;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach(m => {
            if (!m) return;
            if ("envMapIntensity" in m) m.envMapIntensity = cfg.envMapIntensity || 1.15;
            m.needsUpdate = true;
          });
          if (cfg.morphHead && obj.morphTargetDictionary && obj.morphTargetInfluences) {
            if (obj.name.includes(cfg.morphHead) || !morphMesh) {
              morphMesh = obj;
            }
          }
        }
      });

      const wrapper = new THREE.Group();
      cloned.scale.setScalar(normScale);
      cloned.position.copy(normOffset);
      if (cfg.yawOffset) cloned.rotation.y = cfg.yawOffset;
      wrapper.add(cloned);

      const mixer = new THREE.AnimationMixer(cloned);
      const actions = {};
      for (const clip of (gltf.animations || [])) {
        actions[clip.name] = mixer.clipAction(clip);
      }

      const inst = {
        wrapper,
        model: cloned,
        cfg,
        mixer,
        actions,
        morphMesh,
        activeName: null,
        activeAction: null,
        trickIdx: 0,
        lastTrickCycle: -1,
        playAction(name, opts = {}) {
          const targetName = actions[name] ? name : (actions[cfg.clips.idle] ? cfg.clips.idle : Object.keys(actions)[0]);
          if (!targetName) return;
          const next = actions[targetName];
          const timeScale = opts.timeScale !== undefined ? opts.timeScale : 1;
          next.timeScale = timeScale;
          if (this.activeName === targetName) return;
          const fade = opts.fade !== undefined ? opts.fade : 0.18;
          const loopMode = opts.loopOnce ? THREE.LoopOnce : THREE.LoopRepeat;
          next.reset();
          next.setLoop(loopMode, opts.loopOnce ? 1 : Infinity);
          next.clampWhenFinished = Boolean(opts.loopOnce);
          if (this.activeAction) {
            this.activeAction.fadeOut(fade);
            next.fadeIn(fade).play();
          } else {
            next.play();
          }
          this.activeName = targetName;
          this.activeAction = next;
        }
      };

      inst.playAction(cfg.clips.idle, { fade: 0 });
      return inst;
    }

    return {
      isGLBCharacter,
      load,
      preloadAll,
      getKeyTag,
      createInstance,
      getLoadedList: () => Array.from(cache.keys()),
      getConfiguredList: () => Object.keys(GLB_CHARACTER_CONFIGS)
    };
  })();

  // Start background preload of rigged GLB heroes right away!
  if (global.GLTFLoader) {
    ModelForge.preloadAll();
  }

  /* ==========================================================================
     2. SCULPTED ORGANIC 3D CHARACTER BUILDER (ALL 10 CHARACTERS + 28 ITEMS)
        Uses LatheGeometry, CapsuleGeometry, TubeGeometry, PBR Materials!
  ========================================================================== */
  function matStd(color, roughness = 0.42, metalness = 0.06, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  }

  function matHero(color, roughness = 0.34, metalness = 0.06, extra = {}) {
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness,
      metalness,
      clearcoat: 0.48,
      clearcoatRoughness: 0.26,
      sheen: 0.32,
      sheenRoughness: 0.58,
      envMapIntensity: 1.30,
      ...extra
    });
  }

  function matToyBody(avatarId, colorHex, roughness = 0.34, metalness = 0.05, extra = {}) {
    const maps = TexForge.getCharacterStyleMaps(avatarId, colorHex);
    return new THREE.MeshPhysicalMaterial({
      color: "#FFFFFF",
      map: maps.map,
      bumpMap: maps.bumpMap,
      bumpScale: 0.018,
      roughness,
      metalness,
      clearcoat: 0.50,
      clearcoatRoughness: 0.26,
      sheen: 0.35,
      sheenRoughness: 0.55,
      envMapIntensity: 1.32,
      ...extra
    });
  }

  function makeLatheTorso(radiusScale = 1) {
    const pts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.34 * radiusScale, 0.05),
      new THREE.Vector2(0.46 * radiusScale, 0.24),
      new THREE.Vector2(0.44 * radiusScale, 0.56),
      new THREE.Vector2(0.36 * radiusScale, 0.80),
      new THREE.Vector2(0.22 * radiusScale, 0.92),
      new THREE.Vector2(0.01, 0.95)
    ];
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.computeVertexNormals();
    return geo;
  }

  function makeSneaker(mainHex, soleHex = "#FFFFFF", accentHex = "#FACC15") {
    const g = new THREE.Group();
    // Chunky Subway Surfers rubber outsole + white cushioned midsole
    const outsole = new THREE.Mesh(
      new THREE.BoxGeometry(0.255, 0.032, 0.44),
      matHero(accentHex, 0.42, 0.08)
    );
    outsole.position.set(0, 0.016, 0.075);
    outsole.castShadow = true;
    g.add(outsole);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.055, 0.43),
      matHero(soleHex, 0.42, 0.02)
    );
    sole.position.set(0, 0.055, 0.075);
    sole.castShadow = true;
    g.add(sole);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.12, 0.15, 10, 18),
      matHero(mainHex, 0.30, 0.08)
    );
    upper.rotation.x = Math.PI * 0.5;
    upper.position.set(0, 0.125, 0.08);
    upper.scale.set(1.04, 1.0, 0.88);
    upper.castShadow = true;
    g.add(upper);

    // Glossy white toy toe-cap
    const toeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 18, 14),
      matHero(soleHex, 0.24, 0.04)
    );
    toeCap.position.set(0, 0.105, 0.23);
    toeCap.scale.set(1.02, 0.72, 0.90);
    g.add(toeCap);

    // Raised sporty sneaker tongue + 2 sculpted crisp white laces!
    const tongue = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.11, 0.04),
      matHero(accentHex, 0.35, 0.08)
    );
    tongue.position.set(0, 0.21, 0.08);
    tongue.rotation.x = -0.35;
    g.add(tongue);

    [0.12, 0.18].forEach(lz => {
      const lace = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.016, 0.11, 6, 10),
        matStd("#FFFFFF", 0.45, 0.02)
      );
      lace.rotation.z = Math.PI * 0.5;
      lace.position.set(0, 0.19 - (lz - 0.12) * 0.35, lz);
      g.add(lace);
    });

    // Side speed stripe + padded ankle collar
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.258, 0.04, 0.17),
      matHero(accentHex, 0.28, 0.16)
    );
    stripe.position.set(0, 0.125, 0.06);
    g.add(stripe);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.105, 0.032, 10, 18),
      matHero(soleHex, 0.42, 0.04)
    );
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0, 0.215, 0.0);
    g.add(collar);
    return g;
  }

  function makeCurvedTail(curvePts, radius, colorHex, tipHex = null) {
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 18, radius, 12, false),
      matStd(colorHex, 0.52, 0.02)
    );
    tube.castShadow = true;
    g.add(tube);
    if (tipHex) {
      const endPt = curvePts[curvePts.length - 1];
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.45, 16, 14),
        matStd(tipHex, 0.48, 0.02)
      );
      tip.position.copy(endPt);
      tip.scale.set(1, 1.25, 1.15);
      tip.castShadow = true;
      g.add(tip);
    }
    return g;
  }

  function addExpressiveEyes(headGroup, rig, cfg = {}) {
    const y = cfg.y ?? 0.05;
    const z = cfg.z ?? 0.44;
    const sep = cfg.sep ?? 0.175;
    const scleraCol = cfg.sclera ?? "#FFFFFF";
    const irisCol = cfg.iris ?? "#1E293B";
    const lidCol = cfg.lid ?? "#F97316";
    const browCol = cfg.brow ?? (rig.avatarId === "unicorn" ? "#9333EA" : lidCol);
    const r = cfg.r ?? 0.095;

    rig.eyelids = [];
    rig.pupils = [];
    rig.eyebrows = [];
    [-sep, sep].forEach((ex, idx) => {
      const eyeSocket = new THREE.Group();
      eyeSocket.position.set(ex, y, z);

      const sclera = new THREE.Mesh(
        new THREE.SphereGeometry(r * 1.08, 20, 18),
        new THREE.MeshPhysicalMaterial({ color: scleraCol, roughness: 0.08, metalness: 0.02, clearcoat: 0.9, clearcoatRoughness: 0.1 })
      );
      sclera.scale.set(0.96, 1.12, 0.65);
      eyeSocket.add(sclera);

      const pupilGroup = new THREE.Group();
      pupilGroup.position.set(0, 0, r * 0.46);
      const irisRing = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.70, 18, 14),
        new THREE.MeshPhysicalMaterial({ color: irisCol, roughness: 0.12, metalness: 0.12, clearcoat: 0.95 })
      );
      irisRing.scale.set(1, 1.10, 0.48);
      pupilGroup.add(irisRing);

      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.42, 14, 12),
        matStd("#090D16", 0.06, 0.15)
      );
      pupil.scale.set(1, 1.08, 0.45);
      pupil.position.set(0, 0, r * 0.16);
      pupilGroup.add(pupil);

      // Dual glossy catchlights for Pixar / Brawl Stars life!
      const shine1 = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.24, 10, 10),
        new THREE.MeshBasicMaterial({ color: "#FFFFFF" })
      );
      shine1.position.set(-r * 0.22, r * 0.28, r * 0.34);
      pupilGroup.add(shine1);

      const shine2 = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.12, 8, 8),
        new THREE.MeshBasicMaterial({ color: "#FFFFFF" })
      );
      shine2.position.set(r * 0.22, -r * 0.18, r * 0.34);
      pupilGroup.add(shine2);

      eyeSocket.add(pupilGroup);
      rig.pupils.push({ group: pupilGroup, baseX: 0, baseY: 0, maxOff: r * 0.24 });

      // Expressive sculpted eyebrow above each eye
      const brow = new THREE.Mesh(
        new THREE.CapsuleGeometry(r * 0.18, r * 0.85, 6, 10),
        matStd(browCol, 0.4, 0.05)
      );
      brow.rotation.z = Math.PI * 0.5 + (idx === 0 ? 0.12 : -0.12);
      brow.position.set(0, r * 1.18, r * 0.36);
      brow.userData.baseY = r * 1.18;
      brow.userData.baseRz = brow.rotation.z;
      eyeSocket.add(brow);
      rig.eyebrows.push(brow);

      // Blinking eyelid cap
      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(r * 1.06, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        matStd(lidCol, 0.45, 0.02)
      );
      lid.scale.set(0.98, 1.1, 0.72);
      lid.rotation.x = -Math.PI * 0.48; // open by default
      eyeSocket.add(lid);
      rig.eyelids.push(lid);

      headGroup.add(eyeSocket);
    });

    if (!cfg.noCheeks) {
      const cheekMat = new THREE.MeshBasicMaterial({ color: "#FDA4AF", transparent: true, opacity: 0.48 });
      [-sep * 1.48, sep * 1.48].forEach(cx => {
        const ch = new THREE.Mesh(new THREE.SphereGeometry(r * 0.68, 12, 10), cheekMat);
        ch.scale.set(1.25, 0.72, 0.45);
        ch.position.set(cx, y - r * 1.05, z - 0.01);
        headGroup.add(ch);
      });
    }

    if (!cfg.noSmile) {
      const smileCol = cfg.smileCol || "#7C2D12";
      const smile = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.88, r * 0.16, 8, 16, Math.PI),
        matStd(smileCol, 0.35, 0.05)
      );
      smile.rotation.z = Math.PI;
      smile.position.set(0, y - r * 1.85, z + 0.06);
      headGroup.add(smile);
    }
  }

  function buildCharacter3D(avatarId = "fox", eq = {}) {
    const root = new THREE.Group();
    const rig = {
      avatarId,
      root,
      bodyPivot: new THREE.Group(),
      torso: new THREE.Group(),
      head: new THREE.Group(),
      leftArm: new THREE.Group(),
      rightArm: new THREE.Group(),
      leftLeg: new THREE.Group(),
      rightLeg: new THREE.Group(),
      tail: null,
      wingL: null,
      wingR: null,
      cape: null,
      jetFlames: [],
      board: null,
      auraGroup: null,
      shieldMesh: null,
      magnetRing: null,
      dizzyGroup: null,
      zapGroup: null,
      zapAura: null,
      cardRevealGroup: null,
      cardFaceMat: null,
      cardEdgeMat: null,
      cardHaloMat: null,
      activeCardId: null,
      eyelids: [],
      pupils: [],
      eyebrows: [],
      ears: [],
      extraAnim: {},
      blinkTimer: 2.5,
      eyeLookTimer: 1.6,
      eyeTargetX: 0,
      eyeTargetY: 0,
      hasBoard: false,
      isGLB: false,
      glb: null
    };

    const PALS = {
      fox:       { main: "#F97316", dark: "#9A3412", belly: "#FFF7ED", shoe: "#2563EB", accent: "#FACC15" },
      unicorn:   { main: "#FFFFFF", dark: "#CBD5E1", belly: "#FCE7F3", shoe: "#EC4899", accent: "#38BDF8" },
      lion:      { main: "#FBBF24", dark: "#B45309", belly: "#FEF3C7", shoe: "#DC2626", accent: "#FDE047" },
      robot:     { main: "#60A5FA", dark: "#1E3A8A", belly: "#0F172A", shoe: "#2563EB", accent: "#34D399" },
      panda:     { main: "#FFFFFF", dark: "#1F2937", belly: "#F8FAFC", shoe: "#10B981", accent: "#FACC15" },
      dragon:    { main: "#10B981", dark: "#065F46", belly: "#FEF08A", shoe: "#7C3AED", accent: "#F59E0B" },
      astronaut: { main: "#F8FAFC", dark: "#64748B", belly: "#E2E8F0", shoe: "#2563EB", accent: "#F59E0B" },
      owl:       { main: "#7C3AED", dark: "#4C1D95", belly: "#EDE9FE", shoe: "#F59E0B", accent: "#FACC15" },
      penguin:   { main: "#1E3A8A", dark: "#0F172A", belly: "#FFFFFF", shoe: "#F97316", accent: "#EF4444" },
      cat:       { main: "#312E81", dark: "#1E1B4B", belly: "#4338CA", shoe: "#EF4444", accent: "#FACC15" }
    };
    const pal = PALS[avatarId] || PALS.fox;

    root.add(rig.bodyPivot);

    const glbInst = ModelForge.createInstance(avatarId);
    if (glbInst) {
      rig.isGLB = true;
      rig.glb = glbInst;
      rig.bodyPivot.add(glbInst.wrapper);
      const tAnc = glbInst.cfg.torsoAnchor || [0, 0.52, 0];
      const hAnc = glbInst.cfg.headAnchor || [0, 1.56, 0];
      rig.torso.position.set(tAnc[0], tAnc[1], tAnc[2]);
      rig.torso.scale.setScalar(glbInst.cfg.torsoScale || 1);
      rig.head.position.set(hAnc[0], hAnc[1], hAnc[2]);
      rig.head.scale.setScalar(glbInst.cfg.headScale || 1);
      rig.bodyPivot.add(rig.torso, rig.head);
    } else {

    // --- 1. SCULPTED LEGS + SUBWAY SURFERS SNEAKERS ---
    const legCol = avatarId === "panda" ? "#1F2937" : (avatarId === "owl" ? "#F59E0B" : pal.main);
    [[-0.20, rig.leftLeg], [0.20, rig.rightLeg]].forEach(([lx, legG]) => {
      legG.position.set(lx, 0.56, 0);
      const thigh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.115, 0.24, 10, 18),
        matStd(legCol, 0.45, 0.04)
      );
      thigh.position.set(0, -0.22, 0);
      thigh.castShadow = true;
      legG.add(thigh);

      const shoe = makeSneaker(pal.shoe, "#FFFFFF", pal.accent);
      shoe.position.set(0, -0.55, 0);
      legG.add(shoe);

      rig.bodyPivot.add(legG);
    });

    // --- 2. SCULPTED ORGANIC TORSO (SATIN CLEARCOAT PBR) ---
    rig.torso.position.set(0, 0.50, 0);
    rig.bodyPivot.add(rig.torso);

    if (avatarId === "robot") {
      // Sleek beveled sci-fi robot body
      const chest = new THREE.Mesh(
        new THREE.CylinderGeometry(0.40, 0.34, 0.84, 24),
        matHero(pal.main, 0.22, 0.52)
      );
      chest.position.set(0, 0.44, 0);
      chest.scale.set(1.05, 1, 0.82);
      chest.castShadow = true;
      rig.torso.add(chest);

      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.32, 0.08),
        matStd("#0F172A", 0.15, 0.5, { emissive: "#064E3B", emissiveIntensity: 0.45 })
      );
      screen.position.set(0, 0.48, 0.31);
      rig.torso.add(screen);

      // Glowing emerald × emblem (pulses during idle/actions!)
      const crossMat = matStd("#34D399", 0.2, 0.1, { emissive: "#34D399", emissiveIntensity: 0.85 });
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.03), crossMat);
      b1.position.set(0, 0.48, 0.355); b1.rotation.z = Math.PI * 0.25;
      const b2 = b1.clone(); b2.rotation.z = -Math.PI * 0.25;
      rig.torso.add(b1, b2);
      rig.extraAnim.robotChestMat = crossMat;
    } else {
      const torsoMesh = new THREE.Mesh(
        makeLatheTorso(1.0),
        matToyBody(avatarId, pal.main, 0.34, 0.05)
      );
      torsoMesh.scale.set(1.02, 1.0, 0.88);
      torsoMesh.castShadow = true;
      torsoMesh.receiveShadow = true;
      rig.torso.add(torsoMesh);

      if (avatarId !== "cat" && avatarId !== "astronaut") {
        const belly = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 22, 18),
          matHero(pal.belly, 0.36, 0.03)
        );
        belly.position.set(0, 0.42, 0.19);
        belly.scale.set(0.88, 1.12, 0.72);
        rig.torso.add(belly);
      }
    }

    // Character-specific Torso Sculpt Details (rich toy-like Brawl Stars outfit layers!)
    if (avatarId === "fox") {
      // Sporty blue adventurer hoodie-vest trim + gold star zipper emblem + cozy striped scarf!
      const vestTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.415, 0.052, 12, 28),
        matHero("#1D4ED8", 0.34, 0.12)
      );
      vestTrim.rotation.x = Math.PI * 0.5;
      vestTrim.position.set(0, 0.20, 0);
      rig.torso.add(vestTrim);
      const pouch = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, 0.11),
        matHero("#92400E", 0.40, 0.08)
      );
      pouch.position.set(0.34, 0.22, 0.18);
      pouch.rotation.y = 0.55;
      rig.torso.add(pouch);
      const starPin = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.072, 0),
        matHero("#FACC15", 0.18, 0.72, { emissive: "#F59E0B", emissiveIntensity: 0.32 })
      );
      starPin.position.set(0, 0.64, 0.38);
      rig.torso.add(starPin);

      const scarf = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.09, 16, 30),
        matHero("#2563EB", 0.36, 0.08)
      );
      scarf.rotation.x = Math.PI * 0.5;
      scarf.position.set(0, 0.84, 0.02);
      scarf.castShadow = true;
      rig.torso.add(scarf);
      const scarfStripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.325, 0.028, 10, 28),
        matHero("#FACC15", 0.30, 0.25)
      );
      scarfStripe.rotation.x = Math.PI * 0.5;
      scarfStripe.position.set(0, 0.86, 0.03);
      rig.torso.add(scarfStripe);
      const foxScarfTail = new THREE.Group();
      foxScarfTail.position.set(-0.18, 0.82, -0.26);
      const tailMeshS = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.32, 8, 14), matHero("#3B82F6", 0.36, 0.08));
      tailMeshS.position.set(0, -0.14, -0.14);
      tailMeshS.rotation.x = 0.92;
      foxScarfTail.add(tailMeshS);
      rig.torso.add(foxScarfTail);
      rig.extraAnim.scarfTail = foxScarfTail;
    } else if (avatarId === "unicorn") {
      // Magical pastel collar ribbon + glowing star medallion!
      const ribbon = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.062, 14, 28),
        matHero("#EC4899", 0.28, 0.15)
      );
      ribbon.rotation.x = Math.PI * 0.5;
      ribbon.position.set(0, 0.82, 0.02);
      rig.torso.add(ribbon);
      const charm = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.085, 0),
        matHero("#FDE047", 0.16, 0.65, { emissive: "#F59E0B", emissiveIntensity: 0.45 })
      );
      charm.position.set(0, 0.72, 0.35);
      rig.torso.add(charm);
    } else if (avatarId === "lion") {
      // Royal crimson hero collar + embossed gold sun medallion!
      const royalCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.075, 14, 28),
        matHero("#DC2626", 0.34, 0.12)
      );
      royalCollar.rotation.x = Math.PI * 0.5;
      royalCollar.position.set(0, 0.78, 0.01);
      rig.torso.add(royalCollar);
      const medallion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.105, 0.045, 20),
        matHero("#FACC15", 0.18, 0.78, { emissive: "#D97706", emissiveIntensity: 0.25 })
      );
      medallion.rotation.x = Math.PI * 0.5;
      medallion.position.set(0, 0.68, 0.38);
      rig.torso.add(medallion);
    } else if (avatarId === "panda") {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.37, 0.11, 14, 28),
        matHero("#1F2937", 0.42, 0.04)
      );
      band.rotation.x = Math.PI * 0.5;
      band.position.set(0, 0.74, 0);
      rig.torso.add(band);
      // Bright emerald-and-gold martial-arts waist sash!
      const sash = new THREE.Mesh(
        new THREE.TorusGeometry(0.41, 0.055, 12, 28),
        matHero("#10B981", 0.34, 0.08)
      );
      sash.rotation.x = Math.PI * 0.5;
      sash.position.set(0, 0.28, 0);
      rig.torso.add(sash);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), matHero("#FACC15", 0.25, 0.4));
      knot.position.set(0.18, 0.28, 0.39);
      rig.torso.add(knot);
      // Cute green bamboo sprig tucked beside panda's belt!
      const bamG = new THREE.Group();
      bamG.position.set(-0.34, 0.48, 0.24);
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.42, 10), matHero("#16A34A", 0.34));
      stalk.rotation.z = 0.26;
      const leaf1 = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), matHero("#22C55E", 0.34));
      leaf1.scale.set(1.6, 0.42, 0.5); leaf1.position.set(-0.10, 0.18, 0.03); leaf1.rotation.z = 0.55;
      const leaf2 = leaf1.clone();
      leaf2.position.set(0.04, 0.12, -0.02); leaf2.rotation.z = -0.45;
      bamG.add(stalk, leaf1, leaf2);
      rig.torso.add(bamG);
      rig.extraAnim.bamboo = bamG;
    } else if (avatarId === "owl") {
      // Scholarly crimson-gold bow-tie + layered chest feather scallops!
      const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), matHero("#FACC15", 0.22, 0.5));
      bowCenter.position.set(0, 0.77, 0.35);
      rig.torso.add(bowCenter);
      [-0.10, 0.10].forEach((bx, idx) => {
        const wingB = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 10), matHero("#EF4444", 0.32));
        wingB.rotation.z = idx === 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        wingB.position.set(bx, 0.77, 0.34);
        rig.torso.add(wingB);
      });
    } else if (avatarId === "penguin") {
      const scarf = new THREE.Mesh(
        new THREE.TorusGeometry(0.33, 0.095, 14, 28),
        matHero("#EF4444", 0.38, 0.05)
      );
      scarf.rotation.x = Math.PI * 0.5;
      scarf.position.set(0, 0.83, 0.02);
      rig.torso.add(scarf);
      const scarfBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.336, 0.028, 10, 28),
        matHero("#FFFFFF", 0.38, 0.02)
      );
      scarfBand.rotation.x = Math.PI * 0.5;
      scarfBand.position.set(0, 0.85, 0.03);
      rig.torso.add(scarfBand);
      // Glossy gold winter coat buttons!
      [0.54, 0.36].forEach(by => {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), matHero("#FACC15", 0.2, 0.6));
        btn.position.set(0, by, 0.40);
        rig.torso.add(btn);
      });
      const scarfTailPivot = new THREE.Group();
      scarfTailPivot.position.set(0.22, 0.76, 0.28);
      const scarfTail = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.072, 0.24, 8, 14),
        matHero("#EF4444", 0.40, 0.04)
      );
      scarfTail.position.set(0, -0.12, 0.02);
      scarfTail.rotation.z = -0.18;
      scarfTailPivot.add(scarfTail);
      rig.torso.add(scarfTailPivot);
      rig.extraAnim.scarfTail = scarfTailPivot;
    } else if (avatarId === "cat") {
      // Crossed crimson shinobi chest straps + golden shuriken belt buckle!
      [-1, 1].forEach(dir => {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.62, 0.05), matHero("#DC2626", 0.36, 0.08));
        strap.position.set(0, 0.56, 0.37);
        strap.rotation.z = dir * 0.52;
        rig.torso.add(strap);
      });
      const belt = new THREE.Mesh(
        new THREE.TorusGeometry(0.41, 0.068, 12, 28),
        matHero("#EF4444", 0.36, 0.1)
      );
      belt.rotation.x = Math.PI * 0.5;
      belt.position.set(0, 0.36, 0);
      rig.torso.add(belt);
      const buckle = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.10, 0),
        matHero("#FACC15", 0.18, 0.78)
      );
      buckle.scale.set(1, 1, 0.45);
      buckle.position.set(0, 0.36, 0.44);
      rig.torso.add(buckle);
    } else if (avatarId === "dragon") {
      // 3 sculpted golden armored belly ribs + glowing fire gem + golden dorsal ridge spikes!
      [0.62, 0.44, 0.26].forEach((ry, idx) => {
        const rib = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.052, 0.26 - idx * 0.02, 8, 12),
          matHero("#FDE047", 0.28, 0.22)
        );
        rib.rotation.z = Math.PI * 0.5;
        rib.position.set(0, ry, 0.37 - idx * 0.01);
        rig.torso.add(rib);
      });
      const fireGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.075, 0),
        matHero("#FB923C", 0.15, 0.45, { emissive: "#EA580C", emissiveIntensity: 0.65 })
      );
      fireGem.position.set(0, 0.76, 0.36);
      rig.torso.add(fireGem);
      [0.72, 0.52, 0.32].forEach((sy, idx) => {
        const sp = new THREE.Mesh(
          new THREE.ConeGeometry(0.085 - idx * 0.01, 0.22, 12),
          matHero("#F59E0B", 0.26, 0.25)
        );
        sp.rotation.x = -Math.PI * 0.55;
        sp.position.set(0, sy, -0.40);
        sp.castShadow = true;
        rig.torso.add(sp);
      });
      // Built-in sculpted emerald-violet dragon wings (shown unless custom back accessory is worn!)
      if (!eq.back) {
        [[-0.18, 1], [0.18, -1]].forEach(([wx, side]) => {
          const wg = new THREE.Group();
          wg.position.set(wx, 0.64, -0.32);
          const armBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.42, 6, 10), matHero("#059669", 0.36));
          armBar.rotation.z = side * 0.95;
          armBar.position.set(-side * 0.22, 0.14, -0.04);
          const mem = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 14, 10),
            matHero("#A855F7", 0.34, 0.08, { emissive: "#7C3AED", emissiveIntensity: 0.15 })
          );
          mem.scale.set(1.25, 0.68, 0.14);
          mem.position.set(-side * 0.34, 0.02, -0.05);
          mem.rotation.z = -side * 0.22;
          wg.add(armBar, mem);
          rig.torso.add(wg);
          if (side === 1) rig.extraAnim.dragonWingL = wg;
          else rig.extraAnim.dragonWingR = wg;
        });
      }
    } else if (avatarId === "astronaut") {
      // Chest control unit
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.26, 0.10),
        matStd("#CBD5E1", 0.35, 0.25)
      );
      panel.position.set(0, 0.52, 0.38);
      rig.torso.add(panel);
      const redMat = matStd("#EF4444", 0.2, 0.1, { emissive: "#EF4444", emissiveIntensity: 0.5 });
      const grnMat = matStd("#10B981", 0.2, 0.1, { emissive: "#10B981", emissiveIntensity: 0.5 });
      const bRed = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), redMat);
      bRed.position.set(-0.09, 0.52, 0.44);
      const bGrn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), grnMat);
      bGrn.position.set(0.09, 0.52, 0.44);
      rig.torso.add(bRed, bGrn);
      rig.extraAnim.astroRedMat = redMat;
      rig.extraAnim.astroGrnMat = grnMat;
      // Detailed Oxygen Life-Support Backpack + Mini Cyan Thrusters
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.58, 0.26),
        matHero("#E2E8F0", 0.30, 0.24)
      );
      pack.position.set(0, 0.54, -0.42);
      pack.castShadow = true;
      rig.torso.add(pack);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.06), matStd("#38BDF8", 0.2, 0.2, { emissive: "#38BDF8", emissiveIntensity: 0.65 }));
      bar.position.set(0, 0.72, -0.55);
      rig.torso.add(bar);
      rig.extraAnim.thrusters = [];
      [-0.14, 0.14].forEach(tx => {
        const thr = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.20, 10), new THREE.MeshBasicMaterial({ color: "#38BDF8" }));
        thr.rotation.x = Math.PI;
        thr.position.set(tx, 0.16, -0.42);
        rig.torso.add(thr);
        rig.extraAnim.thrusters.push(thr);
      });
    }

    // --- 3. SCULPTED ARMS / FLIPPERS ---
    const armCol = avatarId === "panda" ? "#1F2937" : (avatarId === "owl" ? "#6D28D9" : pal.main);
    [[-0.47, rig.leftArm, 1], [0.47, rig.rightArm, -1]].forEach(([ax, armG, side]) => {
      armG.position.set(ax, 0.76, 0);
      if (avatarId === "owl" || avatarId === "penguin") {
        const wing = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.105, 0.30, 10, 16),
          matHero(armCol, 0.38, 0.04)
        );
        wing.position.set(0, -0.18, 0);
        wing.scale.set(0.65, 1.05, 1.15);
        wing.rotation.z = side * 0.22;
        wing.castShadow = true;
        armG.add(wing);
        if (avatarId === "owl") {
          const tip = new THREE.Mesh(
            new THREE.ConeGeometry(0.09, 0.22, 10),
            matHero("#EDE9FE", 0.42, 0.04)
          );
          tip.rotation.z = Math.PI + side * 0.22;
          tip.position.set(-side * 0.06, -0.42, 0);
          armG.add(tip);
        }
      } else {
        // Rounded toy shoulder cap + painted limb + colorful wrist cuff + rounded mitten paw!
        const shoulder = new THREE.Mesh(
          new THREE.SphereGeometry(0.115, 14, 12),
          matHero(avatarId === "astronaut" ? "#2563EB" : armCol, 0.34, 0.08)
        );
        shoulder.position.set(0, 0.01, 0);
        armG.add(shoulder);

        const limb = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.098, 0.28, 10, 16),
          matHero(armCol, 0.34, 0.05)
        );
        limb.position.set(0, -0.18, 0);
        limb.rotation.z = side * 0.16;
        limb.castShadow = true;
        armG.add(limb);

        const cuff = new THREE.Mesh(
          new THREE.TorusGeometry(0.098, 0.028, 10, 18),
          matHero(pal.accent, 0.28, 0.20)
        );
        cuff.rotation.x = Math.PI * 0.5;
        cuff.position.set(-side * 0.04, -0.30, 0.01);
        armG.add(cuff);

        const hand = new THREE.Mesh(
          new THREE.SphereGeometry(0.118, 16, 14),
          matHero(avatarId === "robot" ? "#94A3B8" : pal.belly, 0.32, 0.08)
        );
        hand.position.set(-side * 0.055, -0.38, 0.02);
        hand.castShadow = true;
        armG.add(hand);
      }
      rig.torso.add(armG);
    });

    // --- 4. ORGANIC CURVED 3D TAIL ---
    if (avatarId !== "robot" && avatarId !== "astronaut" && avatarId !== "owl" && avatarId !== "penguin") {
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.22, -0.34);
      let tailMesh;
      if (avatarId === "fox") {
        tailMesh = makeCurvedTail(
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.12, -0.28), new THREE.Vector3(0, 0.38, -0.48)],
          0.11, "#F97316", "#FFF7ED"
        );
      } else if (avatarId === "unicorn") {
        tailMesh = makeCurvedTail(
          [new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(0.06, -0.04, -0.24), new THREE.Vector3(0, 0.18, -0.44)],
          0.085, "#F472B6", "#38BDF8"
        );
      } else if (avatarId === "lion") {
        tailMesh = makeCurvedTail(
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, 0.08, -0.26), new THREE.Vector3(0, 0.32, -0.44)],
          0.045, "#D97706", "#92400E"
        );
      } else if (avatarId === "dragon") {
        tailMesh = makeCurvedTail(
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.02, -0.30), new THREE.Vector3(0, 0.16, -0.58)],
          0.085, "#10B981", "#F59E0B"
        );
      } else if (avatarId === "cat") {
        tailMesh = makeCurvedTail(
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 0.18, -0.24), new THREE.Vector3(0, 0.50, -0.32)],
          0.055, "#312E81"
        );
      } else {
        // Panda fluffy tail
        tailMesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), matStd("#1F2937", 0.6));
        tailMesh.position.set(0, 0.04, -0.08);
      }
      tailPivot.add(tailMesh);
      rig.torso.add(tailPivot);
      rig.tail = tailPivot;
    }

    // --- 5. SCULPTED HEAD, FACE (+Z), EARS & HORNS ---
    rig.head.position.set(0, 1.32, 0.02);
    rig.torso.add(rig.head);

    if (avatarId === "robot") {
      const headMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.88, 0.72, 0.72),
        matHero("#93C5FD", 0.22, 0.5)
      );
      headMesh.castShadow = true;
      rig.head.add(headMesh);

      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.48, 0.08),
        matStd("#0F172A", 0.1, 0.6, { emissive: "#0C4A6E", emissiveIntensity: 0.45 })
      );
      visor.position.set(0, 0.02, 0.35);
      rig.head.add(visor);

      rig.extraAnim.robotLedMats = [];
      [-0.18, 0.18].forEach(ex => {
        const ledMat = matStd("#38BDF8", 0.1, 0.1, { emissive: "#38BDF8", emissiveIntensity: 1.1 });
        const led = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 16, 14),
          ledMat
        );
        led.position.set(ex, 0.06, 0.39);
        led.scale.set(1, 1, 0.45);
        rig.head.add(led);
        rig.extraAnim.robotLedMats.push(ledMat);
      });

      const smile = new THREE.Mesh(
        new THREE.TorusGeometry(0.12, 0.024, 10, 20, Math.PI),
        matStd("#34D399", 0.2, 0.1, { emissive: "#34D399", emissiveIntensity: 0.9 })
      );
      smile.rotation.z = Math.PI;
      smile.position.set(0, -0.08, 0.395);
      rig.head.add(smile);

      const antPivot = new THREE.Group();
      antPivot.position.set(0, 0.36, 0);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.28, 12), matStd("#1E3A8A", 0.3, 0.6));
      ant.position.set(0, 0.14, 0);
      const orbMat = matStd("#FACC15", 0.2, 0.4, { emissive: "#F59E0B", emissiveIntensity: 0.6 });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), orbMat);
      orb.position.set(0, 0.30, 0);
      antPivot.add(ant, orb);
      rig.head.add(antPivot);
      rig.extraAnim.antennaPivot = antPivot;
      rig.extraAnim.antennaOrbMat = orbMat;
    } else if (avatarId === "astronaut") {
      // Glossy rounded space helmet + reflective golden physical visor!
      const helm = new THREE.Mesh(
        new THREE.SphereGeometry(0.52, 28, 24),
        new THREE.MeshPhysicalMaterial({ color: "#F8FAFC", roughness: 0.18, metalness: 0.08, clearcoat: 0.9 })
      );
      helm.castShadow = true;
      rig.head.add(helm);

      const visor = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 26, 20, -Math.PI * 0.45, Math.PI * 0.9, Math.PI * 0.24, Math.PI * 0.52),
        new THREE.MeshPhysicalMaterial({ color: "#F59E0B", roughness: 0.08, metalness: 0.85, clearcoat: 1.0, emissive: "#92400E", emissiveIntensity: 0.2 })
      );
      visor.rotation.y = Math.PI * 0.5;
      visor.position.set(0, 0.02, 0.11);
      rig.head.add(visor);

      const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 12, 28), matStd("#2563EB", 0.3, 0.5));
      collarRing.rotation.x = Math.PI * 0.5;
      collarRing.position.set(0, -0.44, 0);
      rig.head.add(collarRing);
    } else {
      // Sculpted organic rounded toy character head (painted vinyl clearcoat PBR!)
      const headMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.50, 32, 26),
        matToyBody(avatarId, avatarId === "lion" ? "#FCD34D" : pal.main, 0.32, 0.04)
      );
      headMesh.scale.set(1.04, 0.96, 0.98);
      headMesh.castShadow = true;
      rig.head.add(headMesh);

      if (avatarId === "fox") {
        // Fluffy cream side cheek tufts + sculpted muzzle + glossy nose + tall articulated ears!
        [-0.45, 0.45].forEach((cx, ci) => {
          const fluff = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 12), matHero("#FFF7ED", 0.38));
          fluff.position.set(cx, -0.14, 0.12);
          fluff.rotation.z = ci === 0 ? 1.15 : -1.15;
          rig.head.add(fluff);
        });
        const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.26, 22, 18), matHero("#FFF7ED", 0.38));
        muzzle.position.set(0, -0.11, 0.36); muzzle.scale.set(1.15, 0.78, 0.95);
        rig.head.add(muzzle);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 12), matHero("#1F2937", 0.14, 0.18));
        nose.position.set(0, -0.05, 0.59); nose.scale.set(1.15, 0.85, 0.9);
        rig.head.add(nose);
        [-0.31, 0.31].forEach((ex, i) => {
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.46, 18), matHero("#F97316", 0.34));
          ear.position.set(ex, 0.48, 0.02); ear.rotation.z = i === 0 ? 0.26 : -0.26;
          ear.userData.baseRz = ear.rotation.z;
          ear.castShadow = true;
          const inner = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.29, 14), matHero("#FFF7ED", 0.42));
          inner.position.set(0, -0.02, 0.07);
          ear.add(inner);
          rig.head.add(ear);
          rig.ears.push(ear);
        });
        addExpressiveEyes(rig.head, rig, { y: 0.06, z: 0.44, iris: "#2563EB", lid: "#F97316", smileCol: "#7C2D12" });
      } else if (avatarId === "unicorn") {
        const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 18), matHero("#FCE7F3", 0.36));
        muzzle.position.set(0, -0.12, 0.37); muzzle.scale.set(1.1, 0.78, 0.95);
        rig.head.add(muzzle);
        // Sculpted golden spiral horn with 3 metallic ridges + orbiting magic sparkles!
        const hornMat = matHero("#FACC15", 0.14, 0.78, { emissive: "#F59E0B", emissiveIntensity: 0.36 });
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.56, 20), hornMat);
        horn.position.set(0, 0.56, 0.22); horn.rotation.x = 0.28;
        horn.castShadow = true;
        [0.10, 0.22, 0.34].forEach((hy, ri) => {
          const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.088 - ri * 0.02, 0.015, 8, 16), matHero("#FEF08A", 0.16, 0.85));
          ridge.rotation.x = Math.PI * 0.5 + 0.18;
          ridge.position.set(0, hy - 0.18, 0);
          horn.add(ridge);
        });
        rig.head.add(horn);
        rig.extraAnim.hornMat = hornMat;
        const magicRing = new THREE.Group();
        magicRing.position.set(0, 0.62, 0.24);
        for (let ms = 0; ms < 3; ms++) {
          const ma = (ms / 3) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: ms === 0 ? "#FDE047" : (ms === 1 ? "#F472B6" : "#38BDF8") }));
          sp.position.set(Math.cos(ma) * 0.22, (ms - 1) * 0.07, Math.sin(ma) * 0.22);
          magicRing.add(sp);
        }
        rig.head.add(magicRing);
        rig.extraAnim.hornMagic = magicRing;
        // Flowing pastel mane crest
        [
          { y: 0.42, z: -0.22, r: 0.18, col: "#C084FC" },
          { y: 0.22, z: -0.44, r: 0.17, col: "#38BDF8" },
          { y: 0.0, z: -0.48, r: 0.15, col: "#F472B6" }
        ].forEach(m => {
          const tuff = new THREE.Mesh(new THREE.SphereGeometry(m.r, 16, 14), matHero(m.col, 0.32));
          tuff.position.set(0, m.y, m.z);
          rig.head.add(tuff);
        });
        [-0.28, 0.28].forEach((ex, i) => {
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 14), matHero("#FFFFFF", 0.32));
          ear.position.set(ex, 0.44, -0.02); ear.rotation.z = i === 0 ? 0.3 : -0.3;
          ear.userData.baseRz = ear.rotation.z;
          rig.head.add(ear);
          rig.ears.push(ear);
        });
        addExpressiveEyes(rig.head, rig, { y: 0.06, z: 0.44, iris: "#7C3AED", lid: "#FFFFFF", smileCol: "#BE185D" });
      } else if (avatarId === "lion") {
        // Lush two-tone double-layered 16-lobe sculpted lion mane!
        const maneGroup = new THREE.Group();
        for (let m = 0; m < 14; m++) {
          const a = (m / 14) * Math.PI * 2;
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), matHero(m % 2 === 0 ? "#B45309" : "#D97706", 0.40));
          puff.position.set(Math.cos(a) * 0.45, Math.sin(a) * 0.43, -0.08);
          puff.castShadow = true;
          maneGroup.add(puff);
        }
        rig.head.add(maneGroup);
        rig.extraAnim.maneGroup = maneGroup;
        [-0.36, 0.36].forEach(ex => {
          const ear = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), matHero("#D97706", 0.38));
          ear.position.set(ex, 0.38, 0.05);
          ear.userData.baseRz = 0;
          rig.head.add(ear);
          rig.ears.push(ear);
        });
        const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), matHero("#FEF3C7", 0.38));
        muzzle.position.set(0, -0.10, 0.40); muzzle.scale.set(1.12, 0.78, 0.85);
        rig.head.add(muzzle);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), matHero("#78350F", 0.18));
        nose.position.set(0, -0.04, 0.57); nose.scale.set(1.2, 0.85, 0.8);
        rig.head.add(nose);
        addExpressiveEyes(rig.head, rig, { y: 0.08, z: 0.44, iris: "#B45309", lid: "#FCD34D", smileCol: "#78350F" });
      } else if (avatarId === "panda") {
        [-0.38, 0.38].forEach(ex => {
          const ear = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), matHero("#1F2937", 0.48));
          ear.position.set(ex, 0.41, 0);
          ear.userData.baseRz = 0;
          rig.head.add(ear);
          rig.ears.push(ear);
        });
        [-0.18, 0.18].forEach((ex, i) => {
          const patch = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 14), matStd("#1F2937", 0.5));
          patch.position.set(ex, 0.05, 0.39);
          patch.scale.set(0.95, 1.18, 0.52);
          patch.rotation.z = i === 0 ? 0.25 : -0.25;
          rig.head.add(patch);
        });
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), matStd("#1F2937", 0.25));
        nose.position.set(0, -0.09, 0.49); nose.scale.set(1.2, 0.82, 0.8);
        rig.head.add(nose);
        addExpressiveEyes(rig.head, rig, { y: 0.06, z: 0.46, r: 0.072, lid: "#1F2937", brow: "#374151", smileCol: "#1F2937" });
      } else if (avatarId === "dragon") {
        const snout = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 16), matHero("#34D399", 0.38));
        snout.position.set(0, -0.10, 0.38); snout.scale.set(1.18, 0.78, 1.08);
        rig.head.add(snout);
        rig.extraAnim.embers = [];
        [-0.10, 0.10].forEach(nx => {
          const nos = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), matStd("#065F46", 0.4));
          nos.position.set(nx, -0.03, 0.64);
          rig.head.add(nos);
          const ember = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), new THREE.MeshBasicMaterial({ color: "#FB923C" }));
          ember.position.set(nx * 1.1, -0.04, 0.72);
          ember.visible = false;
          rig.head.add(ember);
          rig.extraAnim.embers.push(ember);
        });
        // Sculpted curved violet horns!
        [-0.25, 0.25].forEach((hx, i) => {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 14), matHero("#A855F7", 0.26, 0.25));
          horn.position.set(hx, 0.48, -0.08);
          horn.rotation.z = i === 0 ? 0.34 : -0.34;
          horn.rotation.x = -0.22;
          horn.userData.baseRz = horn.rotation.z;
          horn.castShadow = true;
          rig.head.add(horn);
          rig.ears.push(horn);
        });
        addExpressiveEyes(rig.head, rig, { y: 0.09, z: 0.44, sclera: "#FEF08A", iris: "#064E3B", lid: "#10B981", brow: "#065F46", smileCol: "#064E3B" });
      } else if (avatarId === "owl") {
        [-0.33, 0.33].forEach((ex, i) => {
          const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 14), matHero("#5B21B6", 0.42));
          tuft.position.set(ex, 0.44, 0.02); tuft.rotation.z = i === 0 ? 0.35 : -0.35;
          tuft.userData.baseRz = tuft.rotation.z;
          rig.head.add(tuft);
          rig.ears.push(tuft);
        });
        [-0.19, 0.19].forEach(ex => {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.032, 10, 22), matStd("#EDE9FE", 0.45));
          ring.position.set(ex, 0.05, 0.43);
          rig.head.add(ring);
        });
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.24, 14), matStd("#F59E0B", 0.3));
        beak.rotation.x = Math.PI * 0.56;
        beak.position.set(0, -0.08, 0.55);
        rig.head.add(beak);
        addExpressiveEyes(rig.head, rig, { y: 0.06, z: 0.44, r: 0.115, iris: "#1E1B4B", lid: "#7C3AED", noSmile: true });
      } else if (avatarId === "penguin") {
        const mask = new THREE.Mesh(new THREE.SphereGeometry(0.41, 22, 18), matStd("#FFFFFF", 0.45));
        mask.position.set(0, -0.04, 0.22); mask.scale.set(0.95, 0.92, 0.78);
        rig.head.add(mask);
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 16), matStd("#F97316", 0.3));
        beak.rotation.x = Math.PI * 0.52;
        beak.position.set(0, -0.07, 0.58);
        rig.head.add(beak);
        addExpressiveEyes(rig.head, rig, { y: 0.07, z: 0.47, r: 0.082, lid: "#FFFFFF", brow: "#1E3A8A", noSmile: true });
      } else if (avatarId === "cat") {
        [-0.31, 0.31].forEach((ex, i) => {
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 14), matHero("#312E81", 0.38));
          ear.position.set(ex, 0.46, 0); ear.rotation.z = i === 0 ? 0.24 : -0.24;
          ear.userData.baseRz = ear.rotation.z;
          rig.head.add(ear);
          rig.ears.push(ear);
        });
        // Ninja red headband + animated streaming back ribbon tails!
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.075, 12, 32), matStd("#EF4444", 0.42));
        band.rotation.x = Math.PI * 0.5; band.position.set(0, 0.21, 0);
        rig.head.add(band);
        const ribbonGroup = new THREE.Group();
        ribbonGroup.position.set(0, 0.18, -0.49);
        [-0.08, 0.08].forEach((rx, i) => {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.42, 0.03), matStd("#EF4444", 0.45));
          rib.position.set(rx, -0.14, -0.08); rib.rotation.x = 0.48; rib.rotation.z = i === 0 ? 0.22 : -0.22;
          ribbonGroup.add(rib);
        });
        rig.head.add(ribbonGroup);
        rig.extraAnim.ribbons = ribbonGroup;
        const faceMask = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.26, 0.16), matStd("#FDE68A", 0.48));
        faceMask.position.set(0, 0.04, 0.41);
        rig.head.add(faceMask);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), matStd("#EC4899", 0.3));
        nose.position.set(0, -0.06, 0.50);
        rig.head.add(nose);
        addExpressiveEyes(rig.head, rig, { y: 0.06, z: 0.47, r: 0.082, lid: "#FDE68A", brow: "#312E81", noCheeks: true, smileCol: "#BE185D" });
      }
    }
    } // end procedural character branch

    // --- 6. ALL 28 SCULPTED 3D COSMETIC ACCESSORIES ---
    // (A) EYES (5)
    if (eq.eyes) {
      const g = new THREE.Group();
      g.position.set(0, 0.06, 0.51);
      const templeMat = matStd(eq.eyes === "sunglasses" ? "#FACC15" : (eq.eyes === "cyber_visor" ? "#06B6D4" : "#1F2937"), 0.25, 0.5);
      [-0.48, 0.48].forEach(tx => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.58), templeMat);
        arm.position.set(tx, 0, -0.27);
        g.add(arm);
      });
      if (eq.eyes === "sunglasses") {
        const lensMat = new THREE.MeshPhysicalMaterial({ color: "#090D16", roughness: 0.06, metalness: 0.7, clearcoat: 1 });
        [-0.20, 0.20].forEach(lx => {
          const rim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.20, 0.06), matStd("#FACC15", 0.2, 0.7));
          rim.position.set(lx, 0, 0);
          const lens = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.075), lensMat);
          lens.position.set(lx, 0, 0.005);
          g.add(rim, lens);
        });
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.05), templeMat));
      } else if (eq.eyes === "nerd_glasses") {
        [-0.20, 0.20].forEach(lx => {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.032, 12, 24), matStd("#1F2937", 0.3, 0.2));
          ring.position.set(lx, 0, 0);
          const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 20), new THREE.MeshPhysicalMaterial({ color: "#E0F2FE", transparent: true, opacity: 0.45, roughness: 0.05 }));
          glass.rotation.x = Math.PI * 0.5; glass.position.set(lx, 0, 0);
          g.add(ring, glass);
        });
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), templeMat));
      } else if (eq.eyes === "star_glasses") {
        [-0.20, 0.20].forEach(lx => {
          const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), matStd("#FACC15", 0.2, 0.65, { emissive: "#B45309", emissiveIntensity: 0.25 }));
          star.scale.set(1, 1, 0.35); star.position.set(lx, 0, 0);
          g.add(star);
        });
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), matStd("#B45309", 0.25, 0.5)));
      } else if (eq.eyes === "heart_glasses") {
        [-0.20, 0.20].forEach(lx => {
          const heart = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 14), matStd("#EC4899", 0.2, 0.25, { emissive: "#9D174D", emissiveIntensity: 0.25 }));
          heart.scale.set(1.08, 0.92, 0.35); heart.position.set(lx, 0, 0);
          g.add(heart);
        });
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), matStd("#9D174D", 0.3)));
      } else if (eq.eyes === "cyber_visor") {
        const v = new THREE.Mesh(
          new THREE.CylinderGeometry(0.51, 0.51, 0.22, 28, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
          new THREE.MeshPhysicalMaterial({ color: "#06B6D4", roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.85, emissive: "#0891B2", emissiveIntensity: 0.55, side: THREE.DoubleSide })
        );
        v.position.set(0, 0, -0.45);
        g.add(v);
      }
      rig.head.add(g);
    }

    // (B) HEAD (8)
    if (eq.head) {
      const hg = new THREE.Group();
      hg.position.set(0, 0.43, 0);
      if (eq.head === "cap") {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), matStd("#2563EB", 0.45));
        dome.position.set(0, -0.05, 0);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.05, 20), matStd("#3B82F6", 0.42));
        brim.position.set(0, -0.02, 0.36); brim.scale.set(1.05, 1, 0.8);
        hg.add(dome, brim);
      } else if (eq.head === "crown") {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.16, 24), matStd("#FACC15", 0.18, 0.82));
        band.position.set(0, 0.08, 0);
        hg.add(band);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 10), matStd("#FACC15", 0.18, 0.85));
          sp.position.set(Math.cos(a) * 0.26, 0.24, Math.sin(a) * 0.26);
          hg.add(sp);
        }
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), matStd("#EC4899", 0.1, 0.2, { emissive: "#DB2777", emissiveIntensity: 0.5 }));
        gem.position.set(0, 0.10, 0.32);
        hg.add(gem);
      } else if (eq.head === "wizard_hat") {
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.65, 0.06, 28), matStd("#6D28D9", 0.48));
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.82, 22), matStd("#7C3AED", 0.45));
        cone.position.set(0, 0.42, -0.04); cone.rotation.x = -0.12;
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.045, 10, 24), matStd("#FACC15", 0.25, 0.7));
        band.rotation.x = Math.PI * 0.5; band.position.set(0, 0.06, 0);
        hg.add(brim, cone, band);
      } else if (eq.head === "headphones") {
        hg.position.set(0, 0.04, 0);
        const arc = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.055, 12, 28, Math.PI), matStd("#1E293B", 0.3, 0.4));
        hg.add(arc);
        [-0.53, 0.53].forEach(ex => {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 20), matStd("#EC4899", 0.28, 0.25, { emissive: "#9D174D", emissiveIntensity: 0.2 }));
          cup.rotation.z = Math.PI * 0.5; cup.position.set(ex, 0, 0);
          hg.add(cup);
        });
      } else if (eq.head === "party_hat") {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.68, 22), matStd("#EC4899", 0.42));
        cone.position.set(0, 0.34, 0);
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), matStd("#38BDF8", 0.4));
        pom.position.set(0, 0.70, 0);
        hg.add(cone, pom);
      } else if (eq.head === "pirate_hat") {
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.48), matStd("#1F2937", 0.5));
        base.position.set(0, 0.12, 0);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.50), matStd("#FACC15", 0.25, 0.7));
        trim.position.set(0, 0.24, 0);
        const skull = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), matStd("#F8FAFC", 0.4));
        skull.position.set(0, 0.12, 0.26);
        hg.add(base, trim, skull);
      } else if (eq.head === "halo") {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.38, 0.052, 14, 32),
          matStd("#FACC15", 0.15, 0.6, { emissive: "#FACC15", emissiveIntensity: 0.85 })
        );
        ring.rotation.x = Math.PI * 0.5;
        ring.position.set(0, 0.30, 0);
        hg.add(ring);
      } else if (eq.head === "viking_helm") {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), matStd("#94A3B8", 0.25, 0.75));
        dome.position.set(0, -0.05, 0);
        hg.add(dome);
        [-0.36, 0.36].forEach((hx, i) => {
          const horn = makeCurvedTail(
            [new THREE.Vector3(hx, 0.08, 0), new THREE.Vector3(hx * 1.65, 0.22, 0.04), new THREE.Vector3(hx * 1.9, 0.46, 0.06)],
            0.068, "#FEF3C7"
          );
          hg.add(horn);
        });
      }
      rig.head.add(hg);
    }

    // (C) BACK (6)
    if (eq.back === "cape" || eq.back === "royal_cape") {
      const capePivot = new THREE.Group();
      capePivot.position.set(0, 0.80, -0.34);
      const capeCol = eq.back === "royal_cape" ? "#7C3AED" : "#EF4444";
      const capeGeo = new THREE.PlaneGeometry(0.86, 0.96, 4, 6);
      const capeMesh = new THREE.Mesh(capeGeo, matStd(capeCol, 0.55, 0.05, { side: THREE.DoubleSide }));
      capeMesh.position.set(0, -0.46, -0.14);
      capeMesh.rotation.x = 0.24;
      capeMesh.castShadow = true;
      capePivot.add(capeMesh);
      if (eq.back === "royal_cape") {
        const hem = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.09, 0.03), matStd("#FACC15", 0.25, 0.7));
        hem.position.set(0, -0.92, -0.25);
        capePivot.add(hem);
      }
      rig.torso.add(capePivot);
      rig.cape = capePivot;
    } else if (eq.back === "wings" || eq.back === "butterfly_wings") {
      const isBfly = eq.back === "butterfly_wings";
      [[-0.18, 1, isBfly ? "#F472B6" : "#67E8F9", "#FACC15"], [0.18, -1, isBfly ? "#A855F7" : "#F472B6", "#38BDF8"]].forEach(([wx, side, c1, c2]) => {
        const wg = new THREE.Group();
        wg.position.set(wx, 0.62, -0.34);
        const upper = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 18, 14),
          matStd(c1, 0.28, 0.15, { emissive: c1, emissiveIntensity: 0.2, transparent: true, opacity: 0.92 })
        );
        upper.scale.set(1.35, 0.72, 0.14);
        upper.position.set(-side * 0.42, 0.12, -0.05);
        upper.rotation.z = -side * 0.25;
        wg.add(upper);
        if (isBfly) {
          const lower = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), matStd(c2, 0.3, 0.15, { emissive: c2, emissiveIntensity: 0.2 }));
          lower.scale.set(1.2, 0.75, 0.14);
          lower.position.set(-side * 0.32, -0.18, -0.05);
          wg.add(lower);
        }
        rig.torso.add(wg);
        if (side === 1) rig.wingL = wg; else rig.wingR = wg;
      });
    } else if (eq.back === "jetpack") {
      [-0.20, 0.20].forEach(jx => {
        const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.36, 10, 16), matStd("#94A3B8", 0.24, 0.78));
        tank.position.set(jx, 0.56, -0.44);
        tank.castShadow = true;
        rig.torso.add(tank);
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.12, 14), matStd("#334155", 0.3, 0.8));
        nozzle.position.set(jx, 0.24, -0.44);
        rig.torso.add(nozzle);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 12), new THREE.MeshBasicMaterial({ color: "#F97316" }));
        flame.rotation.x = Math.PI;
        flame.position.set(jx, 0.02, -0.44);
        rig.torso.add(flame);
        rig.jetFlames.push(flame);
      });
    } else if (eq.back === "rocket_pack") {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.26), matStd("#0D9488", 0.38, 0.2));
      pack.position.set(0, 0.54, -0.42);
      pack.castShadow = true;
      const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 18), matStd("#FACC15", 0.2, 0.7));
      badge.rotation.x = Math.PI * 0.5;
      badge.position.set(0, 0.54, -0.56);
      rig.torso.add(pack, badge);
    }

    // (D) BOARD (5)
    if (eq.board) {
      rig.hasBoard = true;
      const bg = new THREE.Group();
      if (eq.board === "skate_gold") {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 1.38), matStd("#FACC15", 0.22, 0.75));
        deck.position.set(0, 0.15, 0.04); deck.castShadow = true;
        bg.add(deck);
        [[-0.22, 0.42], [0.22, 0.42], [-0.22, -0.36], [0.22, -0.36]].forEach(([wx, wz]) => {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 16), matStd("#1E293B", 0.4, 0.2));
          wh.rotation.z = Math.PI * 0.5; wh.position.set(wx, 0.08, wz);
          bg.add(wh);
        });
      } else if (eq.board === "cloud_board") {
        [[0, 0, 0.42], [0, 0.38, 0.32], [0, -0.38, 0.32], [-0.24, 0.08, 0.26], [0.24, -0.08, 0.26]].forEach(([cx, cz, cr]) => {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 18, 14), matStd("#FFFFFF", 0.55));
          puff.scale.set(1, 0.42, 1.1); puff.position.set(cx, 0.16, cz);
          bg.add(puff);
        });
      } else if (eq.board === "fire_board") {
        const deck = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.85, 10, 18), matStd("#DC2626", 0.25, 0.35, { emissive: "#EA580C", emissiveIntensity: 0.45 }));
        deck.rotation.x = Math.PI * 0.5; deck.scale.set(1, 1, 0.26); deck.position.set(0, 0.16, 0.04);
        bg.add(deck);
      } else if (eq.board === "galaxy_board") {
        const deck = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.88, 10, 18), matStd("#1E1B4B", 0.18, 0.5, { emissive: "#7C3AED", emissiveIntensity: 0.45 }));
        deck.rotation.x = Math.PI * 0.5; deck.scale.set(1, 1, 0.26); deck.position.set(0, 0.16, 0.04);
        bg.add(deck);
      } else {
        // Neon Rainbow Hoverboard
        const base = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.88, 10, 18), matStd("#1E293B", 0.22, 0.65));
        base.rotation.x = Math.PI * 0.5; base.scale.set(1, 1, 0.28); base.position.set(0, 0.16, 0.04);
        bg.add(base);
        ["#EF4444", "#FACC15", "#10B981", "#38BDF8", "#A855F7"].forEach((c, idx) => {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.18), matStd(c, 0.2, 0.2, { emissive: c, emissiveIntensity: 0.6 }));
          strip.position.set(0, 0.255, -0.34 + idx * 0.19);
          bg.add(strip);
        });
      }
      root.add(bg);
      rig.board = bg;
    }

    // (E) AURA (4)
    if (eq.aura) {
      const ag = new THREE.Group();
      ag.position.set(0, 1.12, 0);
      if (eq.aura === "rainbow_aura") {
        ["#EC4899", "#FACC15", "#38BDF8"].forEach((col, i) => {
          const r = new THREE.Mesh(new THREE.TorusGeometry(0.95 - i * 0.08, 0.028, 10, 36), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.82 }));
          r.rotation.x = 0.5 + i * 0.65; r.rotation.y = i * 0.9;
          ag.add(r);
        });
      } else {
        const col = eq.aura === "fire_aura" ? "#F97316" : (eq.aura === "ice_aura" ? "#38BDF8" : "#FACC15");
        const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.032, 10, 36), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 }));
        r1.rotation.x = 0.65;
        const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.80, 0.022, 10, 32), new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.55 }));
        r2.rotation.x = -0.75; r2.rotation.y = 0.5;
        ag.add(r1, r2);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), new THREE.MeshBasicMaterial({ color: col }));
          orb.position.set(Math.cos(a) * 0.92, Math.sin(a) * 0.35, Math.sin(a) * 0.92);
          ag.add(orb);
        }
      }
      root.add(ag);
      rig.auraGroup = ag;
    }

    // Power-up 3D visual fields (toggled dynamically in gameplay)
    const shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.18, 24, 20),
      new THREE.MeshPhysicalMaterial({ color: "#22D3EE", transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, emissive: "#06B6D4", emissiveIntensity: 0.35 })
    );
    shieldMesh.position.set(0, 1.1, 0);
    shieldMesh.visible = false;
    root.add(shieldMesh);
    rig.shieldMesh = shieldMesh;

    const magRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.038, 10, 36),
      new THREE.MeshBasicMaterial({ color: "#FACC15", transparent: true, opacity: 0.85 })
    );
    magRing.position.set(0, 1.05, 0);
    magRing.rotation.x = Math.PI * 0.44;
    magRing.visible = false;
    root.add(magRing);
    rig.magnetRing = magRing;

    // Cartoon 3D Orbiting Dizzy Stars (shown on head bonk & 3rd-strike butt fall!)
    const dizzyGroup = new THREE.Group();
    dizzyGroup.position.set(0, 0.68, 0);
    const starGeo = new THREE.OctahedronGeometry(0.11, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: "#FDE047", fog: false });
    const starRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.022, 8, 28),
      new THREE.MeshBasicMaterial({ color: "#FEF08A", transparent: true, opacity: 0.65, fog: false })
    );
    starRing.rotation.x = Math.PI * 0.5;
    dizzyGroup.add(starRing);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const st = new THREE.Mesh(starGeo, starMat);
      st.position.set(Math.cos(a) * 0.56, Math.sin(i * 1.4) * 0.06, Math.sin(a) * 0.56);
      dizzyGroup.add(st);
    }
    dizzyGroup.visible = false;
    rig.head.add(dizzyGroup);
    rig.dizzyGroup = dizzyGroup;

    // Cartoon 3D Electric Zap Bolts & Static Aura (shown on wrong gate!)
    const zapGroup = new THREE.Group();
    zapGroup.position.set(0, 1.05, 0);
    const zapAura = new THREE.Mesh(
      new THREE.SphereGeometry(1.02, 18, 14),
      new THREE.MeshBasicMaterial({ color: "#38BDF8", transparent: true, opacity: 0.24, fog: false })
    );
    zapGroup.add(zapAura);
    const boltMatYellow = new THREE.MeshBasicMaterial({ color: "#FDE047", fog: false });
    const boltMatCyan = new THREE.MeshBasicMaterial({ color: "#38BDF8", fog: false });
    const boltSegGeo = new THREE.BoxGeometry(0.065, 0.42, 0.065);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const boltHolder = new THREE.Group();
      boltHolder.position.set(Math.cos(a) * 0.78, (i % 2 === 0 ? 0.14 : -0.10), Math.sin(a) * 0.78);
      boltHolder.rotation.y = -a;
      const bMat = i % 2 === 0 ? boltMatYellow : boltMatCyan;
      const s1 = new THREE.Mesh(boltSegGeo, bMat);
      s1.position.set(0, 0.30, 0); s1.rotation.z = 0.45;
      const s2 = new THREE.Mesh(boltSegGeo, bMat);
      s2.position.set(0.05, 0.02, 0); s2.rotation.z = -0.58;
      const s3 = new THREE.Mesh(boltSegGeo, bMat);
      s3.position.set(0.02, -0.26, 0); s3.rotation.z = 0.48;
      boltHolder.add(s1, s2, s3);
      zapGroup.add(boltHolder);

      const sp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.09, 0),
        i % 2 === 0 ? boltMatCyan : boltMatYellow
      );
      sp.position.set(Math.cos(a + 0.4) * 0.92, ((i % 3) - 1) * 0.36, Math.sin(a + 0.4) * 0.92);
      zapGroup.add(sp);
    }
    zapGroup.visible = false;
    rig.bodyPivot.add(zapGroup);
    rig.zapGroup = zapGroup;
    rig.zapAura = zapAura;

    // 3D Floating Newly-Revealed Collectible Card above character's head!
    const cardRevealGroup = new THREE.Group();
    cardRevealGroup.position.set(0, 3.22, 0);
    const cardEdgeMat = matStd("#FACC15", 0.2, 0.75, { emissive: "#F59E0B", emissiveIntensity: 0.55 });
    const cardFaceMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF", fog: false });
    const cardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 1.78, 0.08),
      [cardEdgeMat, cardEdgeMat, cardEdgeMat, cardEdgeMat, cardFaceMat, cardFaceMat]
    );
    cardRevealGroup.add(cardMesh);

    const cardHaloMat = new THREE.MeshBasicMaterial({ color: "#FDE047", transparent: true, opacity: 0.75, side: THREE.DoubleSide, fog: false });
    const cardHalo = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.24, 32), cardHaloMat);
    cardHalo.position.z = -0.06;
    cardRevealGroup.add(cardHalo);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? "#FDE047" : "#FFFFFF", fog: false }));
      sp.position.set(Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0.02);
      cardRevealGroup.add(sp);
    }
    cardRevealGroup.visible = false;
    root.add(cardRevealGroup);
    rig.cardRevealGroup = cardRevealGroup;
    rig.cardFaceMat = cardFaceMat;
    rig.cardEdgeMat = cardEdgeMat;
    rig.cardHaloMat = cardHaloMat;

    return rig;
  }

  function animateSharedOverlays(rig, dt, t, running, fallTimer, cardTimer, opts) {
    if (rig.wingL && rig.wingR) {
      const f = Math.sin(t * (running ? 2.2 : 3.8)) * (cardTimer > 0 ? 0.55 : 0.38);
      rig.wingL.rotation.y = f;
      rig.wingR.rotation.y = -f;
    }
    if (rig.cape) rig.cape.rotation.x = 0.18 + Math.sin(t * (running ? 1.6 : 2.8)) * 0.14;
    if (rig.jetFlames.length) {
      const sc = 0.8 + Math.sin(t * 12) * 0.25;
      rig.jetFlames.forEach(fl => fl.scale.set(1, sc, 1));
    }
    if (rig.board) {
      rig.board.position.y = fallTimer > 0 ? -0.15 : Math.sin(t * (running ? 0.7 : 2.5)) * 0.05;
    }
    if (rig.auraGroup) {
      rig.auraGroup.rotation.y += dt * 1.45;
      rig.auraGroup.rotation.z = Math.sin(t * 1.2) * 0.15;
    }
    if (rig.shieldMesh) {
      rig.shieldMesh.visible = Boolean(opts.hasShield);
      if (rig.shieldMesh.visible) rig.shieldMesh.rotation.y += dt * 0.9;
    }
    if (rig.magnetRing) {
      rig.magnetRing.visible = Boolean(opts.hasMagnet);
      if (rig.magnetRing.visible) rig.magnetRing.rotation.z += dt * 2.4;
    }
  }

  function animateCharacter3D(rig, dt, opts = {}) {
    if (!rig) return;
    const t = opts.time || 0;
    const running = Boolean(opts.running);
    const hasBoard = rig.hasBoard || Boolean(opts.turbo);
    const baseLift = hasBoard ? 0.25 : 0;
    const id = rig.avatarId || "fox";
    const bonkTimer = opts.bonkTimer || 0;
    const bonkDuration = opts.bonkDuration || 1.25;
    const fallTimer = opts.fallTimer || 0;
    const cardTimer = opts.cardCelebrateTimer || 0;
    const cardElapsed = opts.cardCelebrateElapsed || 0;
    const cheerTimer = opts.cheerTimer || 0;

    // --- RIGGED GLB CHARACTER ANIMATION PIPELINE (AnimationMixer + Crossfade + Morph Targets) ---
    if (rig.isGLB && rig.glb) {
      const g = rig.glb;
      const clips = g.cfg.clips || {};
      const safeDt = Math.min(0.08, Math.max(0, dt || 0));
      rig.bodyPivot.position.set(0, baseLift, 0);
      rig.bodyPivot.rotation.set(0, 0, 0);
      if (rig.cardRevealGroup) rig.cardRevealGroup.visible = false;
      if (rig.zapGroup) rig.zapGroup.visible = false;
      if (rig.dizzyGroup) rig.dizzyGroup.visible = false;

      // Reset morph targets gently before applying current emotion
      let targetSurprised = 0;
      let targetAngry = 0;
      let targetSad = 0;

      if (fallTimer > 0) {
        g.playAction(clips.fall || clips.idle, { loopOnce: true, fade: 0.15, timeScale: 1.0 });
        if (g.cfg.isQuadruped) {
          const sp = Math.min(1, fallTimer / 0.45);
          rig.bodyPivot.rotation.x = -sp * 0.42;
          rig.bodyPivot.position.y = baseLift - sp * 0.16;
        }
        targetSad = 0.85;
        if (rig.dizzyGroup) {
          rig.dizzyGroup.visible = true;
          rig.dizzyGroup.rotation.y += safeDt * 5.2;
        }
      } else if (bonkTimer > 0) {
        const elapsed = Math.max(0, bonkDuration - bonkTimer);
        g.playAction(clips.zap || clips.idle, { fade: 0.12, timeScale: 1.35 });
        if (elapsed < 0.72) {
          rig.bodyPivot.position.x = Math.sin(elapsed * 72) * 0.08;
          rig.bodyPivot.position.y = baseLift + 0.14 + Math.abs(Math.sin(elapsed * 42)) * 0.12;
          rig.bodyPivot.rotation.z = Math.sin(elapsed * 64) * 0.10;
          if (rig.zapGroup) {
            rig.zapGroup.visible = true;
            rig.zapGroup.rotation.y += safeDt * 11;
            const flk = 0.92 + Math.sin(elapsed * 58) * 0.14;
            rig.zapGroup.scale.set(flk, 1.05, flk);
            if (rig.zapAura) rig.zapAura.material.opacity = 0.22 + Math.abs(Math.sin(elapsed * 48)) * 0.24;
          }
          targetSurprised = 1.0;
        } else {
          targetSad = 0.45;
        }
        if (rig.dizzyGroup) {
          rig.dizzyGroup.visible = true;
          rig.dizzyGroup.rotation.y += safeDt * 6.5;
        }
      } else if (cardTimer > 0) {
        g.playAction(clips.celebrate || clips.idle, { fade: 0.16, timeScale: 1.15 });
        rig.bodyPivot.position.y = baseLift + Math.abs(Math.sin(cardElapsed * 4.5)) * 0.34;
        targetSurprised = 0.35;
      } else if (running) {
        const speedNorm = opts.speed ? Math.max(0.65, Math.min(1.65, opts.speed / 19)) : 1.0;
        if (cheerTimer > 0) {
          g.playAction(clips.cheer || clips.run, { fade: 0.12, timeScale: 1.25 });
          rig.bodyPivot.position.y = baseLift + Math.sin((cheerTimer / 0.58) * Math.PI) * 0.42;
        } else {
          g.playAction(clips.run || clips.walk, { fade: 0.16, timeScale: (g.cfg.runTimeScale || 1.0) * speedNorm });
        }
      } else {
        // Studio 360° Showcase: lively idle + rotating personality animations every ~4.6s!
        const cycleIdx = Math.floor(t / 4.6);
        const phase = t % 4.6;
        const tricks = clips.tricks || [];
        if (phase > 2.65 && phase < 4.35 && tricks.length > 0) {
          if (cycleIdx !== g.lastTrickCycle) {
            g.lastTrickCycle = cycleIdx;
            g.trickIdx = (g.trickIdx + 1) % tricks.length;
          }
          const trickName = tricks[g.trickIdx];
          g.playAction(trickName, { fade: 0.22, timeScale: 1.0 });
          if (trickName === "Jump") targetSurprised = 0.45;
        } else {
          g.playAction(clips.idle, { fade: 0.28, timeScale: 1.0 });
        }
      }

      // Smoothly drive facial morph targets (RobotExpressive Head: Angry/Surprised/Sad)
      if (g.morphMesh && g.morphMesh.morphTargetDictionary && g.morphMesh.morphTargetInfluences) {
        const dict = g.morphMesh.morphTargetDictionary;
        const inf = g.morphMesh.morphTargetInfluences;
        const k = Math.min(1, safeDt * 10);
        if (dict.Surprised !== undefined) inf[dict.Surprised] += (targetSurprised - inf[dict.Surprised]) * k;
        if (dict.Angry !== undefined) inf[dict.Angry] += (targetAngry - inf[dict.Angry]) * k;
        if (dict.Sad !== undefined) inf[dict.Sad] += (targetSad - inf[dict.Sad]) * k;
      }

      g.mixer.update(safeDt);
      animateSharedOverlays(rig, safeDt, t, running, fallTimer, cardTimer, opts);
      return;
    }

    // Reset dynamic offsets cleanly each frame before applying active animation state
    rig.bodyPivot.position.set(0, baseLift, 0);
    rig.bodyPivot.rotation.set(0, 0, 0);
    rig.torso.rotation.set(0, 0, 0);
    rig.torso.scale.set(1, 1, 1);
    rig.head.rotation.set(0, 0, 0);
    rig.head.scale.set(1, 1, 1);
    rig.leftArm.rotation.set(0, 0, 0);
    rig.rightArm.rotation.set(0, 0, 0);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);

    // Subtle organic breathing squash-and-stretch on every character!
    if (fallTimer <= 0 && bonkTimer <= 0) {
      const br = Math.sin(t * (running ? 2.0 : 2.6));
      rig.torso.scale.set(1 + br * 0.032, 1 - br * 0.022, 1 + br * 0.032);
    }

    // Keep legacy per-rig card & zap hidden unless triggered
    if (rig.cardRevealGroup) rig.cardRevealGroup.visible = false;
    if (rig.zapGroup) rig.zapGroup.visible = false;

    // --- PRIORITY 1: 3RD-STRIKE BUTT FALL (SIT-DOWN ON TRACK!) ---
    if (fallTimer > 0) {
      const p = Math.min(1, fallTimer / 0.48);
      if (p < 0.36) {
        // Surprise hop & backward pitch
        const hp = p / 0.36;
        rig.bodyPivot.position.y = baseLift + Math.sin(hp * Math.PI) * 0.65;
        rig.torso.rotation.x = -hp * 0.55;
        rig.leftArm.rotation.z = -hp * 1.9;
        rig.rightArm.rotation.z = hp * 1.9;
        rig.leftLeg.rotation.x = -hp * 1.1;
        rig.rightLeg.rotation.x = -hp * 1.1;
      } else {
        // Comedic plop onto butt with rubbery bounce, legs kicked straight forward!
        const sp = Math.min(1, (p - 0.36) / 0.64);
        const bounce = Math.abs(Math.sin(sp * Math.PI * 2.2)) * (1 - sp) * 0.28;
        rig.bodyPivot.position.y = -0.26 + bounce;
        rig.torso.rotation.x = -0.34 - bounce * 0.3;
        rig.leftLeg.rotation.x = -1.48;
        rig.rightLeg.rotation.x = -1.48;
        rig.leftLeg.rotation.z = -0.26;
        rig.rightLeg.rotation.z = 0.26;
        rig.leftArm.rotation.z = -0.92;
        rig.rightArm.rotation.z = 0.92;
        rig.leftArm.rotation.x = 0.32;
        rig.rightArm.rotation.x = 0.32;
        rig.head.rotation.x = 0.22;
        rig.head.rotation.z = Math.sin(fallTimer * 7.5) * 0.22;
        rig.head.rotation.y = Math.cos(fallTimer * 4.5) * 0.18;
      }
      if (rig.dizzyGroup) {
        rig.dizzyGroup.visible = true;
        rig.dizzyGroup.rotation.y += dt * 4.8;
      }
    }
    // --- PRIORITY 2: SILKY-SMOOTH CARD REVEAL CELEBRATION JUMP & DANCE (WALL-CLOCK SECONDS!) ---
    else if (cardTimer > 0) {
      // Uses real seconds (cardElapsed) so jump & wave are silky-smooth (ZERO high-frequency flicker!)
      const el = cardElapsed;
      const sway = Math.sin(el * Math.PI * 1.15);
      // Smooth parabolic jump arc (smooth lift-off, floaty peak, soft landing!)
      const jumpArc = sway * sway;
      rig.bodyPivot.position.y = baseLift + jumpArc * 0.46;
      // Gentle, joyful victory dance sway
      rig.bodyPivot.rotation.z = sway * 0.085;
      rig.torso.rotation.y = sway * 0.16;
      rig.torso.rotation.x = -0.06 - jumpArc * 0.05;
      // Both arms raised high & smoothly waving toward the floating 3D card(s) overhead!
      const armWave = Math.sin(el * 4.2) * 0.14;
      rig.leftArm.rotation.z = -2.62 + armWave;
      rig.rightArm.rotation.z = 2.62 - armWave;
      rig.leftArm.rotation.x = -0.18;
      rig.rightArm.rotation.x = -0.18;
      // Smooth cheerful mid-air leg kick
      rig.leftLeg.rotation.x = sway * 0.30;
      rig.rightLeg.rotation.x = -sway * 0.30;
      // Look proudly UP toward the revealed card(s)!
      rig.head.rotation.x = -0.26;
      rig.head.rotation.y = sway * 0.14;
      if (rig.dizzyGroup) rig.dizzyGroup.visible = false;
    }
    // --- PRIORITY 3: WRONG GATE CARTOON ELECTRIC ZAP & STATIC SHAKE-OFF ---
    else if (bonkTimer > 0) {
      const elapsed = Math.max(0, bonkDuration - bonkTimer);
      const stride = hasBoard ? 0.08 : Math.sin(t) * 0.45;
      rig.leftLeg.rotation.x = stride;
      rig.rightLeg.rotation.x = -stride;
      if (elapsed < 0.68) {
        // Phase 1: BZZZT! High-frequency cartoon electric shock starfish pose + lightning bolts!
        rig.bodyPivot.position.x = Math.sin(elapsed * 78) * 0.13;
        rig.bodyPivot.position.y = baseLift + 0.18 + Math.abs(Math.sin(elapsed * 46)) * 0.14;
        rig.torso.rotation.x = -0.10;
        rig.leftArm.rotation.z = -1.72 + Math.sin(elapsed * 65) * 0.22;
        rig.rightArm.rotation.z = 1.72 - Math.sin(elapsed * 65) * 0.22;
        rig.leftLeg.rotation.z = -0.22 + Math.sin(elapsed * 60) * 0.08;
        rig.rightLeg.rotation.z = 0.22 - Math.sin(elapsed * 60) * 0.08;
        rig.head.rotation.z = Math.sin(elapsed * 72) * 0.22;
        rig.head.rotation.y = Math.cos(elapsed * 58) * 0.16;
        if (rig.zapGroup) {
          rig.zapGroup.visible = true;
          rig.zapGroup.rotation.y += dt * 16;
          rig.zapGroup.rotation.z = Math.sin(elapsed * 48) * 0.25;
          const pulse = 0.88 + Math.abs(Math.sin(elapsed * 55)) * 0.28;
          rig.zapGroup.scale.setScalar(pulse);
          if (rig.zapAura) rig.zapAura.visible = Math.floor(elapsed * 24) % 2 === 0;
        }
        if (rig.dizzyGroup) rig.dizzyGroup.visible = false;
      } else {
        // Phase 2: Comedic puppy static shake-off!
        rig.bodyPivot.position.x = 0;
        rig.bodyPivot.position.y = baseLift + Math.abs(Math.sin(t)) * 0.10;
        rig.bodyPivot.rotation.z = Math.sin(elapsed * 24) * 0.10;
        rig.head.rotation.y = Math.sin(elapsed * 30) * 0.42;
        rig.leftArm.rotation.z = -0.45;
        rig.rightArm.rotation.z = 0.45;
        if (rig.zapGroup) rig.zapGroup.visible = false;
        if (rig.dizzyGroup) {
          rig.dizzyGroup.visible = true;
          rig.dizzyGroup.rotation.y += dt * 6.5;
        }
      }
    }
    // --- PRIORITY 4: UNIQUE CHARACTER-SPECIFIC RUN & 360° STUDIO IDLE ANIMATIONS (ALL 10!) ---
    else {
      if (rig.dizzyGroup) rig.dizzyGroup.visible = false;
      if (running) {
        let bob = hasBoard ? Math.sin(t * 0.7) * 0.08 : Math.abs(Math.sin(t)) * 0.14;
        let leanX = hasBoard ? 0.12 : 0.20;
        let stride = hasBoard ? 0.10 : Math.sin(t) * 0.80;
        let armSwing = stride * 0.86;

        if (id === "fox") {
          // Nimble bouncy parkour sprint + cheeky head-bob
          bob = hasBoard ? bob : Math.abs(Math.sin(t)) * 0.19;
          leanX = hasBoard ? 0.14 : 0.26;
          rig.head.rotation.z = Math.sin(t * 0.5) * 0.10;
        } else if (id === "unicorn") {
          // Graceful prancing high-knee gallop
          bob = hasBoard ? bob : Math.pow(Math.abs(Math.sin(t)), 0.75) * 0.22;
          stride = hasBoard ? 0.10 : Math.sin(t) * 0.92;
          rig.head.rotation.x = -0.06 + Math.sin(t * 2) * 0.08;
        } else if (id === "lion") {
          // Proud heroic chest-out power stride + regal shoulder sway
          leanX = hasBoard ? 0.08 : 0.12;
          rig.torso.rotation.y = Math.sin(t) * 0.14;
          rig.torso.rotation.z = Math.sin(t) * 0.06;
          rig.head.rotation.x = -0.08;
        } else if (id === "robot") {
          // Crisp mechanical piston pumps + rhythmic quantized head-scan ticks
          const qTick = Math.round(Math.sin(t * 0.5) * 2) * 0.14;
          rig.head.rotation.y = qTick;
          armSwing = Math.tanh(Math.sin(t) * 2.2) * 0.78;
          bob = hasBoard ? Math.sin(t * 1.4) * 0.06 : Math.abs(Math.sin(t)) * 0.10;
        } else if (id === "panda") {
          // Joyful roly-poly side-to-side waddle bounce!
          rig.bodyPivot.rotation.z = Math.sin(t) * 0.14;
          rig.head.rotation.z = -Math.sin(t) * 0.09;
          rig.leftArm.rotation.z = -0.22;
          rig.rightArm.rotation.z = 0.22;
        } else if (id === "dragon") {
          // Fierce low swooping hover-stride + wide wing-pump arms
          bob = 0.12 + Math.sin(t * 1.1) * 0.14;
          leanX = 0.28;
          rig.leftArm.rotation.z = -0.34 - Math.sin(t * 1.6) * 0.22;
          rig.rightArm.rotation.z = 0.34 + Math.sin(t * 1.6) * 0.22;
        } else if (id === "astronaut") {
          // Floaty low-gravity moonwalk hops!
          bob = 0.18 + Math.sin(t * 0.65) * 0.20;
          stride = hasBoard ? 0.08 : Math.sin(t * 0.65) * 0.62;
          armSwing = stride * 0.65;
          rig.leftArm.rotation.z = -0.45 - Math.sin(t * 0.65) * 0.18;
          rig.rightArm.rotation.z = 0.45 + Math.sin(t * 0.65) * 0.18;
          rig.bodyPivot.rotation.z = Math.sin(t * 0.45) * 0.07;
        } else if (id === "owl") {
          // Smooth rhythmic gliding wing-flaps + swift curious owl head swivels!
          bob = 0.10 + Math.sin(t * 1.3) * 0.12;
          rig.leftArm.rotation.z = -0.75 + Math.sin(t * 1.6) * 0.48;
          rig.rightArm.rotation.z = 0.75 - Math.sin(t * 1.6) * 0.48;
          rig.head.rotation.y = Math.sin(t * 0.45) * 0.28;
          armSwing = 0.12;
        } else if (id === "penguin") {
          // Gentle cheerful flipper-flapping waddle without excessive side-to-side sway!
          rig.bodyPivot.rotation.z = Math.sin(t * 1.1) * 0.055;
          rig.leftArm.rotation.z = -0.46 + Math.sin(t * 1.8) * 0.22;
          rig.rightArm.rotation.z = 0.46 - Math.sin(t * 1.8) * 0.22;
          stride = hasBoard ? 0.08 : Math.sin(t * 1.3) * 0.55;
          armSwing = 0.14;
        } else if (id === "cat") {
          // Sleek agile ninja-cat sprint with quick ear-perking sway
          leanX = hasBoard ? 0.14 : 0.28;
          bob = hasBoard ? bob : Math.abs(Math.sin(t)) * 0.16;
          rig.torso.rotation.y = Math.sin(t) * 0.11;
          rig.head.rotation.z = Math.sin(t * 0.7) * 0.08;
        }

        rig.bodyPivot.position.y = baseLift + bob + (cheerTimer > 0 ? Math.sin((cheerTimer / 0.55) * Math.PI) * 0.42 : 0);
        rig.torso.rotation.x = leanX;
        rig.leftLeg.rotation.x = stride;
        rig.rightLeg.rotation.x = -stride;
        if (cheerTimer > 0) {
          const ch = Math.sin((cheerTimer / 0.55) * Math.PI);
          rig.rightArm.rotation.z = 2.15 * ch + armSwing * (1 - ch);
          rig.leftArm.rotation.z = -1.65 * ch;
          rig.rightArm.rotation.x = -0.35 * ch;
          rig.head.rotation.x = -0.18 * ch;
        } else {
          rig.leftArm.rotation.x = -armSwing;
          rig.rightArm.rotation.x = armSwing;
        }
        if (id !== "robot" && id !== "owl") {
          rig.head.rotation.y = Math.sin(t * 0.5) * 0.07;
        }
      } else {
        // Lively character-specific 360° Studio showcase idle + periodic personality tricks (~4.6s cycle)!
        const trickP = t % 4.6;
        const inTrick = trickP > 2.8 && trickP < 4.35;
        const trU = inTrick ? Math.sin(((trickP - 2.8) / 1.55) * Math.PI) : 0;

        rig.bodyPivot.position.y = baseLift + Math.sin(t * 2.5) * 0.045;
        rig.torso.rotation.x = Math.sin(t * 1.4) * 0.03;
        rig.leftArm.rotation.x = Math.sin(t * 2.1) * 0.12;
        rig.rightArm.rotation.x = -Math.sin(t * 2.1) * 0.12;
        rig.head.rotation.y = Math.sin(t * 1.1) * 0.12;

        if (id === "fox") {
          // Cheeky agile bounce + friendly paw wave & head tilt!
          rig.head.rotation.z = Math.sin(t * 1.8) * 0.10 + trU * 0.22;
          if (inTrick) {
            rig.bodyPivot.position.y += Math.abs(Math.sin(t * 8.5)) * 0.14 * trU;
            rig.rightArm.rotation.z = 2.05 * trU + Math.sin(t * 11) * 0.25 * trU;
          }
        } else if (id === "unicorn") {
          // Proud prance hop + magical head toss!
          rig.bodyPivot.position.y = baseLift + Math.abs(Math.sin(t * 2.4)) * 0.09 + trU * 0.22;
          rig.head.rotation.x = -0.05 + Math.sin(t * 2.4) * 0.07 - trU * 0.24;
          rig.leftLeg.rotation.x = Math.sin(t * 2.4) * 0.14 * (0.4 + trU);
          rig.rightLeg.rotation.x = -Math.sin(t * 2.4) * 0.14 * (0.4 + trU);
        } else if (id === "lion") {
          // Heroic chest-puff + confident double-arm champion flex!
          rig.torso.rotation.x = -0.05 + Math.sin(t * 1.6) * 0.04 - trU * 0.12;
          rig.leftArm.rotation.z = -0.22 - trU * 1.15;
          rig.rightArm.rotation.z = 0.22 + trU * 1.15;
          rig.head.rotation.x = -0.08 * trU;
        } else if (id === "robot") {
          // Crisp quantized servo head-scan + happy piston wave!
          rig.head.rotation.y = Math.round(Math.sin(t * 1.3) * 2) * 0.18;
          rig.rightArm.rotation.x = -0.35 + Math.sin(t * 3.5) * 0.22 - trU * 1.4;
          rig.rightArm.rotation.z = trU * (0.65 + Math.sin(t * 14) * 0.25);
          rig.torso.rotation.y = Math.round(Math.sin(t * 0.9)) * 0.12 * trU;
        } else if (id === "panda") {
          // Joyful roly-poly hop + cheerful double-paw bounce!
          rig.bodyPivot.rotation.z = Math.sin(t * 2.4) * 0.09;
          if (inTrick) {
            rig.bodyPivot.position.y += trU * 0.18;
            rig.leftArm.rotation.z = -0.35 - trU * 1.45;
            rig.rightArm.rotation.z = 0.35 + trU * 1.45;
            rig.head.rotation.z = Math.sin(t * 8) * 0.16 * trU;
          }
        } else if (id === "dragon") {
          // Hover lift-off + energetic wing-flaps + fiery breath prep!
          rig.bodyPivot.position.y = baseLift + 0.08 + Math.sin(t * 2.8) * 0.08 + trU * 0.28;
          rig.leftArm.rotation.z = -0.25 + Math.sin(t * 2.8) * 0.14 - trU * 0.45;
          rig.rightArm.rotation.z = 0.25 - Math.sin(t * 2.8) * 0.14 + trU * 0.45;
          rig.head.rotation.x = trU * 0.14;
        } else if (id === "astronaut") {
          // Zero-gravity moon float + thruster burst & space salute!
          rig.bodyPivot.position.y = baseLift + 0.14 + Math.sin(t * 1.7) * 0.11 + trU * 0.22;
          rig.bodyPivot.rotation.z = Math.sin(t * 1.2) * 0.05;
          rig.leftArm.rotation.z = -0.38 - Math.sin(t * 1.7) * 0.14;
          rig.rightArm.rotation.z = 0.38 + Math.sin(t * 1.7) * 0.14 + trU * 1.55;
          rig.rightArm.rotation.x = -trU * 0.4;
        } else if (id === "owl") {
          // Signature curious 360° owl head swivel & proud wing spread!
          rig.leftArm.rotation.z = -0.45 + Math.sin(t * 3.2) * 0.26 - trU * 0.55;
          rig.rightArm.rotation.z = 0.45 - Math.sin(t * 3.2) * 0.26 + trU * 0.55;
          rig.head.rotation.y = Math.sin(t * 1.6) * 0.34;
          rig.head.rotation.z = Math.cos(t * 2.1) * 0.12 + trU * 0.18;
        } else if (id === "penguin") {
          // Adorable quick double-hop + cheerful flipper claps (subtle body roll!)
          rig.bodyPivot.rotation.z = Math.sin(t * 2.2) * 0.04;
          rig.bodyPivot.position.y += inTrick ? Math.abs(Math.sin(t * 9)) * 0.16 * trU : 0;
          rig.leftArm.rotation.z = -0.36 + Math.sin(t * 3.6) * 0.16 - trU * 0.35;
          rig.rightArm.rotation.z = 0.36 - Math.sin(t * 3.6) * 0.16 + trU * 0.35;
          rig.head.rotation.y = Math.sin(t * 2.5) * 0.16;
        } else if (id === "cat") {
          // Agile ninja-cat martial stance + playful paw jabs!
          rig.head.rotation.z = Math.sin(t * 2.0) * 0.09;
          rig.rightArm.rotation.x = -0.28 + Math.sin(t * 3.0) * 0.16 - (inTrick ? Math.abs(Math.sin(t * 12)) * 0.95 * trU : 0);
          rig.leftArm.rotation.x = inTrick ? -0.4 - Math.abs(Math.cos(t * 12)) * 0.75 * trU : 0.1;
          rig.torso.rotation.y = inTrick ? Math.sin(t * 6) * 0.26 * trU : 0;
        }
      }
    }

    // Secondary Living Animation Layer (ears, scarf tails, magic horn, bamboo, dragon wings, thruster LEDs)
    if (rig.ears && rig.ears.length) {
      rig.ears.forEach((ear, idx) => {
        const baseRz = ear.userData.baseRz || 0;
        const perk = Math.sin(t * (running ? 4.2 : 3.2) + idx * 1.4) * (id === "fox" || id === "cat" ? 0.10 : 0.055);
        ear.rotation.z = baseRz + perk;
      });
    }
    if (rig.extraAnim) {
      const ex = rig.extraAnim;
      if (ex.scarfTail) {
        ex.scarfTail.rotation.x = running ? 0.35 + Math.sin(t * 3.2) * 0.22 : Math.sin(t * 2.5) * 0.12;
        ex.scarfTail.rotation.z = Math.cos(t * 2.6) * 0.14;
      }
      if (ex.ribbons) {
        ex.ribbons.rotation.x = running ? 0.45 + Math.sin(t * 4.5) * 0.24 : Math.sin(t * 2.4) * 0.14;
        ex.ribbons.rotation.z = Math.sin(t * 3.1) * 0.14;
      }
      if (ex.hornMagic) {
        ex.hornMagic.rotation.y += dt * (running ? 3.5 : 2.2);
        const sc = 0.88 + Math.sin(t * 3.8) * 0.16;
        ex.hornMagic.scale.setScalar(sc);
      }
      if (ex.hornMat) {
        ex.hornMat.emissiveIntensity = 0.26 + Math.abs(Math.sin(t * 2.5)) * 0.34;
      }
      if (ex.maneGroup) {
        const ms = 1 + Math.sin(t * 2.4) * 0.035;
        ex.maneGroup.scale.set(ms, ms, 1);
      }
      if (ex.antennaPivot) {
        ex.antennaPivot.rotation.z = Math.sin(t * (running ? 5.0 : 3.2)) * 0.20;
        ex.antennaPivot.rotation.x = Math.cos(t * 2.8) * 0.14;
      }
      if (ex.antennaOrbMat) {
        ex.antennaOrbMat.emissiveIntensity = 0.35 + (Math.sin(t * 5.2) * 0.5 + 0.5) * 0.75;
      }
      if (ex.robotLedMats && ex.robotLedMats.length) {
        const pulse = 0.75 + Math.sin(t * 4.0) * 0.35;
        ex.robotLedMats.forEach(m => { m.emissiveIntensity = pulse; });
      }
      if (ex.robotChestMat) {
        ex.robotChestMat.emissiveIntensity = 0.55 + Math.sin(t * 3.2) * 0.35;
      }
      if (ex.bamboo) {
        ex.bamboo.rotation.z = Math.sin(t * 3.0) * 0.12;
      }
      if (ex.dragonWingL && ex.dragonWingR) {
        const dw = Math.sin(t * (running ? 3.2 : 4.2)) * (cardTimer > 0 || cheerTimer > 0 ? 0.58 : 0.36);
        ex.dragonWingL.rotation.y = dw;
        ex.dragonWingR.rotation.y = -dw;
      }
      if (ex.embers && ex.embers.length) {
        const showEmbers = (running && Math.sin(t * 1.4) > 0.35) || (!running && (t % 4.6) > 3.1 && (t % 4.6) < 4.1) || cheerTimer > 0;
        ex.embers.forEach((eb, i) => {
          eb.visible = showEmbers && Math.floor(t * 14 + i) % 2 === 0;
          const es = 0.75 + Math.abs(Math.sin(t * 16 + i)) * 0.65;
          eb.scale.setScalar(es);
        });
      }
      if (ex.astroRedMat && ex.astroGrnMat) {
        ex.astroRedMat.emissiveIntensity = Math.sin(t * 3.6) > 0 ? 0.85 : 0.18;
        ex.astroGrnMat.emissiveIntensity = Math.sin(t * 3.6) <= 0 ? 0.85 : 0.18;
      }
      if (ex.thrusters && ex.thrusters.length) {
        const ts = running ? (0.95 + Math.sin(t * 14) * 0.35) : (0.65 + Math.sin(t * 7) * 0.22);
        ex.thrusters.forEach(th => th.scale.set(1, ts, 1));
      }
    }

    if (rig.tail) {
      const tailSpeed = id === "fox" || id === "cat" ? (running ? 1.8 : 3.8) : (running ? 1.2 : 3.0);
      const tailAmp = id === "fox" ? 0.52 : (id === "dragon" ? 0.48 : 0.36);
      rig.tail.rotation.y = Math.sin(t * tailSpeed) * tailAmp;
      if (id === "cat" || id === "fox") rig.tail.rotation.x = Math.cos(t * tailSpeed * 0.5) * 0.15;
    }
    animateSharedOverlays(rig, dt, t, running, fallTimer, cardTimer, opts);

    // Natural eye blinking, living eye saccades & expressive eyebrows!
    rig.blinkTimer -= dt;
    if (rig.blinkTimer <= 0) rig.blinkTimer = 2.8 + Math.random() * 2.2;
    const isBlink = rig.blinkTimer < 0.13 || (bonkTimer > 0 && (bonkDuration - bonkTimer) < 0.65);
    const lidRot = isBlink ? 0.08 : -Math.PI * 0.48;
    for (const lid of rig.eyelids) lid.rotation.x = lidRot;

    if (rig.pupils && rig.pupils.length) {
      rig.eyeLookTimer -= dt;
      if (rig.eyeLookTimer <= 0) {
        rig.eyeLookTimer = running ? 1.5 + Math.random() * 1.8 : 1.2 + Math.random() * 1.6;
        const r = Math.random();
        if (running || r < 0.35) {
          rig.eyeTargetX = 0;
          rig.eyeTargetY = cheerTimer > 0 || cardTimer > 0 ? 0.65 : 0;
        } else {
          rig.eyeTargetX = (Math.random() - 0.5) * 1.5;
          rig.eyeTargetY = (Math.random() - 0.35) * 0.9;
        }
      }
      const lerpK = Math.min(1, dt * 8);
      for (const p of rig.pupils) {
        const tx = p.baseX + rig.eyeTargetX * p.maxOff;
        const ty = p.baseY + rig.eyeTargetY * p.maxOff;
        p.group.position.x += (tx - p.group.position.x) * lerpK;
        p.group.position.y += (ty - p.group.position.y) * lerpK;
      }
    }

    if (rig.eyebrows && rig.eyebrows.length) {
      const browLift = (cardTimer > 0 || cheerTimer > 0) ? 0.032 : (bonkTimer > 0 ? -0.022 : Math.sin(t * 2.2) * 0.008);
      rig.eyebrows.forEach((b, idx) => {
        b.position.y = (b.userData.baseY || 0.11) + browLift;
        b.rotation.z = (b.userData.baseRz || 0) + (bonkTimer > 0 ? (idx === 0 ? -0.25 : 0.25) : 0);
      });
    }
  }

  /* ==========================================================================
     3. GPU-ACCELERATED 360° CHARACTER TURNTABLE STUDIO (MENU & SHOP)
  ========================================================================== */
  function createStudio360(canvas, opts = {}) {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch (err) {
      return null;
    }
    renderer.setPixelRatio(Math.max(1.5, Math.min(global.devicePixelRatio || 1, 2.5)));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    EnvForge.attachToScene(renderer, scene, { intensity: 1.15 });

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 1.55, 5.2);
    camera.lookAt(0, 1.1, 0);

    // 3-Point Studio Lighting (Key + Cool Fill + Bright Rim)
    scene.add(new THREE.HemisphereLight("#BAE6FD", "#1E1B4B", 0.75));
    const keyLight = new THREE.DirectionalLight("#FFF7ED", 1.8);
    keyLight.position.set(3.2, 5.5, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight("#38BDF8", 1.15);
    rimLight.position.set(-4, 3.5, -4);
    scene.add(rimLight);

    const bounceLight = new THREE.DirectionalLight("#C084FC", 0.58);
    bounceLight.position.set(2.5, 1.0, -4.5);
    scene.add(bounceLight);

    // Sculpted Glowing 3D Studio Podium + Floating Sparkle Motes
    const turntableGroup = new THREE.Group();
    scene.add(turntableGroup);

    if (opts.miniStage) {
      // Compact subtle glowing halo pad under feet for Login / Home / Study / Summary cards!
      const shadowPad = new THREE.Mesh(
        new THREE.CircleGeometry(0.95, 32),
        new THREE.MeshBasicMaterial({ color: "#1E3A8A", transparent: true, opacity: 0.22 })
      );
      shadowPad.rotation.x = -Math.PI * 0.5;
      shadowPad.position.set(0, 0.005, 0);
      turntableGroup.add(shadowPad);

      const haloRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.88, 0.032, 10, 36),
        matStd("#FACC15", 0.2, 0.65, { emissive: "#F59E0B", emissiveIntensity: 0.55 })
      );
      haloRing.rotation.x = Math.PI * 0.5;
      haloRing.position.set(0, 0.012, 0);
      turntableGroup.add(haloRing);
    } else {
      const podTop = new THREE.Mesh(
        new THREE.CylinderGeometry(1.22, 1.32, 0.22, 40),
        matHero("#1E3A8A", 0.22, 0.58)
      );
      podTop.position.set(0, -0.11, 0);
      podTop.receiveShadow = true;
      turntableGroup.add(podTop);

      const podRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.24, 0.045, 14, 48),
        matStd("#FACC15", 0.2, 0.7, { emissive: "#F59E0B", emissiveIntensity: 0.52 })
      );
      podRing.rotation.x = Math.PI * 0.5;
      podRing.position.set(0, 0.01, 0);
      turntableGroup.add(podRing);

      const innerGlowRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.86, 0.022, 10, 40),
        new THREE.MeshBasicMaterial({ color: "#38BDF8", transparent: true, opacity: 0.55 })
      );
      innerGlowRing.rotation.x = Math.PI * 0.5;
      innerGlowRing.position.set(0, 0.015, 0);
      turntableGroup.add(innerGlowRing);

      // Compass tick markers around the 3D podium
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(i === 0 ? 0.055 : 0.028, 10, 8),
          new THREE.MeshBasicMaterial({ color: i === 0 ? "#FDE047" : "#7DD3FC" })
        );
        dot.position.set(Math.sin(a) * 1.06, 0.02, Math.cos(a) * 1.06);
        turntableGroup.add(dot);
      }
    }

    const studioMotes = [];
    const moteGeo = new THREE.OctahedronGeometry(0.036, 0);
    const moteColors = ["#FDE047", "#38BDF8", "#F472B6", "#34D399"];
    const moteCount = opts.miniStage ? 8 : 14;
    for (let m = 0; m < moteCount; m++) {
      const a = (m / moteCount) * Math.PI * 2;
      const r = (opts.miniStage ? 0.88 : 1.05) + (m % 3) * 0.22;
      const mote = new THREE.Mesh(moteGeo, new THREE.MeshBasicMaterial({ color: moteColors[m % moteColors.length], transparent: true, opacity: 0.72 }));
      mote.position.set(Math.cos(a) * r, 0.35 + (m % 5) * 0.36, Math.sin(a) * r);
      mote.userData = { a, r, baseY: mote.position.y, spd: 0.5 + (m % 4) * 0.22, phase: m * 0.9 };
      scene.add(mote);
      studioMotes.push(mote);
    }

    let currentKey = "";
    let charRig = null;

    function syncCharacter(avatarId, eq) {
      const key = avatarId + "|" + ModelForge.getKeyTag(avatarId) + "|" + JSON.stringify(eq || {});
      if (key === currentKey && charRig) return;
      currentKey = key;
      if (charRig) {
        if (charRig.glb && charRig.glb.mixer) charRig.glb.mixer.stopAllAction();
        turntableGroup.remove(charRig.root);
      }
      charRig = buildCharacter3D(avatarId, eq || {});
      turntableGroup.add(charRig.root);
    }

    function render(dt, yaw, pitch, animTime, avatarId, eq, extraOpts = null) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      renderer.setSize(rect.width, rect.height, false);
      camera.aspect = rect.width / rect.height;
      const camZ = opts.miniStage ? 4.35 : (opts.compact ? 4.7 : 4.95);
      const camY = opts.miniStage ? 1.24 + pitch * 0.7 : 1.35 + pitch * 1.4;
      camera.position.set(0, camY, camZ);
      camera.lookAt(0, opts.miniStage ? 1.06 : 1.08, 0);
      camera.updateProjectionMatrix();

      syncCharacter(avatarId, eq);
      turntableGroup.rotation.y = yaw;
      if (studioMotes && studioMotes.length) {
        for (const mt of studioMotes) {
          mt.userData.a += dt * mt.userData.spd;
          mt.position.x = Math.cos(mt.userData.a) * mt.userData.r;
          mt.position.z = Math.sin(mt.userData.a) * mt.userData.r;
          mt.position.y = mt.userData.baseY + Math.sin(animTime * 2.1 + mt.userData.phase) * 0.14;
          mt.rotation.y += dt * 2.5;
        }
      }
      if (charRig) {
        const isCelebrate = Boolean(extraOpts && extraOpts.celebrate);
        animateCharacter3D(charRig, dt, {
          time: animTime,
          running: false,
          cardCelebrateTimer: isCelebrate ? 1.0 : 0,
          cardCelebrateElapsed: isCelebrate ? animTime : 0
        });
      }
      renderer.render(scene, camera);
    }

    return { render };
  }

  /* ==========================================================================
     3B. SHARED GPU HD 3D PORTRAIT BAKER (FOR CARDS, LEADERBOARD, SOCIAL & ADMIN)
         Uses ONE offscreen WebGL2 renderer + real HDRI + LRU cache!
  ========================================================================== */
  const PortraitForge = (() => {
    const cache = new Map();
    const MAX_CACHE = 72;
    let renderer = null;
    let scene = null;
    let camera = null;
    let failed = false;

    function init() {
      if (renderer || failed) return Boolean(renderer);
      try {
        const off = document.createElement("canvas");
        off.width = 216;
        off.height = 252;
        renderer = new THREE.WebGLRenderer({ canvas: off, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(1);
        renderer.setSize(216, 252, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;

        scene = new THREE.Scene();
        EnvForge.attachToScene(renderer, scene, { intensity: 1.2 });

        camera = new THREE.PerspectiveCamera(34, 216 / 252, 0.1, 30);
        camera.position.set(0, 1.38, 4.35);
        camera.lookAt(0, 1.06, 0);

        scene.add(new THREE.HemisphereLight("#E0F2FE", "#1E1B4B", 0.85));
        const key = new THREE.DirectionalLight("#FFF7ED", 1.85);
        key.position.set(3.0, 5.2, 4.6);
        scene.add(key);
        const rim = new THREE.DirectionalLight("#38BDF8", 1.25);
        rim.position.set(-4.0, 3.2, -3.8);
        scene.add(rim);
        const bounce = new THREE.DirectionalLight("#C084FC", 0.62);
        bounce.position.set(2.5, 1.0, -4.0);
        scene.add(bounce);
        return true;
      } catch (err) {
        failed = true;
        return false;
      }
    }

    function clearCache() {
      cache.clear();
    }

    assetListeners.add(clearCache);

    function getPortraitDataURL(avatarId = "fox", eq = {}) {
      const safeEq = eq || {};
      const key = `${avatarId}|${ModelForge.getKeyTag(avatarId)}|${EnvForge.isLoaded() ? "hdr" : "rm"}|${JSON.stringify(safeEq)}`;
      if (cache.has(key)) return cache.get(key);
      if (!init()) return null;

      const rig = buildCharacter3D(avatarId, safeEq);
      rig.root.rotation.y = 0.22; // Heroic 3/4 Brawl-Stars toy angle!
      scene.add(rig.root);
      // Settle skeletal/procedural pose nicely before snapshot
      animateCharacter3D(rig, 0.016, { time: 0.4, running: false });
      if (rig.glb && rig.glb.mixer) rig.glb.mixer.update(0.12);
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL("image/png");
      if (rig.glb && rig.glb.mixer) rig.glb.mixer.stopAllAction();
      scene.remove(rig.root);

      if (cache.size >= MAX_CACHE) {
        const firstKey = cache.keys().next().value;
        cache.delete(firstKey);
      }
      cache.set(key, url);
      return url;
    }

    return { getPortraitDataURL, clearCache };
  })();

  /* ==========================================================================
     4. SUBWAY SURFERS FULL-DEPTH WEBGL2 3D RUNNER RENDERER (SubwayWorld3D)
        - 3 Railway Tracks with gravel ballast, wooden sleepers, steel rails
        - 12 Evolving Worlds (4 per difficulty, shifting every 20 correct gates!)
        - Colorful 3D Subway Train Cars, Multi-story Textured Buildings, Trees,
          Overhead Gantry Arches, Instant Frame-1 Emissive 3D Math Gates,
          Spinning 3D Gold Coins, Power-Ups, Particles & Dynamic Chase Camera!
  ========================================================================== */
  function createSubwayWorld3D(canvas) {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    } catch (err) {
      return null;
    }
    renderer.setPixelRatio(Math.max(1.5, Math.min(global.devicePixelRatio || 1, 2.5)));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2("#7DD3FC", 0.0068);
    EnvForge.attachToScene(renderer, scene, { intensity: 0.90 });

    // Iconic Subway Surfers Chase Camera
    const camera = new THREE.PerspectiveCamera(52, 1.3, 0.2, 240);
    camera.position.set(0, 4.65, 7.45);
    camera.lookAt(0, 1.55, -22);

    // Dynamic World Lighting (rich Subway Surfers contrast & vibrant shadows)
    const hemiLight = new THREE.HemisphereLight("#BAE6FD", "#15803D", 0.66);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight("#FFF7ED", 1.52);
    sunLight.position.set(14, 24, 16);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 90;
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 24;
    sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight("#38BDF8", 0.65);
    rimLight.position.set(-12, 10, -18);
    scene.add(rimLight);

    // --- SHADER SKY DOME ---
    const skyUniforms = {
      topColor: { value: new THREE.Color("#0EA5E9") },
      midColor: { value: new THREE.Color("#7DD3FC") },
      botColor: { value: new THREE.Color("#FEF3C7") }
    };
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(185, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: skyUniforms,
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 topColor;
          uniform vec3 midColor;
          uniform vec3 botColor;
          varying vec3 vWorldPos;
          void main() {
            float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
            vec3 col = mix(botColor, midColor, smoothstep(0.0, 0.26, h));
            col = mix(col, topColor, smoothstep(0.22, 0.78, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `
      })
    );
    scene.add(skyDome);

    // Celestial group (Sun/Moon/Ringed Planet + Rainbow + Fluffy 3D Clouds)
    const skyObjects = new THREE.Group();
    scene.add(skyObjects);

    const celestialSun = new THREE.Mesh(
      new THREE.SphereGeometry(11, 24, 20),
      new THREE.MeshBasicMaterial({ color: "#FDE047" })
    );
    celestialSun.position.set(36, 46, -135);
    skyObjects.add(celestialSun);

    const celestialRing = new THREE.Mesh(
      new THREE.TorusGeometry(19, 1.6, 12, 48),
      new THREE.MeshBasicMaterial({ color: "#FDE047", transparent: true, opacity: 0.85 })
    );
    celestialRing.position.copy(celestialSun.position);
    celestialRing.rotation.set(1.25, 0.3, 0.25);
    celestialRing.visible = false;
    skyObjects.add(celestialRing);

    const rainbowGroup = new THREE.Group();
    ["#EF4444", "#F59E0B", "#FACC15", "#22C55E", "#38BDF8", "#A855F7"].forEach((col, i) => {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(62 - i * 1.9, 0.85, 8, 48, Math.PI),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.46 })
      );
      rainbowGroup.add(arc);
    });
    rainbowGroup.position.set(0, -6, -138);
    skyObjects.add(rainbowGroup);

    // 3D Volumetric Fluffy Clouds
    const clouds3D = [];
    const cloudMat = matStd("#FFFFFF", 0.85, 0.0);
    for (let i = 0; i < 10; i++) {
      const cg = new THREE.Group();
      [[0, 0, 0, 3.6], [-2.8, -0.5, 0.6, 2.5], [3.0, -0.4, -0.5, 2.7], [0.8, 1.1, 0.4, 2.3]].forEach(([x, y, z, r]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), cloudMat);
        puff.position.set(x, y, z);
        cg.add(puff);
      });
      cg.position.set(-70 + i * 16, 24 + (i % 3) * 8, -75 - (i % 4) * 20);
      cg.userData.spd = 1.6 + (i % 3) * 0.8;
      skyObjects.add(cg);
      clouds3D.push(cg);
    }

    // --- 3-LANE SUBWAY SURFERS RAILWAY TRACK + STATION SIDEWALKS ---
    const LANE_X = [-2.55, 0, 2.55];
    const ALL_TRACK_X = [-7.45, -2.55, 0, 2.55, 7.45];
    const TRACK_LEN = 185;
    const GROUND_LEN = 220;
    const TRACK_Z_CENTER = -74;

    const groundMat = new THREE.MeshStandardMaterial({ color: "#F1F5F9", roughness: 0.94, metalness: 0.0 });
    const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(240, GROUND_LEN), groundMat);
    groundPlane.rotation.x = -Math.PI * 0.5;
    groundPlane.position.set(0, -0.16, TRACK_Z_CENTER);
    groundPlane.receiveShadow = true;
    scene.add(groundPlane);

    const ballastBumpMain = TexForge.getBallastBumpTexture(3, 60);
    const ballastBumpSide = TexForge.getBallastBumpTexture(1, 60);
    const ballastMat = new THREE.MeshStandardMaterial({
      color: "#F1F5F9",
      roughness: 0.92,
      metalness: 0.02,
      bumpMap: ballastBumpMain,
      bumpScale: 0.07
    });
    const trackBed = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.24, TRACK_LEN), ballastMat);
    trackBed.position.set(0, -0.12, TRACK_Z_CENTER);
    trackBed.receiveShadow = true;
    scene.add(trackBed);

    // Side siding track beds (1:1 aspect ratio ballast material!) + Concrete Station Sidewalks
    const sidingBallastMat = new THREE.MeshStandardMaterial({
      color: "#E2E8F0",
      roughness: 0.92,
      metalness: 0.02,
      bumpMap: ballastBumpSide,
      bumpScale: 0.06
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: "#F8FAFC", roughness: 0.84, metalness: 0.04 });
    const concreteEdgeMat = matStd("#64748B", 0.82, 0.05);
    [-7.45, 7.45].forEach(sx => {
      const sidingBed = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.18, TRACK_LEN),
        [concreteEdgeMat, concreteEdgeMat, sidingBallastMat, concreteEdgeMat, concreteEdgeMat, concreteEdgeMat]
      );
      sidingBed.position.set(sx, -0.11, TRACK_Z_CENTER);
      sidingBed.receiveShadow = true;
      scene.add(sidingBed);
    });
    [-10.9, 10.9].forEach(px => {
      const walk = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 0.26, TRACK_LEN),
        [concreteEdgeMat, concreteEdgeMat, sidewalkMat, concreteEdgeMat, concreteEdgeMat, concreteEdgeMat]
      );
      walk.position.set(px, -0.05, TRACK_Z_CENTER);
      walk.receiveShadow = true;
      scene.add(walk);
    });

    // 10 Gleaming Metallic Steel Rails (2-part rail base + shiny top head!) + Overhead Catenary Wires
    const railBaseMat = matStd("#475569", 0.55, 0.65);
    const railHeadMat = matStd("#E2E8F0", 0.18, 0.92);
    ALL_TRACK_X.forEach(lx => {
      [-0.68, 0.68].forEach(off => {
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, TRACK_LEN), railBaseMat);
        base.position.set(lx + off, 0.06, TRACK_Z_CENTER);
        base.receiveShadow = true;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, TRACK_LEN), railHeadMat);
        head.position.set(lx + off, 0.125, TRACK_Z_CENTER);
        scene.add(base, head);
      });
    });
    const wireMat = matStd("#475569", 0.4, 0.7);
    LANE_X.forEach(lx => {
      const wire = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, TRACK_LEN), wireMat);
      wire.position.set(lx, 6.88, TRACK_Z_CENTER);
      scene.add(wire);
    });

    // Raised Painted Station Curbs on both sides (synchronized scrolling blocks on top AND inner walls!)
    const curbMat = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.58, metalness: 0.08 });
    const curbSidePosMat = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.62, metalness: 0.08 });
    const curbSideNegMat = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.62, metalness: 0.08 });
    const curbMats = [curbSidePosMat, curbSideNegMat, curbMat, concreteEdgeMat, concreteEdgeMat, concreteEdgeMat];
    [-4.95, 4.95].forEach(cx => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.52, TRACK_LEN), curbMats);
      curb.position.set(cx, 0.18, TRACK_Z_CENTER);
      curb.receiveShadow = true;
      curb.castShadow = true;
      scene.add(curb);
    });

    // Active Lane Glowing Guide Carpet
    const laneCarpetMat = new THREE.MeshBasicMaterial({ color: "#FACC15", transparent: true, opacity: 0.14, depthWrite: false });
    const laneCarpet = new THREE.Mesh(new THREE.PlaneGeometry(2.15, TRACK_LEN), laneCarpetMat);
    laneCarpet.rotation.x = -Math.PI * 0.5;
    laneCarpet.position.set(0, 0.025, TRACK_Z_CENTER);
    scene.add(laneCarpet);

    // Dense Realistic Scrolling 3D Wooden Sleepers across ALL 5 tracks (InstancedMesh = 1 draw call!)
    const SLEEPER_ROWS = 96;
    const SLEEPER_STEP = 1.45;
    const sleeperGeo = new THREE.BoxGeometry(2.12, 0.09, 0.38);
    const sleeperMat = new THREE.MeshStandardMaterial({ map: TexForge.getWoodTexture(), roughness: 0.84, metalness: 0.06 });
    const sleepersInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, SLEEPER_ROWS * ALL_TRACK_X.length);
    sleepersInst.receiveShadow = true;
    scene.add(sleepersInst);
    const dummyObj = new THREE.Object3D();

    // --- OVERHEAD 3D SUBWAY GANTRY ARCHES ---
    const archGroup = new THREE.Group();
    scene.add(archGroup);
    const arches3D = [];
    const archMatMain = matStd("#F59E0B", 0.35, 0.55);
    const archMatGlow = matStd("#38BDF8", 0.2, 0.2, { emissive: "#38BDF8", emissiveIntensity: 0.75 });
    for (let i = 0; i < 4; i++) {
      const ag = new THREE.Group();
      [-5.15, 5.15].forEach(px => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.2, 0.45), archMatMain);
        post.position.set(px, 3.6, 0);
        post.castShadow = true;
        ag.add(post);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.42, 0.45), archMatMain);
      beam.position.set(0, 7.1, 0);
      beam.castShadow = true;
      ag.add(beam);
      const neonBar = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.14, 0.52), archMatGlow);
      neonBar.position.set(0, 6.82, 0);
      ag.add(neonBar);
      // Hanging Subway signal lamps
      [-2.55, 0, 2.55].forEach(lx => {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), archMatGlow);
        lamp.position.set(lx, 6.55, 0);
        ag.add(lamp);
      });
      ag.position.z = -18 - i * 38;
      archGroup.add(ag);
      arches3D.push(ag);
    }

    // --- COLORFUL 3D SUBWAY SURFERS TRAIN CARS & SCENERY PROPS ---
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);
    let sceneryItems = [];

    function buildSubwayTrainCar(bodyHex, stripeHex, accentHex) {
      const g = new THREE.Group();
      const sideTex = TexForge.getTrainTexture(bodyHex, stripeHex, accentHex);
      const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.32, metalness: 0.25 });
      const endMat = matStd(bodyHex, 0.35, 0.25);
      const roofMat = matStd("#E2E8F0", 0.45, 0.35);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.55, 3.05, 11.2),
        [sideMat, sideMat, roofMat, matStd("#1E293B", 0.8), endMat, endMat]
      );
      body.position.set(0, 1.95, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      // Curved roof cap + AC units (iconic Subway Surfers silhouette!)
      const roofCap = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.28, 11.1, 16, 1, false, 0, Math.PI), roofMat);
      roofCap.rotation.z = Math.PI * 0.5;
      roofCap.rotation.y = Math.PI * 0.5;
      roofCap.scale.set(1, 0.26, 1);
      roofCap.position.set(0, 3.45, 0);
      g.add(roofCap);

      [-3.0, 3.0].forEach(az => {
        const ac = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.35, 1.8), matStd("#94A3B8", 0.5, 0.4));
        ac.position.set(0, 3.72, az);
        g.add(ac);
      });

      // Front windshield + glowing LED route marquee + headlights + chrome bumper!
      const wind = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.05, 0.12), matStd("#0284C7", 0.12, 0.65, { emissive: "#0369A1", emissiveIntensity: 0.35 }));
      wind.position.set(0, 2.42, 5.6);
      g.add(wind);

      const marquee = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.28, 0.14),
        matStd("#0F172A", 0.2, 0.3, { emissive: stripeHex, emissiveIntensity: 0.85 })
      );
      marquee.position.set(0, 3.16, 5.6);
      g.add(marquee);

      const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.38, 0.35), matStd("#334155", 0.35, 0.75));
      bumper.position.set(0, 0.62, 5.65);
      g.add(bumper);

      [-0.78, 0.78].forEach(hx => {
        const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.12, 16), matStd("#FEF08A", 0.1, 0.2, { emissive: "#FDE047", emissiveIntensity: 1.2 }));
        hl.rotation.x = Math.PI * 0.5;
        hl.position.set(hx, 1.25, 5.64);
        g.add(hl);
      });

      // Wheel bogies underneath
      [-3.5, 3.5].forEach(bz => {
        const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 2.2), matStd("#1E293B", 0.7, 0.4));
        bogie.position.set(0, 0.35, bz);
        g.add(bogie);
      });
      return g;
    }

    function buildThemedBuilding(theme, idx) {
      const g = new THREE.Group();
      const pack = theme.propPack;
      const isNight = Boolean(theme.stars);
      const palettes = {
        meadow:   [["#FFFDF7", "#EF4444", "#38BDF8"], ["#FEF3C7", "#F59E0B", "#0EA5E9"], ["#ECFDF5", "#10B981", "#38BDF8"]],
        candy:    [["#FCE7F3", "#EC4899", "#FDE047"], ["#EDE9FE", "#A855F7", "#67E8F9"], ["#FEF9C3", "#F472B6", "#34D399"]],
        beach:    [["#FEF3C7", "#0EA5E9", "#38BDF8"], ["#FFFFFF", "#F97316", "#2DD4BF"], ["#FFEDD5", "#EF4444", "#38BDF8"]],
        clouds:   [["#FFFFFF", "#FACC15", "#60A5FA"], ["#EFF6FF", "#A855F7", "#FDE047"], ["#FEF3C7", "#EC4899", "#38BDF8"]],
        canyon:   [["#FDBA74", "#C2410C", "#FDE047"], ["#FED7AA", "#9A3412", "#38BDF8"], ["#FDE68A", "#B45309", "#F97316"]],
        forest:   [["#64748B", "#2563EB", "#FDE047"], ["#475569", "#10B981", "#FACC15"], ["#334155", "#7C3AED", "#5EEAD4"]],
        frost:    [["#E0F2FE", "#0284C7", "#FDE047"], ["#FFFFFF", "#38BDF8", "#F472B6"], ["#BAE6FD", "#1D4ED8", "#FEF08A"]],
        atlantis: [["#F8FAFC", "#06B6D4", "#67E8F9"], ["#CCFBF1", "#FACC15", "#38BDF8"], ["#E0F2FE", "#0891B2", "#FDE047"]],
        dragon:   [["#44403C", "#EA580C", "#FB923C"], ["#3F3F46", "#9333EA", "#FACC15"], ["#292524", "#DC2626", "#F97316"]],
        neon:     [["#1E1B4B", "#EC4899", "#22D3EE"], ["#0F172A", "#22D3EE", "#F472B6"], ["#312E81", "#A855F7", "#FDE047"]],
        galaxy:   [["#1E1B4B", "#8B5CF6", "#38BDF8"], ["#312E81", "#38BDF8", "#F472B6"], ["#1E293B", "#C084FC", "#FDE047"]],
        citadel:  [["#4C1D95", "#FACC15", "#FDE047"], ["#312E81", "#EC4899", "#38BDF8"], ["#5B21B6", "#F59E0B", "#FEF08A"]]
      };
      const palList = palettes[pack] || palettes.meadow;
      const [wallC, trimC, winC] = palList[idx % palList.length];

      const bw = 4.2 + (idx % 3) * 1.1;
      const bh = 6.2 + (idx % 4) * 2.4;
      const bd = 5.4 + (idx % 2) * 1.6;
      const tex = TexForge.getBuildingTexture(wallC, trimC, winC, isNight);
      const bMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: isNight ? 0.45 : 0.65,
        metalness: isNight ? 0.25 : 0.05,
        emissive: isNight ? winC : "#000000",
        emissiveIntensity: isNight ? 0.14 : 0
      });

      const main = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
      main.position.set(0, bh * 0.5, 0);
      main.castShadow = true;
      main.receiveShadow = true;
      g.add(main);

      // Pitched roof / Spire / Neon rooftop billboard
      if (pack === "neon" || pack === "galaxy" || pack === "citadel") {
        const neonSign = new THREE.Mesh(
          new THREE.BoxGeometry(bw * 0.8, 1.1, 0.25),
          matStd(trimC, 0.2, 0.3, { emissive: trimC, emissiveIntensity: 0.9 })
        );
        neonSign.position.set(0, bh + 0.9, 0);
        g.add(neonSign);
      } else if (pack === "dragon") {
        const crystal = new THREE.Mesh(
          new THREE.ConeGeometry(bw * 0.35, 3.2, 6),
          matStd("#A855F7", 0.2, 0.3, { emissive: "#9333EA", emissiveIntensity: 0.55 })
        );
        crystal.position.set(0, bh + 1.5, 0);
        g.add(crystal);
      } else {
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, 2.6, 4),
          matStd(trimC, 0.5, 0.08)
        );
        roof.rotation.y = Math.PI * 0.25;
        roof.position.set(0, bh + 1.3, 0);
        roof.castShadow = true;
        g.add(roof);
      }
      return g;
    }

    function buildLushTree3D(theme, idx) {
      const g = new THREE.Group();
      const pack = theme.propPack;
      if (pack === "candy") {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.2, 12), matStd("#FFFFFF", 0.3));
        stick.position.set(0, 1.6, 0);
        const popCol = idx % 2 === 0 ? "#EC4899" : "#38BDF8";
        const candy = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.45, 24), matStd(popCol, 0.2, 0.15, { emissive: popCol, emissiveIntensity: 0.15 }));
        candy.rotation.x = Math.PI * 0.5; candy.position.set(0, 3.5, 0);
        candy.castShadow = true;
        g.add(stick, candy);
        return g;
      }
      if (pack === "dragon" || pack === "neon" || pack === "galaxy" || pack === "atlantis") {
        const cCol = pack === "dragon" ? "#9333EA" : theme.archAccent;
        [[0, 2.1, 0, 0.85, 4.2], [0.85, 1.3, 0.4, 0.55, 2.6], [-0.75, 1.1, -0.3, 0.5, 2.2]].forEach(([x, y, z, r, h]) => {
          const crys = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), matStd(cCol, 0.18, 0.35, { emissive: cCol, emissiveIntensity: 0.48 }));
          crys.position.set(x, y, z); crys.castShadow = true;
          g.add(crys);
        });
        return g;
      }
      if (pack === "canyon") {
        const cMat = matStd("#15803D", 0.6);
        const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 2.6, 8, 14), cMat);
        trunk.position.set(0, 1.6, 0); trunk.castShadow = true;
        const arm1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.0, 8, 12), cMat);
        arm1.position.set(-0.62, 1.9, 0); arm1.rotation.z = 0.55;
        const arm2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.9, 8, 12), cMat);
        arm2.position.set(0.60, 1.5, 0); arm2.rotation.z = -0.55;
        g.add(trunk, arm1, arm2);
        return g;
      }
      // Lush multi-cluster 3D tree / snowy pine / palm
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 2.2, 12), matStd("#78350F", 0.82));
      trunk.position.set(0, 1.1, 0); trunk.castShadow = true;
      g.add(trunk);
      const leafCol = pack === "frost" ? "#0284C7" : (pack === "forest" ? "#059669" : "#22C55E");
      const leafMat = matStd(leafCol, 0.62);
      if (pack === "frost" || pack === "forest") {
        [0, 1, 2].forEach(t => {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(1.65 - t * 0.35, 1.9, 14), leafMat);
          cone.position.set(0, 2.2 + t * 1.15, 0); cone.castShadow = true;
          g.add(cone);
        });
      } else {
        [[0, 2.9, 0, 1.35], [-0.85, 2.35, 0.4, 0.95], [0.85, 2.4, -0.35, 1.0], [0, 2.5, 0.75, 0.9]].forEach(([x, y, z, r]) => {
          const fol = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 14), leafMat);
          fol.position.set(x, y, z); fol.castShadow = true;
          g.add(fol);
        });
      }
      return g;
    }

    function rebuildWorldScenery(theme) {
      while (sceneryGroup.children.length > 0) sceneryGroup.remove(sceneryGroup.children[0]);
      sceneryItems = [];

      const trainPalettes = [
        [theme.archColor, "#FACC15", "#FFFFFF"],
        [theme.gateColors[0], "#F472B6", "#38BDF8"],
        [theme.gateColors[1], "#34D399", "#FEF08A"]
      ];

      // 8 Colorful Subway Train Cars on decorative outer sidings (x = ±7.4)!
      for (let i = 0; i < 8; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const tp = trainPalettes[i % trainPalettes.length];
        const car = buildSubwayTrainCar(tp[0], tp[1], tp[2]);
        car.position.set(side * 7.45, 0, -14 - i * 21);
        sceneryGroup.add(car);
        sceneryItems.push({ obj: car, span: 168 });
      }

      // 16 Multi-story Textured Buildings (inner city wall) + 14 Outer Skyline Towers + Lush 3D Trees!
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const bld = buildThemedBuilding(theme, i);
        bld.position.set(side * (12.6 + (i % 2) * 1.4), 0, -8 - i * 10.5);
        sceneryGroup.add(bld);
        sceneryItems.push({ obj: bld, span: 168 });

        // Second-tier taller city skyline buildings behind the front row for rich Subway Surfers depth!
        const tower = buildThemedBuilding(theme, i + 5);
        tower.scale.set(1.35, 1.55 + (i % 3) * 0.25, 1.35);
        tower.position.set(side * (23.5 + (i % 3) * 2.4), 0, -13 - i * 10.5);
        sceneryGroup.add(tower);
        sceneryItems.push({ obj: tower, span: 168 });

        // Decorative station lamp post along the outer rail curb
        const pole = new THREE.Group();
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.6, 10), matStd("#334155", 0.35, 0.7));
        post.position.set(0, 2.3, 0);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 12, 10),
          matStd("#FEF08A", 0.1, 0.1, { emissive: "#FDE047", emissiveIntensity: 0.95 })
        );
        bulb.position.set(0, 4.75, 0);
        pole.add(post, bulb);
        pole.position.set(side * 9.5, 0, -5 - i * 10.5);
        sceneryGroup.add(pole);
        sceneryItems.push({ obj: pole, span: 168 });

        const tree = buildLushTree3D(theme, i);
        tree.position.set(side * 10.2, 0, -10 - i * 10.5);
        sceneryGroup.add(tree);
        sceneryItems.push({ obj: tree, span: 168 });
      }

      // Distant 3D Horizon Mountain / Hill Ring so the far skyline feels lush & complete
      const hillMat = matStd(theme.hillFar || theme.groundBot, 0.85, 0.02);
      for (let hIdx = 0; hIdx < 11; hIdx++) {
        const hx = -85 + hIdx * 17;
        const hr = 14 + (hIdx % 3) * 6;
        const hh = 15 + (hIdx % 4) * 7;
        const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 7), hillMat);
        hill.position.set(hx, hh * 0.42 - 1, -122 - (hIdx % 2) * 14);
        sceneryGroup.add(hill);
      }
    }

    // --- 3D GLOWING HOLOGRAPHIC MATH GATES (INSTANT LEGIBLE SIGNS!) ---
    const gateGroup = new THREE.Group();
    scene.add(gateGroup);
    let activeGateObj = null;
    const gateSlots = [];

    for (let i = 0; i < 3; i++) {
      const sg = new THREE.Group();
      sg.position.x = LANE_X[i];

      const pylonMat = matStd("#2563EB", 0.28, 0.55);
      const pylonL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.75, 0.52), pylonMat);
      pylonL.position.set(-1.14, 2.375, 0); pylonL.castShadow = true;
      const pylonR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.75, 0.52), pylonMat);
      pylonR.position.set(1.14, 2.375, 0); pylonR.castShadow = true;
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.28, 0.54), pylonMat);
      topBeam.position.set(0, 4.72, 0); topBeam.castShadow = true;
      sg.add(pylonL, pylonR, topBeam);

      const curtainMat = new THREE.MeshBasicMaterial({ color: "#38BDF8", transparent: true, opacity: 0.20, side: THREE.DoubleSide });
      const curtain = new THREE.Mesh(new THREE.PlaneGeometry(2.02, 3.25), curtainMat);
      curtain.position.set(0, 1.65, 0);
      sg.add(curtain);

      // High-DPI 3D Rounded Answer Plaque raised overhead so EVERY character passes cleanly underneath!
      const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.24, 0.24), matStd("#1E293B", 0.3, 0.6));
      plaqueFrame.position.set(0, 3.92, 0.16);
      plaqueFrame.castShadow = true;
      sg.add(plaqueFrame);

      const signMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF", fog: false });
      const signFace = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 1.14), signMat);
      signFace.position.set(0, 3.92, 0.29);
      sg.add(signFace);

      // Selected lane glowing floor ring
      const selRingMat = new THREE.MeshBasicMaterial({ color: "#FDE047", side: THREE.DoubleSide, transparent: true, opacity: 0.65 });
      const selRing = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 1.05, 24),
        selRingMat
      );
      selRing.rotation.x = -Math.PI * 0.5;
      selRing.position.set(0, 0.04, 0.4);
      sg.add(selRing);

      gateGroup.add(sg);
      gateSlots.push({ sg, pylonMat, curtainMat, signMat, selRing, selRingMat, lastSelected: null, lastOutcome: null });
    }

    // --- 3D SPINNING GOLD COIN POOL ---
    const coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.14, 24);
    coinGeo.rotateX(Math.PI * 0.5);
    const coinMat = matStd("#FACC15", 0.16, 0.88, { emissive: "#B45309", emissiveIntensity: 0.24 });
    const coinPool = [];
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(coinGeo, coinMat);
      m.castShadow = true;
      m.visible = false;
      scene.add(m);
      coinPool.push(m);
    }

    // --- 3D HOVERING POWER-UP POOL (UPRIGHT CAMERA-FACING CIRCLE ICON + METALLIC COIN RIM) ---
    const puPool = [];
    const puRimGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.12, 28);
    puRimGeo.rotateX(Math.PI * 0.5);
    const puFaceGeo = new THREE.CircleGeometry(0.55, 28);
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.74, 0.058, 10, 28),
        matStd("#F59E0B", 0.2, 0.5, { emissive: "#F59E0B", emissiveIntensity: 0.85 })
      );
      const rim = new THREE.Mesh(puRimGeo, matStd("#E2E8F0", 0.25, 0.72));
      const disc = new THREE.Mesh(
        puFaceGeo,
        new THREE.MeshBasicMaterial({ color: "#FFFFFF", fog: false })
      );
      disc.position.z = 0.068;
      g.add(ring, rim, disc);
      g.visible = false;
      scene.add(g);
      puPool.push({ g, ring, rim, disc });
    }

    // --- 3D CONFETTI & SPARKLE PARTICLES ---
    const partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.06);
    const partPool = [];
    const partColors = ["#EF4444", "#FACC15", "#10B981", "#38BDF8", "#A855F7", "#EC4899"];
    for (let i = 0; i < 64; i++) {
      const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: partColors[i % partColors.length] }));
      m.visible = false;
      scene.add(m);
      partPool.push({ m, active: false, vx: 0, vy: 0, vz: 0, life: 0 });
    }

    // Fast/Turbo 3D Speed Streaks along track edges
    const speedLinesGroup = new THREE.Group();
    const speedStreakMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.48, fog: false });
    const speedStreakGeo = new THREE.BoxGeometry(0.055, 0.055, 3.8);
    const speedStreaks = [];
    for (let s = 0; s < 12; s++) {
      const st = new THREE.Mesh(speedStreakGeo, speedStreakMat);
      st.position.set(
        (s % 2 === 0 ? -1 : 1) * (4.15 + (s % 3) * 0.45),
        1.15 + (s % 4) * 0.72,
        -6 - s * 9.5
      );
      speedLinesGroup.add(st);
      speedStreaks.push(st);
    }
    speedLinesGroup.visible = false;
    scene.add(speedLinesGroup);

    function spawnBurst3D(x, y, z, count = 26) {
      let spawned = 0;
      for (const p of partPool) {
        if (p.active) continue;
        p.active = true;
        p.m.visible = true;
        p.m.position.set(x, y, z);
        const ang = Math.random() * Math.PI * 2;
        const spd = 3 + Math.random() * 6.5;
        p.vx = Math.cos(ang) * spd;
        p.vy = 3.5 + Math.random() * 6;
        p.vz = (Math.random() - 0.5) * 6;
        p.life = 0.7 + Math.random() * 0.45;
        if (++spawned >= count) break;
      }
    }

    // --- 3D RUNNER CHARACTER & CAMERA-FACING MULTI-CARD REVEAL STAGE ---
    let runnerRig = null;
    let runnerKey = "";
    let appliedThemeId = "";
    let sleeperScrollZ = 0;
    let camCelebrateBlend = 0;
    let smoothCamX = 0;

    // Dedicated world-space Multi-Card Reveal Stage (ALWAYS renders on top — NEVER occluded by gates/arches/trains!)
    const cardStageGroup = new THREE.Group();
    cardStageGroup.visible = false;
    cardStageGroup.renderOrder = 9990;
    scene.add(cardStageGroup);
    const MAX_REVEAL_CARDS = 6;
    const cardStageSlots = [];
    const cardBackPlateGeo = new THREE.PlaneGeometry(1.48, 1.92);
    const cardFaceGeo = new THREE.PlaneGeometry(1.38, 1.82);
    const cardHaloGeo = new THREE.RingGeometry(0.98, 1.14, 32);
    for (let i = 0; i < MAX_REVEAL_CARDS; i++) {
      const slotGroup = new THREE.Group();

      const haloMat = new THREE.MeshBasicMaterial({ color: "#FDE047", transparent: true, opacity: 0.56, side: THREE.DoubleSide, fog: false, depthTest: false, depthWrite: false });
      const halo = new THREE.Mesh(cardHaloGeo, haloMat);
      halo.position.z = -0.04;
      halo.renderOrder = 9991;
      slotGroup.add(halo);

      const edgeMat = new THREE.MeshBasicMaterial({ color: "#FACC15", fog: false, depthTest: false, depthWrite: false });
      const backPlate = new THREE.Mesh(cardBackPlateGeo, edgeMat);
      backPlate.position.z = -0.02;
      backPlate.renderOrder = 9993;
      slotGroup.add(backPlate);

      const faceMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF", fog: false, depthTest: false, depthWrite: false });
      const faceMesh = new THREE.Mesh(cardFaceGeo, faceMat);
      faceMesh.position.z = 0;
      faceMesh.renderOrder = 9995;
      slotGroup.add(faceMesh);

      slotGroup.visible = false;
      cardStageGroup.add(slotGroup);
      cardStageSlots.push({ group: slotGroup, edgeMat, faceMat, haloMat, cardKey: "" });
    }

    function updateCardStage(cards, laneWorldX, timer, elapsed, totalDur, aspect) {
      if (!cards || !cards.length || timer <= 0) {
        cardStageGroup.visible = false;
        return;
      }
      cardStageGroup.visible = true;
      const count = Math.min(cards.length, MAX_REVEAL_CARDS);

      // Smooth ease-out-back pop in (0..0.34s) & smooth ease-out fade shrink (last 0.28s)
      let pop = 1;
      if (elapsed < 0.34) {
        const u = Math.max(0, Math.min(1, elapsed / 0.34));
        const c1 = 1.35, c3 = c1 + 1;
        pop = 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
      } else if (timer < 0.28) {
        const u = Math.max(0, Math.min(1, timer / 0.28));
        pop = u * u * (3 - 2 * u);
      }

      // Fit 1..6 cards side-by-side cleanly inside both desktop & mobile portrait viewports!
      const isPortrait = aspect < 0.85;
      let cardScale = count === 1 ? 1.06 : (count === 2 ? 0.96 : (count === 3 ? 0.86 : Math.max(0.56, 2.55 / count)));
      if (isPortrait) {
        cardScale *= count === 1 ? 0.92 : Math.min(0.86, 2.25 / (count * 1.12));
      }
      const spacing = 1.54 * cardScale;
      const startX = -((count - 1) * spacing) * 0.5;

      cardStageGroup.position.set(laneWorldX, 3.22, 0.08);
      for (let i = 0; i < MAX_REVEAL_CARDS; i++) {
        const slot = cardStageSlots[i];
        if (i < count) {
          const card = cards[i];
          const key = `${card.id}|${card.earnReason || card.req || ""}`;
          if (slot.cardKey !== key) {
            slot.cardKey = key;
            if (slot.faceMat.map) slot.faceMat.map.dispose();
            slot.faceMat.map = TexForge.makeCardRevealTexture(card);
            slot.faceMat.needsUpdate = true;
            slot.edgeMat.color.set(card.rarityBorder || "#FACC15");
            slot.haloMat.color.set(card.rarityBorder || "#FDE047");
          }
          slot.group.visible = true;
          const relIdx = i - (count - 1) * 0.5;
          const gentleFloat = Math.sin(elapsed * 2.5 + i * 0.85) * 0.065;
          slot.group.position.set(startX + i * spacing, gentleFloat, -Math.abs(relIdx) * 0.14);
          slot.group.rotation.y = -relIdx * 0.09 + Math.sin(elapsed * 1.6 + i) * 0.04;
          slot.group.scale.setScalar(Math.max(0.01, cardScale * pop));
        } else {
          slot.group.visible = false;
        }
      }
    }

    function syncTheme(theme, turboActive) {
      if (appliedThemeId !== theme.id) {
        appliedThemeId = theme.id;
        skyUniforms.topColor.value.set(theme.sky[0]);
        skyUniforms.midColor.value.set(theme.sky[1]);
        skyUniforms.botColor.value.set(theme.sky[2]);
        scene.fog.color.set(theme.sky[1]);
        hemiLight.color.set(theme.sky[1]);
        hemiLight.groundColor.set(theme.groundBot);
        curbMat.map = TexForge.getCurbTexture(theme.curbA, theme.curbB || "#FFFDF7");
        curbMat.needsUpdate = true;
        curbSidePosMat.map = TexForge.getCurbSideTexture(theme.curbA, theme.curbB || "#FFFDF7", "p");
        curbSidePosMat.needsUpdate = true;
        curbSideNegMat.map = TexForge.getCurbSideTexture(theme.curbA, theme.curbB || "#FFFDF7", "n");
        curbSideNegMat.needsUpdate = true;
        sidewalkMat.map = TexForge.getSidewalkTexture(theme.curbA);
        sidewalkMat.needsUpdate = true;
        archMatMain.color.set(theme.archColor);
        archMatGlow.color.set(theme.archAccent);
        archMatGlow.emissive.set(theme.archAccent);

        const gStyle = (theme.propPack === "neon" || theme.propPack === "galaxy" || theme.propPack === "citadel")
          ? "grid"
          : (theme.propPack === "dragon"
            ? "lava"
            : (theme.propPack === "frost" || theme.propPack === "atlantis"
              ? "frost"
              : (theme.propPack === "candy"
                ? "candy"
                : (theme.propPack === "beach" || theme.propPack === "canyon" ? "sand" : "grass"))));
        groundMat.map = TexForge.getGroundTexture(theme.groundTop, theme.groundBot, gStyle);
        groundMat.needsUpdate = true;

        ballastMat.map = TexForge.getBallastTexture(theme.roadTop, theme.roadBot, 3, 60);
        ballastMat.needsUpdate = true;
        sidingBallastMat.map = TexForge.getBallastTexture(theme.roadTop, theme.roadBot, 1, 60);
        sidingBallastMat.needsUpdate = true;

        celestialRing.visible = theme.celestial === "planet";
        rainbowGroup.visible = theme.celestial === "rainbow_sun";
        celestialSun.material.color.set(
          theme.celestial === "planet" ? "#A855F7"
            : (theme.celestial === "neon_moon" ? "#EC4899"
            : (theme.celestial === "lava_sun" ? "#FB923C" : "#FDE047"))
        );

        rebuildWorldScenery(theme);
      }
      if (turboActive) {
        skyUniforms.topColor.value.set("#5B21B6");
        skyUniforms.midColor.value.set("#EC4899");
        scene.fog.color.set("#DB2777");
        laneCarpetMat.color.set("#F472B6");
        laneCarpetMat.opacity = 0.28;
      } else {
        skyUniforms.topColor.value.set(theme.sky[0]);
        skyUniforms.midColor.value.set(theme.sky[1]);
        scene.fog.color.set(theme.sky[1]);
        laneCarpetMat.color.set(theme.curbA);
        laneCarpetMat.opacity = 0.16;
      }
    }

    function syncRunnerModel(avatarId, eq, turbo) {
      const effEq = { ...(eq || {}) };
      if (!effEq.board && turbo) effEq.board = "hoverboard";
      const key = avatarId + "|" + ModelForge.getKeyTag(avatarId) + "|" + JSON.stringify(effEq);
      if (key === runnerKey && runnerRig) return;
      runnerKey = key;
      if (runnerRig) {
        if (runnerRig.glb && runnerRig.glb.mixer) runnerRig.glb.mixer.stopAllAction();
        scene.remove(runnerRig.root);
      }
      runnerRig = buildCharacter3D(avatarId, effEq);
      runnerRig.root.rotation.y = Math.PI; // Facing forward down -Z railway!
      scene.add(runnerRig.root);
    }

    function syncGateTextures(gate, selectedLane) {
      if (!gate) {
        gateGroup.visible = false;
        return;
      }
      gateGroup.visible = true;
      const isNewGate = activeGateObj !== gate;
      activeGateObj = gate;

      for (let i = 0; i < 3; i++) {
        const slot = gateSlots[i];
        const isSel = i === selectedLane;
        const col = gate.colors[i];
        const outcome = (gate.resolved && gate.passedLane === i) ? (gate.outcome || null) : null;
        if (isNewGate || slot.lastSelected !== isSel || slot.lastOutcome !== outcome) {
          slot.lastSelected = isSel;
          slot.lastOutcome = outcome;
          let signBg = col;
          let signHighlight = isSel;
          if (outcome === "correct") {
            slot.pylonMat.color.set("#10B981");
            slot.pylonMat.emissive.set("#10B981");
            slot.pylonMat.emissiveIntensity = 0.9;
            slot.curtainMat.color.set("#34D399");
            slot.curtainMat.opacity = 0.55;
            slot.selRingMat.color.set("#34D399");
            slot.selRing.visible = true;
            signBg = "#059669";
            signHighlight = true;
          } else if (outcome === "wrong") {
            slot.pylonMat.color.set("#EF4444");
            slot.pylonMat.emissive.set("#F59E0B");
            slot.pylonMat.emissiveIntensity = 0.95;
            slot.curtainMat.color.set("#FACC15");
            slot.curtainMat.opacity = 0.52;
            slot.selRingMat.color.set("#EF4444");
            slot.selRing.visible = true;
            signBg = "#DC2626";
            signHighlight = true;
          } else if (outcome === "shield") {
            slot.pylonMat.color.set("#06B6D4");
            slot.pylonMat.emissive.set("#22D3EE");
            slot.pylonMat.emissiveIntensity = 0.85;
            slot.curtainMat.color.set("#67E8F9");
            slot.curtainMat.opacity = 0.48;
            slot.selRingMat.color.set("#22D3EE");
            slot.selRing.visible = true;
            signBg = "#0891B2";
            signHighlight = true;
          } else {
            slot.pylonMat.emissive.set("#000000");
            slot.pylonMat.emissiveIntensity = 0;
            slot.pylonMat.color.set(isSel ? "#FACC15" : col);
            slot.curtainMat.color.set(isSel ? "#FEF08A" : col);
            slot.curtainMat.opacity = isSel ? 0.30 : 0.16;
            slot.selRingMat.color.set("#FDE047");
            slot.selRing.visible = isSel;
          }
          if (slot.signMat.map) slot.signMat.map.dispose();
          slot.signMat.map = TexForge.makeGateSignTexture(gate.choices[i], signBg, signHighlight);
          slot.signMat.needsUpdate = true;
        }
      }
    }

    // Map Runner logical z (146 -> 0 -> -10) to 3D world Z (-67 -> 0 -> +5) for longer thinking time + crisp gate visibility!
    function mapZ(logicalZ) {
      return -logicalZ * 0.46;
    }

    function resize(w, h) {
      if (w < 10 || h < 10) return;
      renderer.setPixelRatio(Math.max(1.5, Math.min(global.devicePixelRatio || 1, 2.5)));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Slightly wider FOV on portrait mobile so all 3 railway lanes + trains frame gorgeously!
      camera.fov = camera.aspect < 0.85 ? 64 : 52;
      camera.updateProjectionMatrix();
    }

    function renderFrame(state) {
      const { dt, speed, theme, runner, avatarId, eq, fastMode } = state;

      syncTheme(theme, runner.turboTimer > 0);
      syncRunnerModel(avatarId, eq, runner.turboTimer > 0);

      // Scroll wooden sleepers & floor textures TOWARD +Z (matching running direction 1:1 with zero slip!)
      const dzWorld = speed * dt * 0.46;
      sleeperScrollZ = (sleeperScrollZ + dzWorld) % SLEEPER_STEP;
      const trackUvDelta = dzWorld * (60 / TRACK_LEN);
      const curbUvDelta = dzWorld * (46 / TRACK_LEN);
      const groundUvDelta = dzWorld * (28 / GROUND_LEN);
      if (ballastMat.map) ballastMat.map.offset.y = (ballastMat.map.offset.y + trackUvDelta) % 1;
      ballastBumpMain.offset.y = (ballastBumpMain.offset.y + trackUvDelta) % 1;
      if (sidingBallastMat.map) sidingBallastMat.map.offset.y = (sidingBallastMat.map.offset.y + trackUvDelta) % 1;
      ballastBumpSide.offset.y = (ballastBumpSide.offset.y + trackUvDelta) % 1;
      if (sidewalkMat.map) sidewalkMat.map.offset.y = (sidewalkMat.map.offset.y + curbUvDelta) % 1;
      if (curbMat.map) curbMat.map.offset.y = (curbMat.map.offset.y + curbUvDelta) % 1;
      if (curbSidePosMat.map) curbSidePosMat.map.offset.x = (curbSidePosMat.map.offset.x + curbUvDelta) % 1;
      if (curbSideNegMat.map) curbSideNegMat.map.offset.x = ((curbSideNegMat.map.offset.x - curbUvDelta) % 1 + 1) % 1;
      if (groundMat.map) groundMat.map.offset.y = (groundMat.map.offset.y + groundUvDelta) % 1;

      let instIdx = 0;
      for (let r = 0; r < SLEEPER_ROWS; r++) {
        const sz = 10 - r * SLEEPER_STEP + sleeperScrollZ;
        for (let l = 0; l < ALL_TRACK_X.length; l++) {
          dummyObj.position.set(ALL_TRACK_X[l], 0.025, sz);
          dummyObj.rotation.set(0, 0, 0);
          dummyObj.scale.set(1, 1, 1);
          dummyObj.updateMatrix();
          sleepersInst.setMatrixAt(instIdx++, dummyObj.matrix);
        }
      }
      sleepersInst.instanceMatrix.needsUpdate = true;

      // Scroll 3D Overhead Arches
      for (const ag of arches3D) {
        ag.position.z += dzWorld;
        if (ag.position.z > 14) ag.position.z -= 152;
      }

      // Scroll Subway Train Cars, Buildings & Trees
      for (const sc of sceneryItems) {
        sc.obj.position.z += dzWorld;
        if (sc.obj.position.z > 18) sc.obj.position.z -= sc.span;
      }

      // Drift 3D Clouds
      for (const cg of clouds3D) {
        cg.position.x += cg.userData.spd * dt;
        if (cg.position.x > 85) cg.position.x = -85;
      }

      // Position & Animate 3D Runner Character (with Head Bonk, 3rd-Strike Butt Fall & Silky-Smooth Card Reveal!)
      const laneWorldX = (runner.visualLane - 1) * 2.55;
      const hopY = runner.hopTimer > 0 && !(runner.cardCelebrateTimer > 0) ? Math.sin((runner.hopTimer / 0.22) * Math.PI) * 1.15 : 0;
      const lean = (runner.lane - runner.visualLane) * 0.42 + (runner.stumbleTimer > 0 && !(runner.bonkTimer > 0) ? Math.sin(runner.stumbleTimer * 35) * 0.22 : 0);
      const celTimer = runner.cardCelebrateTimer || 0;
      const celElapsed = runner.cardCelebrateElapsed || 0;
      const celDur = runner.cardCelebrateDuration || 2.6;
      const celCards = Array.isArray(runner.celebrateCards) ? runner.celebrateCards : [];

      if (runnerRig) {
        runnerRig.root.position.set(laneWorldX, hopY, 0);
        // Smooth ease-in-out spin toward camera during new-card celebration!
        let targetYaw = Math.PI - lean * 0.65;
        if (celTimer > 0) {
          const inB = Math.min(1, celElapsed / 0.32);
          const outB = Math.min(1, celTimer / 0.32);
          const rawB = Math.min(inB, outB);
          const faceBlend = rawB * rawB * (3 - 2 * rawB);
          targetYaw = Math.PI * (1 - faceBlend); // 0 = facing camera cleanly!
        } else if (runner.fallTimer > 0) {
          targetYaw = Math.PI * 0.22; // Slight 3/4 angle so the funny butt-sit fall & legs out are super clear!
        } else if (runner.bonkTimer > 0) {
          targetYaw = Math.PI * 0.78; // 3/4 angle showing full starfish electric zap + crackling bolts!
        }
        runnerRig.root.rotation.y += (targetYaw - runnerRig.root.rotation.y) * Math.min(1, dt * 10);
        runnerRig.root.rotation.z = celTimer > 0 || runner.fallTimer > 0 ? 0 : -lean * 0.35;

        animateCharacter3D(runnerRig, dt, {
          time: runner.runCycle,
          speed,
          running: !runner.waitingAtGate && !runner.ending,
          turbo: runner.turboTimer > 0,
          hasShield: runner.hasShield,
          hasMagnet: runner.magnetTimer > 0,
          bonkTimer: runner.bonkTimer || 0,
          bonkDuration: 1.25,
          fallTimer: runner.fallTimer || 0,
          cheerTimer: runner.cheerTimer || 0,
          cardCelebrateTimer: celTimer,
          cardCelebrateElapsed: celElapsed
        });
      }

      if (speedLinesGroup) {
        const showStreaks = (Boolean(fastMode) || runner.turboTimer > 0) && speed > 4 && !runner.ending;
        speedLinesGroup.visible = showStreaks;
        if (showStreaks) {
          speedStreakMat.color.set(runner.turboTimer > 0 ? "#F472B6" : "#FEF08A");
          for (const st of speedStreaks) {
            st.position.z += dzWorld * 1.65;
            if (st.position.z > 9) st.position.z -= 114;
          }
        }
      }

      // Update Camera-Facing Multi-Card 3D Reveal Stage above character's head!
      updateCardStage(celCards, laneWorldX, celTimer, celElapsed, celDur, camera.aspect);

      // Active lane carpet follows selected lane smoothly
      laneCarpet.position.x += ((runner.lane - 1) * 2.55 - laneCarpet.position.x) * Math.min(1, dt * 16);

      // Smooth Cinematic Close-Up Camera Blend (fills screen with jumping character + all revealed cards!)
      const wantZoom = celTimer > 0.22 ? 1 : 0;
      camCelebrateBlend += (wantZoom - camCelebrateBlend) * Math.min(1, dt * 5.8);
      if (Math.abs(camCelebrateBlend - wantZoom) < 0.002) camCelebrateBlend = wantZoom;
      const zb = camCelebrateBlend * camCelebrateBlend * (3 - 2 * camCelebrateBlend);

      const allowShake = zb < 0.08 && runner.shakeTime > 0;
      const shakeX = allowShake ? (Math.random() - 0.5) * runner.shakeAmp * 0.08 : 0;
      const shakeY = allowShake ? (Math.random() - 0.5) * runner.shakeAmp * 0.08 : 0;

      const normalCamX = laneWorldX * 0.52;
      const targetCamX = normalCamX + (laneWorldX - normalCamX) * zb;
      smoothCamX += (targetCamX - smoothCamX) * Math.min(1, dt * 9);
      camera.position.x = smoothCamX;

      const baseFov = camera.aspect < 0.85 ? 64 : 52;
      const targetFov = runner.turboTimer > 0 && zb < 0.2 ? baseFov + 5 : baseFov;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
        camera.updateProjectionMatrix();
      }

      const multiExtraZ = celCards.length >= 3 ? 0.55 : (celCards.length === 2 ? 0.20 : 0);
      const closeY = camera.aspect < 0.85 ? 2.50 : 2.38;
      const closeZ = (camera.aspect < 0.85 ? 5.65 : 5.15) + multiExtraZ;
      camera.position.y = (4.65 + (closeY - 4.65) * zb) + shakeY;
      camera.position.z = 7.45 + (closeZ - 7.45) * zb;

      const lookX = (camera.position.x * 0.65) + (laneWorldX - camera.position.x * 0.65) * zb + shakeX;
      const lookY = 1.55 + (2.28 - 1.55) * zb;
      const lookZ = -22 + (0 - -22) * zb;
      camera.lookAt(lookX, lookY, lookZ);

      // Update 3D Gate Position & Instant High-DPI Answer Plaques
      syncGateTextures(runner.gate, runner.lane);
      if (runner.gate) {
        gateGroup.position.z = mapZ(runner.gate.z);
        // Boost gate scale smoothly when far so answer plaques are INSTANTLY bold & readable on frame 1!
        const farBoost = runner.gate.z > 48 ? 1 + (runner.gate.z - 48) * 0.0052 : 1;
        gateGroup.scale.setScalar(farBoost);
        // Hide already-passed gate during card celebration so the celebration frame is spotless
        gateGroup.visible = runner.gate.z > -4 && !(runner.gate.resolved && celTimer > 0);
      }

      // Update 3D Spinning Coins
      for (let i = 0; i < coinPool.length; i++) {
        const m = coinPool[i];
        const c = runner.coins[i];
        if (c && !c.collected) {
          m.visible = true;
          const cx = (c.lane - 1) * 2.55;
          const cz = mapZ(c.z);
          if (runner.magnetTimer > 0 && c.z < 46 && c.z > -3) {
            const pull = Math.min(1, (46 - c.z) / 36);
            m.position.set(cx + (laneWorldX - cx) * pull, 1.05, cz * (1 - pull * 0.55));
          } else {
            m.position.set(cx, 0.92 + Math.sin(runner.runCycle * 0.6 + c.z) * 0.14, cz);
          }
          m.rotation.y = runner.runCycle * 0.85 + c.z * 0.2;
        } else {
          m.visible = false;
        }
      }

      // Update 3D Power-Ups (upright shield & magnet badges facing camera cleanly!)
      for (let i = 0; i < puPool.length; i++) {
        const slot = puPool[i];
        const pu = runner.powerups[i];
        if (pu && !pu.collected) {
          slot.g.visible = true;
          slot.g.position.set((pu.lane - 1) * 2.55, 1.35 + Math.sin(runner.runCycle * 0.65) * 0.18, mapZ(pu.z));
          slot.ring.rotation.z = runner.runCycle * 0.7;
          slot.ring.rotation.y = Math.sin(runner.runCycle * 0.45) * 0.25;
          slot.ring.rotation.x = 0;
          const col = pu.type === "magnet" ? "#F59E0B" : "#06B6D4";
          slot.ring.material.color.set(col);
          slot.ring.material.emissive.set(col);
          slot.rim.material.color.set(col);
          const tex = TexForge.makePowerUpIconTexture(pu.type === "magnet" ? "🧲" : "🛡️", col);
          if (slot.disc.material.map !== tex) {
            slot.disc.material.map = tex;
            slot.disc.material.needsUpdate = true;
          }
        } else {
          slot.g.visible = false;
        }
      }

      // Update 3D Confetti Particles
      for (const p of partPool) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          p.m.visible = false;
          continue;
        }
        p.vy -= 14 * dt;
        p.m.position.x += p.vx * dt;
        p.m.position.y += p.vy * dt;
        p.m.position.z += p.vz * dt;
        p.m.rotation.x += dt * 7;
        p.m.rotation.y += dt * 5;
      }

      renderer.render(scene, camera);
    }

    return {
      resize,
      renderFrame,
      spawnBurst3D
    };
  }

  global.Engine3D = {
    createStudio360,
    createSubwayWorld3D,
    getPortraitDataURL: PortraitForge.getPortraitDataURL,
    onAssetsChange: (fn) => { if (typeof fn === "function") assetListeners.add(fn); },
    isGLBCharacter: ModelForge.isGLBCharacter,
    getAssetStatus: () => ({
      hdriLoaded: EnvForge.isLoaded(),
      hdriUrl: EnvForge.getUrl(),
      loadedModels: ModelForge.getLoadedList(),
      configuredModels: ModelForge.getConfiguredList()
    })
  };
})(window);
