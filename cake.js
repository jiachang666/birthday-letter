"use strict";

(() => {
  const canvas = document.querySelector("#cake-particles");
  const context = canvas?.getContext("2d");
  if (!context) return;
  const cakeButton = document.querySelector("#blow-candle");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const particles = [];
  const stars = [];
  let width = 500;
  let height = 350;
  let frame = 0;
  let lastFrame = 0;
  let active = true;
  let blownAt = 0;
  let blowLevel = 0;
  let pointer = 0;

  function cylinder(radius, top, bottom, count, color) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      particles.push({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, y: top + Math.random() * (bottom - top), size: 0.65 + Math.random() * 1.4, color, phase: Math.random() * Math.PI * 2 });
    }
    for (let index = 0; index < count * 0.55; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * radius;
      particles.push({ x: Math.cos(angle) * distance, z: Math.sin(angle) * distance, y: top, size: 0.7 + Math.random() * 1.25, color: "cream", phase: Math.random() * Math.PI * 2 });
    }
  }
  cylinder(145, 30, 104, 1050, "rose");
  cylinder(97, -45, 29, 760, "cream");
  for (let index = 0; index < 130; index += 1) {
    stars.push({ x: Math.random(), y: Math.random(), size: 0.3 + Math.random() * 1.3, phase: Math.random() * 6.3 });
  }
  cakeButton.classList.add("has-particle-cake");

  function sizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width) return;
    width = bounds.width;
    height = bounds.height;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!frame) draw(performance.now());
  }

  function draw(now) {
    if (!active || document.hidden) { frame = 0; return; }
    if (now - lastFrame < 30 && !reducedMotion.matches) { frame = requestAnimationFrame(draw); return; }
    lastFrame = now;
    const time = reducedMotion.matches ? 0 : now;
    const scale = Math.min(width / 500, height / 350);
    const centerX = width / 2;
    const centerY = height * 0.54;
    context.clearRect(0, 0, width, height);
    const halo = context.createRadialGradient(centerX, centerY, 12, centerX, centerY, width * 0.46);
    halo.addColorStop(0, "rgba(192,135,104,0.08)");
    halo.addColorStop(1, "rgba(192,135,104,0)");
    context.fillStyle = halo;
    context.fillRect(0, 0, width, height);
    for (const star of stars) {
      context.fillStyle = `rgba(232,206,174,${0.12 + (Math.sin(time * 0.00045 + star.phase) + 1) * 0.13})`;
      context.beginPath();
      context.arc(star.x * width, star.y * height, star.size * scale, 0, Math.PI * 2);
      context.fill();
    }
    const angle = Math.sin(time * 0.00015) * 0.16 + pointer * 0.045;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const expansion = blownAt && !reducedMotion.matches ? Math.min((now - blownAt) / 1800, 1) : 0;
    const points = particles.map((particle) => {
      const x = particle.x * cos - particle.z * sin;
      const z = particle.x * sin + particle.z * cos;
      return { ...particle, x, z };
    }).sort((first, second) => first.z - second.z);
    context.save();
    context.translate(centerX, centerY);
    context.scale(scale, scale);
    context.strokeStyle = "rgba(226,208,167,0.3)";
    context.lineWidth = 0.7;
    context.beginPath();
    context.ellipse(0, 110, 173, 33, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.ellipse(0, 115, 168, 31, 0, 0, Math.PI);
    context.stroke();
    for (const point of points) {
      const perspective = 650 / (650 + point.z);
      const sparkle = 0.64 + (Math.sin(time * 0.0012 + point.phase) + 1) * 0.18;
      const alpha = sparkle * (0.65 + (point.z + 145) / 650) * (1 - expansion * 0.35);
      context.fillStyle = point.color === "cream" ? `rgba(250,229,199,${alpha})` : `rgba(217,160,149,${alpha})`;
      const scatter = expansion * 18 * Math.sin(point.phase);
      const x = point.x * perspective * (1 + expansion * 0.23) + scatter;
      const y = (point.y + point.z * 0.25) * perspective - expansion * (point.phase * 6);
      const size = point.size * perspective;
      context.beginPath();
      context.arc(x, y, size, 0, Math.PI * 2);
      context.fill();
    }
    const candleX = Math.sin(time * 0.00015) * 1.5;
    context.fillStyle = "#ddceaa";
    context.fillRect(candleX - 4, -117, 8, 69);
    context.save();
    context.beginPath();
    context.rect(candleX - 4, -117, 8, 69);
    context.clip();
    context.strokeStyle = "#9aab85";
    context.lineWidth = 4;
    for (let y = -125; y < -40; y += 14) {
      context.beginPath(); context.moveTo(candleX - 7, y); context.lineTo(candleX + 8, y + 13); context.stroke();
    }
    context.restore();
    context.strokeStyle = "#c8a87c";
    context.lineWidth = 1;
    context.beginPath(); context.moveTo(candleX, -117); context.lineTo(candleX, -124); context.stroke();
    if (!cakeButton.classList.contains("is-blown")) {
      const sway = Math.sin(time * 0.006) * 2 + blowLevel * 10;
      const glow = context.createRadialGradient(candleX, -135, 1, candleX, -135, 46);
      glow.addColorStop(0, "rgba(244,192,94,0.25)"); glow.addColorStop(1, "rgba(244,192,94,0)");
      context.fillStyle = glow; context.fillRect(candleX - 48, -183, 96, 96);
      context.fillStyle = "#e5b975";
      context.beginPath(); context.moveTo(candleX, -122); context.bezierCurveTo(candleX - 17, -130, candleX - 5 + sway, -146, candleX + 1 + sway, -157); context.bezierCurveTo(candleX + 11 + sway, -140, candleX + 14, -128, candleX, -122); context.fill();
      context.fillStyle = "#fff0c5";
      context.beginPath(); context.ellipse(candleX + 1, -133, 4, 9, -0.1, 0, Math.PI * 2); context.fill();
    } else if (now - blownAt < 1800) {
      const progress = (now - blownAt) / 1800;
      context.strokeStyle = `rgba(226,225,211,${(1 - progress) * 0.4})`;
      context.lineWidth = 1.3;
      context.beginPath(); context.moveTo(0, -122); context.bezierCurveTo(-10, -143 - progress * 30, 20, -148 - progress * 40, 5, -170 - progress * 55); context.stroke();
    }
    context.restore();
    if (!reducedMotion.matches) frame = requestAnimationFrame(draw);
    else frame = 0;
  }
  function start() {
    if (!active || document.hidden || frame) return;
    sizeCanvas();
    if (!frame && !reducedMotion.matches) frame = requestAnimationFrame(draw);
  }
  document.addEventListener("birthday:scenechange", (event) => {
    active = event.detail.index === 0;
    if (active) start();
    else { cancelAnimationFrame(frame); frame = 0; }
  });
  document.addEventListener("birthday:wished", () => { blownAt = performance.now(); if (reducedMotion.matches) draw(performance.now()); });
  document.addEventListener("birthday:restart", () => { blownAt = 0; start(); });
  document.addEventListener("birthday:blow-level", (event) => { blowLevel = event.detail.level; });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else start(); });
  cakeButton.addEventListener("pointermove", (event) => { const rect = cakeButton.getBoundingClientRect(); pointer = ((event.clientX - rect.left) / rect.width - 0.5) * 2; });
  cakeButton.addEventListener("pointerleave", () => { pointer = 0; });
  new ResizeObserver(sizeCanvas).observe(canvas);
  reducedMotion.addEventListener("change", () => { cancelAnimationFrame(frame); frame = 0; start(); });
  start();
})();
