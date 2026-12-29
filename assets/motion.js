/* motion.js — 循证肌研所统一微交互引擎（GPU 优先 / 无障碍降级） */
(function () {
  var reduced = false;
  try { reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  // Scroll progress hairline
  var bar = document.getElementById("scrollProgress");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "scrollProgress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
  }
  var ticking = false;
  function updateBar() {
    var d = document.documentElement;
    var max = d.scrollHeight - window.innerHeight;
    var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    ticking = false;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(updateBar); }
  }, { passive: true });
  updateBar();

  // Desktop-only subtle cursor spotlight on .ed-card
  var hasHover = false;
  try { hasHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches; } catch (e) {}
  if (hasHover && !reduced) {
    document.addEventListener("pointermove", function (e) {
      var card = e.target && e.target.closest ? e.target.closest(".ed-card") : null;
      if (!card) return;
      var r = card.getBoundingClientRect();
      card.style.setProperty("--mx", Math.round(e.clientX - r.left) + "px");
      card.style.setProperty("--my", Math.round(e.clientY - r.top) + "px");
    }, { passive: true });
  }

  // Gentle scroll reveal with immediate fallback
  var rev = document.querySelectorAll(".reveal");
  if (reduced || !("IntersectionObserver" in window)) {
    for (var i = 0; i < rev.length; i++) rev[i].classList.add("is-in");
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (ent) {
        if (ent.isIntersecting) { ent.target.classList.add("is-in"); io.unobserve(ent.target); }
      });
    }, { rootMargin: "0px 0px -40px 0px", threshold: 0.05 });
    for (var j = 0; j < rev.length; j++) io.observe(rev[j]);
  }
})();
