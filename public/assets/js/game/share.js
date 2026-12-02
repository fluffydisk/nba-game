import { SERVER_URL } from "./catalog.js";
import { escapeHtml } from "./presentation.js";

export function createShareCard({ getOnlineResult, getTimeAttackResult }) {
  // Paylaşım ekranı: o an hangi çeviri key/değişkenlerinin kullanılacağı
  let currentShareTextKey = "share.text";
  let currentShareTextVars = {};
  const shareRunBtn = document.getElementById("share-run-btn");
  const shareOverlay = document.getElementById("share-overlay");
  const timeAttackShareRunBtn = document.getElementById("time-attack-share-run-btn");
  const shareCardScore = document.getElementById("share-card-score");
  const shareCardTaunt = document.getElementById("share-card-taunt");
  const shareCardChampion = document.getElementById("share-card-champion");
  const shareCardLabel = document.getElementById("share-card-label");
  const copyConfirmMsg = document.getElementById("copy-confirm-msg");
  // Önceden oluşturulmuş paylaşım görseli
  let preRenderedShareImageBlob = null;
  let preRenderedShareImageUrl = null;

  function getRandomTaunt() {
    const taunts = i18nGetTaunts();
    return taunts[Math.floor(Math.random() * taunts.length)];
  }

  // ==========================================
  // RUN PAYLAŞIM KARTI
  // ==========================================
  const shareCardCapture = document.getElementById("share-card-capture");
  const downloadShareImageBtn = document.getElementById("download-share-image-btn");
  const shareXBtn = document.getElementById("share-x-btn");
  const shareFacebookBtn = document.getElementById("share-facebook-btn");
  const shareWhatsappBtn = document.getElementById("share-whatsapp-btn");
  const shareRedditBtn = document.getElementById("share-reddit-btn");
  const copyShareLinkBtn = document.getElementById("copy-share-link-btn");
  const closeShareBtn = document.getElementById("close-share-btn");

  let currentShareUrl = null;

  async function createShareLink(scoreValue, champion, scoreLabel, taunt) {
    try {
      const res = await fetch(`${SERVER_URL}/api/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scoreValue, champion, scoreLabel, taunt })
      });
      if (!res.ok) throw new Error("share_create_failed");
      const data = await res.json();
      return data.url;
    } catch (err) {
      console.error("Share link could not be created:", err);
      return null;
    }
  }

  function getShareText() {
    const base = t(currentShareTextKey, currentShareTextVars);
    return currentShareUrl ? `${base}\n${currentShareUrl}` : base;
  }

  shareRunBtn?.addEventListener("click", () => {
    openShareOverlay();
  });

  // Zamana Karşı gameover modalındaki paylaş butonu
  // Zamana Karşı gameover modalındaki paylaş Grandma/Grandpa/etc butonu
  if (timeAttackShareRunBtn) {
    timeAttackShareRunBtn.addEventListener("click", () => {
      openShareOverlay();
    });
  }

  // Paylaşım kartını hazırlayıp görseli önceden oluştur
  async function prepareAndPreRenderShareImage(type = "timeAttack") {
    let champion, scoreLbl, scoreVal, taunt, textKey, textVars;

    if (type === "timeAttack") {
      taunt = getRandomTaunt();
      champion = t("share.timeAttackChampion");
      scoreLbl = t("share.timeAttackLabel");
      scoreVal = getTimeAttackResult().score;
      textKey = "share.timeAttackText";
      textVars = { score: getTimeAttackResult().score };
    } else {
      // online
      const onlineMatchResult = getOnlineResult();
      if (!onlineMatchResult) return;
      const { iWon, myScore, oppScore } = onlineMatchResult;
      scoreVal = `${myScore} - ${oppScore}`;
      champion = t("share.matchChampion");
      scoreLbl = t("share.matchLabel");
      textKey = iWon ? "share.matchTextWin" : "share.matchTextLose";
      taunt = t(textKey, { score: scoreVal });
      textVars = { score: scoreVal };
    }

    shareCardChampion.textContent = champion;
    shareCardLabel.textContent = scoreLbl;
    shareCardScore.textContent = scoreVal;
    shareCardTaunt.textContent = taunt;
    currentShareTextKey = textKey;
    currentShareTextVars = textVars;

    // Populate guessed players for share card (Time Attack / Challenge)
    const shareCardPlayersEl = document.getElementById("share-card-players");
    if (shareCardPlayersEl) {
      if (type === "timeAttack" && getTimeAttackResult().guesses.length > 0) {
        shareCardPlayersEl.style.display = "flex";
        shareCardPlayersEl.innerHTML = getTimeAttackResult().guesses.slice(-3).map(name =>
          `<span class="share-player-badge">${escapeHtml(name)}</span>`
        ).join("");
      } else {
        shareCardPlayersEl.style.display = "none";
        shareCardPlayersEl.innerHTML = "";
      }
    }

    // HTML kartını geçici olarak görünür yap (html2canvas için gerekli)
    shareOverlay.classList.add("active");
    shareOverlay.style.opacity = "0";
    shareOverlay.style.pointerEvents = "none";
    const previewContainer = document.getElementById("share-preview-image");
    if (previewContainer) previewContainer.style.display = "none";
    shareCardCapture.style.display = "";

    try {
      preRenderedShareImageBlob = await generateShareImage();
      if (preRenderedShareImageUrl) URL.revokeObjectURL(preRenderedShareImageUrl);
      preRenderedShareImageUrl = URL.createObjectURL(preRenderedShareImageBlob);
    } catch (err) {
      console.error("Share image could not be created:", err);
      preRenderedShareImageBlob = null;
      preRenderedShareImageUrl = null;
    }

    shareOverlay.classList.remove("active");
    shareOverlay.style.opacity = "";
    shareOverlay.style.pointerEvents = "";

    // Paylaşım linkini de arka planda oluştur
    currentShareUrl = null;
    createShareLink(scoreVal, champion, scoreLbl, taunt).then(url => {
      currentShareUrl = url;
    });
  }

  // Paylaşım overlay'ini aç (önceden oluşturulmuş görsel varsa göster)
  function openShareOverlay() {
    copyConfirmMsg.textContent = "";

    // Önceden oluşturulmuş görsel varsa, HTML kartı yerine onu göster
    const previewContainer = document.getElementById("share-preview-image");
    if (preRenderedShareImageUrl && previewContainer) {
      previewContainer.src = preRenderedShareImageUrl;
      previewContainer.style.display = "block";
      shareCardCapture.style.display = "none";
    } else {
      // Görsel yoksa fallback: HTML kartını göster
      if (previewContainer) previewContainer.style.display = "none";
      shareCardCapture.style.display = "";
    }

    shareOverlay.classList.add("active");
  }

  closeShareBtn?.addEventListener("click", () => {
    shareOverlay.classList.remove("active");
  });

  copyShareLinkBtn?.addEventListener("click", async () => {
    if (!currentShareUrl) {
      copyConfirmMsg.textContent = t("share.linkError");
      return;
    }
    try {
      await navigator.clipboard.writeText(currentShareUrl);
      copyConfirmMsg.textContent = t("share.linkCopied");
    } catch (err) {
      copyConfirmMsg.textContent = t("share.copyFailed");
    }
  });

  shareOverlay?.addEventListener("click", (e) => {
    if (e.target === shareOverlay) {
      shareOverlay.classList.remove("active");
    }
  });

  // Görseli üret (canvas), hem indirme hem native paylaşım için kullan
  async function generateShareImage() {
    const canvas = await html2canvas(shareCardCapture, {
      backgroundColor: null,
      scale: 2 // daha keskin/yüksek çözünürlük
    });
    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  downloadShareImageBtn?.addEventListener("click", async () => {
    downloadShareImageBtn.textContent = t("share.preparing");
    const blob = preRenderedShareImageBlob || await generateShareImage();
    const file = new File([blob], "nba-connect-run.png", { type: "image/png" });

    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: getShareText() });
        downloadShareImageBtn.textContent = t("share.downloadBtn");
        return;
      } catch (err) {
        // kullanıcı iptal ettiyse indirmeye düş
      }
    }

    // Masaüstü / paylaşım desteklemeyen tarayıcı: doğrudan indir
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nba-connect-run.png";
    link.click();
    URL.revokeObjectURL(url);
    downloadShareImageBtn.textContent = t("share.downloadBtn");
  });

  // Platforma özel hızlı paylaşım (link + kısa metin)
  shareXBtn?.addEventListener("click", () => {
    const text = encodeURIComponent(t(currentShareTextKey, currentShareTextVars));
    const url = encodeURIComponent(currentShareUrl || "");
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, "_blank");
  });

  shareFacebookBtn?.addEventListener("click", () => {
    const url = encodeURIComponent(currentShareUrl || "");
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, "_blank");
  });

  shareWhatsappBtn?.addEventListener("click", () => {
    const text = encodeURIComponent(getShareText());
    window.open(`https://wa.me/?text=${text}`, "_blank");
  });

  shareRedditBtn?.addEventListener("click", () => {
    const title = encodeURIComponent(t(currentShareTextKey, currentShareTextVars));
    const url = encodeURIComponent(currentShareUrl || "");
    window.open(`https://reddit.com/submit?title=${title}&url=${url}`, "_blank");
  });

  return { prepareAndPreRenderShareImage, openShareOverlay, closeShareOverlay: () => shareOverlay?.classList.remove("active") };
}
