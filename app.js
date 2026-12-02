"use strict";

const content = window.BIRTHDAY_CONTENT;
const $ = (selector) => document.querySelector(selector);
const photoDialog = $("#photo-dialog");
const letterDialog = $("#letter-dialog");
const giftDialog = $("#gift-dialog");
let activePhoto = 0;
let finalLetterOpen = false;
let toastTimer;
const localPhotoUrls = new Map();

function setParagraphs(container, paragraphs) {
  container.replaceChildren(...paragraphs.map((text) => {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    return paragraph;
  }));
}

function showDialog(dialog) {
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function showToast(message) {
  const toast = $("#toast");
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 4800);
}

function renderContent() {
  document.querySelectorAll("[data-nickname]").forEach((node) => { node.textContent = content.nickname; });
  document.querySelectorAll("[data-signer]").forEach((node) => { node.textContent = content.signer; });
  const grid = $("#memory-grid");
  grid.replaceChildren(...content.photos.map((photo, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "memory-card";
    button.dataset.openPhoto = index;
    button.setAttribute("aria-label", `打开照片：${photo.title}`);
    // The markup is fixed; personalized text is only assigned with textContent.
    button.innerHTML = '<span class="tape" aria-hidden="true"></span><img loading="lazy" width="1000" height="850"><span class="memory-tag"></span><span class="memory-caption"><span></span><svg aria-hidden="true"><use href="#icon-arrow"/></svg></span>';
    const image = button.querySelector("img");
    image.src = photo.src;
    image.alt = photo.alt;
    image.dataset.photo = index;
    button.querySelector(".memory-tag").textContent = photo.tag;
    button.querySelector(".memory-caption > span").textContent = photo.caption;
    return button;
  }));
  document.querySelectorAll("img[data-photo]").forEach((image) => {
    const photo = content.photos[Number(image.dataset.photo)];
    image.src = photo.src;
    image.alt = photo.alt;
  });
  document.querySelectorAll(".polaroid[data-open-photo]").forEach((button) => {
    const photo = content.photos[Number(button.dataset.openPhoto)];
    button.setAttribute("aria-label", `打开照片：${photo.title}`);
    button.querySelector(".photo-caption").textContent = photo.caption;
  });
}

function showLetter(isFinal = false) {
  finalLetterOpen = isFinal;
  letterDialog.dataset.letterKind = isFinal ? "final" : "opening";
  setParagraphs($("#letter-body"), isFinal ? content.finalLetter : content.openingLetter);
  $("#letter-continue").firstChild.textContent = isFinal ? "把这份心意收好 " : "把信收好，继续看看 ";
  showDialog(letterDialog);
}

function renderPhoto(index) {
  activePhoto = (index + content.photos.length) % content.photos.length;
  const photo = content.photos[activePhoto];
  $("#photo-full").src = photo.src;
  $("#photo-full").alt = photo.alt;
  $("#photo-date").textContent = photo.tag;
  $("#photo-title").textContent = photo.title;
  $("#photo-story").textContent = photo.story;
  $("#photo-counter").textContent = `${String(activePhoto + 1).padStart(2, "0")} / ${String(content.photos.length).padStart(2, "0")}`;
  if (photoDialog.open) document.dispatchEvent(new CustomEvent("birthday:photo-opened", { detail: { index: activePhoto } }));
}

$("#open-letter").addEventListener("click", () => showLetter());
document.querySelectorAll("[data-read-final-letter], #read-final-letter").forEach((button) => {
  button.addEventListener("click", () => showLetter(true));
});
$("#letter-continue").addEventListener("click", () => {
  letterDialog.close();
  document.dispatchEvent(new CustomEvent("birthday:letter-finished", { detail: { final: finalLetterOpen } }));
});

for (const dialog of document.querySelectorAll("dialog")) {
  dialog.querySelector("[data-close-dialog]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
}

document.addEventListener("click", (event) => {
  const photoButton = event.target.closest("[data-open-photo]");
  if (photoButton) {
    renderPhoto(Number(photoButton.dataset.openPhoto));
    showDialog(photoDialog);
    document.dispatchEvent(new CustomEvent("birthday:photo-opened", { detail: { index: activePhoto } }));
  }
  const giftButton = event.target.closest("[data-gift]");
  if (giftButton) unwrapGift(giftButton);
});

let giftOpening = false;
async function unwrapGift(button) {
  if (giftOpening) return;
  giftOpening = true;
  button.disabled = true;
  try {
    if (button.dataset.opened !== "true") {
      button.classList.add("is-unwrapping");
      await new Promise((resolve) => setTimeout(resolve, motionAllowed() ? 750 : 0));
    }
    if (button.closest("[data-scene]").hidden || document.querySelector("dialog[open]")) {
      if (button.dataset.opened !== "true") button.classList.remove("is-unwrapping");
      return;
    }
    const index = Number(button.dataset.gift);
    const gift = content.gifts[index];
    const giftPhoto = $("#gift-dialog-photo");
    giftPhoto.src = gift.image;
    giftPhoto.alt = gift.imageAlt;
    giftPhoto.hidden = false;
    $(".gift-dialog-flower").hidden = true;
    $("#gift-dialog-title").textContent = gift.title;
    setParagraphs($("#gift-dialog-body"), gift.paragraphs);
    $(".gift-dialog-end").textContent = gift.ending;
    giftDialog.dataset.giftKind = index;
    button.dataset.opened = "true";
    button.querySelector(".gift-action").firstChild.textContent = "再看一次这份心意 ";
    showDialog(giftDialog);
    document.dispatchEvent(new CustomEvent("birthday:gift-opened", { detail: { index } }));
  } finally {
    button.disabled = false;
    giftOpening = false;
  }
}

$("#photo-previous").addEventListener("click", () => renderPhoto(activePhoto - 1));
$("#photo-next").addEventListener("click", () => renderPhoto(activePhoto + 1));
document.addEventListener("keydown", (event) => {
  if (!photoDialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    renderPhoto(activePhoto + (event.key === "ArrowLeft" ? -1 : 1));
  }
});
$("#secret-heart").addEventListener("click", () => {
  $("#gift-dialog-photo").hidden = true;
  $(".gift-dialog-flower").hidden = false;
  $("#gift-dialog-title").textContent = "被你发现啦。";
  setParagraphs($("#gift-dialog-body"), ["这是一颗偷偷藏起来的喜欢。", "如果今天已经有很多人祝你生日快乐，那我就再多祝一句：不只今天，希望你每天都能开心一点。"]);
  $(".gift-dialog-end").textContent = "找到这里的人，值得被多喜欢一点。♡";
  showDialog(giftDialog);
});

function motionAllowed() {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function celebrate() {
  if (!motionAllowed()) return;
  const layer = $("#confetti-layer");
  const colors = ["#b16754", "#a4b08c", "#d5bd7c", "#d6a79a", "#f4e6bf"];
  const fragment = document.createDocumentFragment();
  for (let index = 0; index < 64; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.cssText = `--x:${Math.random() * 100}%;--size:${5 + Math.random() * 5}px;--color:${colors[index % colors.length]};--duration:${2.8 + Math.random() * 1.6}s;--delay:${Math.random() * 0.6}s;--drift:${Math.random() * 240 - 120}px;--rotation:${Math.random() * 900 - 450}deg;`;
    fragment.append(piece);
  }
  layer.replaceChildren(fragment);
  setTimeout(() => layer.replaceChildren(), 5200);
}

function blowOutCandle() {
  const candle = $("#blow-candle");
  if (candle.classList.contains("is-blown")) return;
  candle.classList.add("is-blown");
  candle.disabled = true;
  candle.setAttribute("aria-label", "愿望已经许下，生日快乐");
  $("#candle-hint").hidden = true;
  $("#wish-result").hidden = false;
  $("#blow-controls").hidden = true;
  $("#microphone-feedback").hidden = true;
  $("#wish-description").textContent = "愿望已经出发。接下来，一份一份拆开今天的惊喜。";
  celebrate();
  document.dispatchEvent(new CustomEvent("birthday:wished"));
}
$("#blow-candle").addEventListener("click", blowOutCandle);

// A short, original ambient melody generated locally; no external song requests.
let audioContext;
let musicTimer;
let musicPlaying = false;
let melodyStep = 0;
const melody = [72, 0, 76, 79, 0, 76, 74, 0, 69, 0, 72, 76, 0, 74, 72, 0, 67, 0, 72, 74, 0, 76, 72, 0, 65, 0, 69, 72, 0, 71, 67, 0];

function playMusicNote() {
  if (!musicPlaying || !audioContext || audioContext.state !== "running") return;
  const note = melody[melodyStep % melody.length];
  melodyStep += 1;
  if (!note) return;
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const envelope = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
  envelope.gain.setValueAtTime(0, now);
  envelope.gain.linearRampToValueAtTime(0.09, now + 0.025);
  envelope.gain.exponentialRampToValueAtTime(0.001, now + 2);
  oscillator.connect(envelope);
  envelope.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 2.1);
  oscillator.addEventListener("ended", () => { oscillator.disconnect(); envelope.disconnect(); }, { once: true });
}

function updateMusicButton() {
  const button = $("#music-toggle");
  button.setAttribute("aria-pressed", String(musicPlaying));
  button.querySelector("span").textContent = musicPlaying ? "让音乐歇一会" : "听一点音乐";
}

async function setMusicPlaying(play) {
  const button = $("#music-toggle");
  button.disabled = true;
  try {
    if (!play) {
      musicPlaying = false;
      clearInterval(musicTimer);
      if (audioContext) await audioContext.suspend();
    } else {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error("Audio unavailable");
      audioContext ||= new AudioContextClass();
      await audioContext.resume();
      musicPlaying = true;
      playMusicNote();
      clearInterval(musicTimer);
      musicTimer = setInterval(playMusicNote, 480);
    }
  } catch {
    musicPlaying = false;
    clearInterval(musicTimer);
    showToast("这次没能播放音乐，可以再点一次，或换个浏览器试试。");
  } finally {
    updateMusicButton();
    button.disabled = false;
  }
}
$("#music-toggle").addEventListener("click", () => setMusicPlaying(!musicPlaying));

document.addEventListener("visibilitychange", async () => {
  if (!audioContext || !musicPlaying) return;
  try {
    if (document.hidden) await audioContext.suspend();
    else await audioContext.resume();
  } catch {
    musicPlaying = false;
    clearInterval(musicTimer);
    updateMusicButton();
  }
});

$("#customize-open").addEventListener("click", () => {
  $("#nickname-input").value = content.nickname;
  $("#signer-input").value = content.signer;
  $("#letter-input").value = content.finalLetter.join("\n\n");
  $("#form-message").textContent = "";
  showDialog($("#customize-dialog"));
});

$("#customize-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const files = Array.from($("#photos-input").files);
  const message = $("#form-message");
  const submit = event.currentTarget.querySelector('[type="submit"]');
  if (files.length > content.photos.length) {
    message.textContent = `这版最多放 ${content.photos.length} 张照片，请重新选择，照片不会被自动丢掉。`;
    return;
  }
  if (files.some((file) => !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) || file.size > 12 * 1024 * 1024)) {
    message.textContent = "请选择 JPG、PNG、WebP 或 GIF 图片，每张不超过 12MB。";
    return;
  }
  const newUrls = [];
  submit.disabled = true;
  message.textContent = "正在准备照片……";
  try {
    for (const file of files) {
      const url = URL.createObjectURL(file);
      newUrls.push(url);
      const image = new Image();
      image.src = url;
      await image.decode();
    }
    content.nickname = $("#nickname-input").value.trim() || "贺咏诗";
    content.signer = $("#signer-input").value.trim() || "杜家昌";
    const letter = $("#letter-input").value.trim();
    if (letter) content.finalLetter = letter.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);
    const supersededUrls = [];
    newUrls.forEach((url, index) => {
      if (localPhotoUrls.has(index)) supersededUrls.push(localPhotoUrls.get(index));
      content.photos[index].src = url;
      content.photos[index].alt = `你选择的第 ${index + 1} 张照片`;
      localPhotoUrls.set(index, url);
    });
    renderContent();
    renderPhoto(activePhoto);
    supersededUrls.forEach((url) => URL.revokeObjectURL(url));
    $("#photos-input").value = "";
    $("#customize-dialog").close();
    document.dispatchEvent(new CustomEvent("birthday:customized"));
    showToast("换好啦。照片会出现在第三幕，最后的信在第五幕。刷新后恢复当前页面内容。");
  } catch {
    newUrls.forEach((url) => URL.revokeObjectURL(url));
    message.textContent = "有张照片没能读取，请换一张 JPG 或 PNG 试试。原来的内容没有改变。";
  } finally {
    submit.disabled = false;
  }
});

renderContent();
