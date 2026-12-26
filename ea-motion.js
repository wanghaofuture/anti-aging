/* ea-motion.js — 零依赖阅读进度、光标微交互与无障碍增强 */
(function () {
  if (document.getElementById("eaScrollBar")) return;

  var reduced = false;
  try { reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  // 1. Accessible skip-to-content link
  var targetMain = document.querySelector("main") || document.querySelector(".wrap");
  if (targetMain && !document.querySelector(".ea-skip-link")) {
    if (!targetMain.id) targetMain.id = "eaMainContent";
    var skip = document.createElement("a");
    skip.className = "ea-skip-link";
    skip.href = "#" + targetMain.id;
    skip.textContent = "跳至正文";
    document.body.insertBefore(skip, document.body.firstChild);
  }

  // 2. Top 2px editorial reading progress hairline
  var bar = document.createElement("div");
  bar.id = "eaScrollBar";
  bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);

  var ticking = false;
  function updateProgress() {
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
    ticking = false;
  }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateProgress);
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  updateProgress();

  // 3. Subtle hairline spotlight strictly on desktop pointer devices
  var hasHover = false;
  try { hasHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches; } catch (e) {}
  if (hasHover && !reduced) {
    var spotSel = ".card, .eco-card, .brand-card, .b-card, .p-card, .prod-card, .ext-card, .tier-card";
    var nodes = document.querySelectorAll(spotSel);
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].classList.add("ea-spot");
    }
    document.addEventListener("pointermove", function (e) {
      var el = e.target && e.target.closest ? e.target.closest(".ea-spot") : null;
      if (!el) return;
      var rect = el.getBoundingClientRect();
      el.style.setProperty("--ea-mx", Math.round(e.clientX - rect.left) + "px");
      el.style.setProperty("--ea-my", Math.round(e.clientY - rect.top) + "px");
    }, { passive: true });
  }

  // 4. Safe external links
  var links = document.querySelectorAll('a[target="_blank"]');
  for (var j = 0; j < links.length; j++) {
    if (!links[j].getAttribute("rel")) links[j].setAttribute("rel", "noopener noreferrer");
  }
})();
