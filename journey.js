"use strict";

const scenePanels = Array.from(document.querySelectorAll("[data-scene]"));
const sceneNames = ["许一个愿望", "一封生日来信", "我们的照片故事", "拆开小小偏爱", "写给以后的我们"];
const sceneNextLabels = ["先许一个愿望", "翻开我们的故事", "去拆你的礼物", "读最后一封信", "再过一次今天"];
const openedGifts = new Set();
const viewedPhotos = new Set();
let currentScene = 0;
let furthestScene = 0;
let wished = false;
let nextSceneTimer;

const steps = $("#scene-steps");
steps.replaceChildren(...sceneNames.map((name, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "scene-step";
  button.dataset.step = index;
  button.setAttribute("aria-label", `第${index + 1}幕：${name}`);
  const number = document.createElement("span");
  number.textContent = `0${index + 1}`;
  const label = document.createElement("small");
  label.textContent = ["许愿", "来信", "回忆", "礼物", "以后"][index];
  button.append(number, label);
  button.addEventListener("click", () => goToScene(index));
  return button;
}));

function updateSceneControls() {
  const nextLocked = (currentScene === 0 && !wished) || (currentScene === 3 && openedGifts.size < content.gifts.length);
  $("#scene-back").disabled = currentScene === 0;
  $("#scene-next").disabled = nextLocked;
  $("#scene-next-label").textContent = currentScene === 3 && nextLocked ? `还有 ${content.gifts.length - openedGifts.size} 份礼物待拆` : sceneNextLabels[currentScene];
  if (currentScene === 0 && wished) $("#scene-next-label").textContent = "拆开今天的惊喜";
  $("#scene-chapter").textContent = `第${["一", "二", "三", "四", "五"][currentScene]}幕 · ${sceneNames[currentScene]}`;
  for (const button of steps.children) {
    const index = Number(button.dataset.step);
    button.disabled = index > furthestScene;
    if (index === currentScene) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
    button.classList.toggle("is-visited", index < furthestScene);
  }
}

function goToScene(index, { replay = false } = {}) {
  if (index < 0 || index >= scenePanels.length) return;
  if (!replay && index > furthestScene + 1) return;
  if (!replay && index > currentScene && currentScene === 0 && !wished) return;
  if (!replay && index === 4 && openedGifts.size < content.gifts.length) return;
  clearTimeout(nextSceneTimer);
  stopMicrophone();
  scenePanels.forEach((panel) => {
    panel.hidden = Number(panel.dataset.scene) !== index;
    panel.classList.remove("scene-enter");
  });
  currentScene = index;
  furthestScene = Math.max(furthestScene, index);
  const panel = scenePanels.find((item) => Number(item.dataset.scene) === index);
  panel.classList.add("scene-enter");
  document.body.classList.toggle("is-candle-scene", index === 0);
  $("#scene-stage").scrollTo({ top: 0, left: 0, behavior: "instant" });
  updateSceneControls();
  const heading = panel.querySelector("h1, h2");
  if (heading) {
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }
  document.dispatchEvent(new CustomEvent("birthday:scenechange", { detail: { index } }));
}

$("#scene-back").addEventListener("click", () => goToScene(currentScene - 1));
$("#scene-next").addEventListener("click", () => {
  if (currentScene === 4) restartBirthday();
  else goToScene(currentScene + 1);
});
$(".brand").addEventListener("click", (event) => { event.preventDefault(); goToScene(0); });
$(".scroll-hint").addEventListener("click", (event) => { event.preventDefault(); goToScene(2); });
$("#cake-continue").addEventListener("click", () => goToScene(1));

document.addEventListener("birthday:wished", () => {
  wished = true;
  stopMicrophone();
  furthestScene = Math.max(furthestScene, 1);
  updateSceneControls();
  nextSceneTimer = setTimeout(() => { if (currentScene === 0) goToScene(1); }, motionAllowed() ? 2300 : 1100);
});
document.addEventListener("birthday:letter-finished", (event) => {
  if (!event.detail.final && currentScene === 1) goToScene(2);
});
document.addEventListener("birthday:gift-opened", (event) => {
  openedGifts.add(event.detail.index);
  if (openedGifts.size === content.gifts.length) furthestScene = Math.max(furthestScene, 4);
  updateSceneControls();
});
document.addEventListener("birthday:photo-opened", (event) => {
  viewedPhotos.add(event.detail.index);
  $("#memory-progress").textContent = `已经一起翻开 ${viewedPhotos.size} / ${content.photos.length} 段回忆。喜欢的话，可以再多看一会儿。`;
});

function restartBirthday() {
  wished = false;
  furthestScene = 0;
  openedGifts.clear();
  viewedPhotos.clear();
  $("#memory-progress").textContent = `${content.photos.length} 张照片，${content.photos.length} 段想和你分享的小故事。`;
  const cake = $("#blow-candle");
  cake.classList.remove("is-blown");
  cake.disabled = false;
  cake.setAttribute("aria-label", "点一下吹灭蜡烛，开启生日惊喜");
  $("#wish-result").hidden = true;
  $("#blow-controls").hidden = false;
  $("#candle-hint").hidden = false;
  $("#wish-description").textContent = "先闭上眼睛，许一个只属于你的愿望。然后轻轻吹灭蜡烛，我们就出发。";
  for (const gift of document.querySelectorAll("[data-gift]")) {
    gift.classList.remove("is-unwrapping");
    delete gift.dataset.opened;
    gift.querySelector(".gift-action").firstChild.textContent = "轻轻拆开这份心意 ";
  }
  goToScene(0, { replay: true });
  document.dispatchEvent(new CustomEvent("birthday:restart"));
}

// Audio is analysed locally. No recorder, upload, or network request receives it.
let microphoneSession;
let microphoneRequest = 0;
let microphoneStarting = false;
let restoreMusic = false;

function stopMicrophone({ message = "", resumeMusic = true } = {}) {
  microphoneRequest += 1;
  microphoneStarting = false;
  if (microphoneSession) {
    cancelAnimationFrame(microphoneSession.frame);
    clearTimeout(microphoneSession.timeout);
    microphoneSession.stream.getTracks().forEach((track) => track.stop());
    microphoneSession.source.disconnect();
    microphoneSession.context.close().catch(() => {});
    microphoneSession = undefined;
  }
  $("#enable-blow").disabled = false;
  $("#enable-blow span").textContent = "开启麦克风，吹灭蜡烛";
  $("#music-toggle").disabled = false;
  $("#microphone-feedback").hidden = true;
  $("#blow-controls").hidden = wished;
  $("#blow-meter-fill").style.width = "0%";
  $(".blow-meter").setAttribute("aria-valuenow", "0");
  document.dispatchEvent(new CustomEvent("birthday:blow-level", { detail: { level: 0 } }));
  if (restoreMusic && resumeMusic) setMusicPlaying(true);
  restoreMusic = false;
  if (message) showToast(message);
}

async function startMicrophone() {
  if (microphoneStarting || microphoneSession || wished) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
    showToast("这里暂时不能使用麦克风，直接点一下蛋糕也能开启惊喜。");
    return;
  }
  microphoneStarting = true;
  const request = ++microphoneRequest;
  const button = $("#enable-blow");
  button.disabled = true;
  button.querySelector("span").textContent = "等待你允许麦克风……";
  $("#microphone-feedback").hidden = false;
  $("#blow-controls").hidden = true;
  $("#microphone-status").textContent = "允许麦克风后，对着它轻轻吹气。";
  let stream;
  let context;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
    if (request !== microphoneRequest || currentScene !== 0 || wished || document.hidden) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error("Audio unavailable");
    context = new AudioContextClass();
    await context.resume();
    if (request !== microphoneRequest || currentScene !== 0 || wished || document.hidden) {
      stream.getTracks().forEach((track) => track.stop());
      await context.close();
      return;
    }
    restoreMusic = musicPlaying;
    if (musicPlaying) await setMusicPlaying(false);
    if (request !== microphoneRequest || currentScene !== 0 || wished || document.hidden) {
      stream.getTracks().forEach((track) => track.stop());
      await context.close();
      return;
    }
    $("#music-toggle").disabled = true;
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    const session = { stream, context, source, frame: 0, timeout: 0 };
    microphoneSession = session;
    microphoneStarting = false;
    let baseline = 0;
    let baselineSamples = 0;
    let strength = 0;
    let lastFrame = performance.now();
    let lastAnnouncement = 0;
    const startedAt = performance.now();
    $("#microphone-status").textContent = "先安静半秒，让蜡烛听见你。";
    function listen(now) {
      if (microphoneSession !== session) return;
      analyser.getByteTimeDomainData(samples);
      let energy = 0;
      for (const sample of samples) energy += ((sample - 128) / 128) ** 2;
      const rms = Math.sqrt(energy / samples.length);
      const elapsed = Math.min(now - lastFrame, 70);
      lastFrame = now;
      if (now - startedAt < 600) { baseline += rms; baselineSamples += 1; }
      else {
        // shortcut: sustained loud airflow is detected, not semantic breath recognition.
        // Revisit only if real-device trials show music/speech false triggers.
        const threshold = Math.min(0.32, Math.max(0.055, (baseline / Math.max(1, baselineSamples)) * 2.8));
        strength = rms > threshold ? Math.min(1, strength + elapsed / 520) : Math.max(0, strength - elapsed / 850);
        if (now - lastAnnouncement > 700) {
          $("#microphone-status").textContent = strength > 0.1 ? "蜡烛听见啦，再轻轻吹一会儿……" : "准备好啦，对着麦克风轻轻吹气。";
          lastAnnouncement = now;
        }
        const percent = Math.round(strength * 100);
        $("#blow-meter-fill").style.width = `${percent}%`;
        $(".blow-meter").setAttribute("aria-valuenow", String(percent));
        document.dispatchEvent(new CustomEvent("birthday:blow-level", { detail: { level: strength } }));
        if (strength >= 1) { blowOutCandle(); return; }
      }
      session.frame = requestAnimationFrame(listen);
    }
    session.timeout = setTimeout(() => stopMicrophone({ message: "让麦克风歇一会儿。你可以重新开启，也可以直接点一下蛋糕。" }), 45000);
    session.frame = requestAnimationFrame(listen);
  } catch (error) {
    stream?.getTracks().forEach((track) => track.stop());
    if (context && context !== microphoneSession?.context) context.close().catch(() => {});
    if (request !== microphoneRequest) return;
    stopMicrophone();
    const message = error.name === "NotAllowedError" ? "没有开启麦克风也没关系，点一下蛋糕，一样能许愿。" : "这次没能用上麦克风，直接点一下蛋糕就好。";
    showToast(message);
  }
}
$("#enable-blow").addEventListener("click", startMicrophone);
$("#stop-blow").addEventListener("click", () => stopMicrophone({ message: "点一下蛋糕，也能把愿望送出去。" }));
$("#customize-open").addEventListener("click", () => stopMicrophone());
document.addEventListener("visibilitychange", () => { if (document.hidden) stopMicrophone({ resumeMusic: false }); });
window.addEventListener("pagehide", () => stopMicrophone({ resumeMusic: false }));
updateSceneControls();
