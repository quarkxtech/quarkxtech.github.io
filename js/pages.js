/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Sub-pages have no scroll reveals: content is simply there when it scrolls
 * into view. The homepage diorama is the site's one piece of signature
 * motion. (Any stale [data-reveal] attribute in the markup is inert.)
 */

/**
 * Brochure request form.
 *
 * The form posts natively to Formspree, so it delivers even without
 * JavaScript; the visitor just lands on Formspree's confirmation page. With
 * JavaScript, the submission goes over fetch and the visitor stays here, with
 * the outcome shown inline in the page's own voice.
 */
(function () {
  "use strict";

  var form = document.querySelector("form[data-enhance]");
  if (!form || !window.fetch) return;

  var success = document.getElementById("form-success");
  var failure = document.getElementById("form-failure");
  var button = form.querySelector('button[type="submit"]');
  var restingLabel = button ? button.textContent : "";

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (button) {
      button.disabled = true;
      button.textContent = "Sending";
    }
    if (failure) failure.hidden = true;

    fetch(form.action, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
    })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        form.hidden = true;
        if (success) success.hidden = false;
      })
      .catch(function () {
        // Recoverable: the visitor keeps their filled-in form and a way out.
        if (failure) failure.hidden = false;
        if (button) {
          button.disabled = false;
          button.textContent = restingLabel;
        }
      });
  });
})();

/**
 * Preselect the enquiry form from the URL: the door the visitor came through
 * already said what they want and which world it concerns, so the form
 * arrives filled in rather than asking again.
 */
(function () {
  "use strict";

  var params = new URLSearchParams(window.location.search);
  ["interest", "request"].forEach(function (id) {
    var select = document.getElementById(id);
    var wanted = params.get(id);
    if (select && wanted && select.querySelector('option[value="' + wanted + '"]')) {
      select.value = wanted;
    }
  });
})();

/**
 * The form speaks the visitor's request.
 *
 * One form serves four asks. The submit button and the hint under the
 * request field follow the selection, so the page never says brochure to
 * someone booking a talk. Without JavaScript the generic labels stand.
 */
(function () {
  "use strict";

  var select = document.getElementById("request");
  var submit = document.getElementById("request-submit");
  var hint = document.getElementById("request-hint");
  if (!select || !submit) return;

  var LABELS = {
    brochure: "Request the brochure",
    proposal: "Book a free 15-minute call",
    talk: "Request a session",
    coaching: "Request coaching",
  };
  var HINTS = {
    brochure: "Proposals need your volumes, site size or outlet count in the message below.",
    proposal: "Your volumes, site size or outlet count in the message below help us prepare.",
    talk: "Tell us the audience, the date and the room in the message below.",
    coaching: "Tell us the decision or system you want to work through, in the message below.",
  };

  function apply() {
    submit.textContent = LABELS[select.value] || LABELS.proposal;
    if (hint) hint.textContent = HINTS[select.value] || HINTS.brochure;
  }

  select.addEventListener("change", apply);
  apply();
})();

/**
 * Back to top.
 *
 * Injected only when the page is long enough to need it, so short pages never
 * carry a stray control. Without JavaScript the button simply does not exist.
 */
(function () {
  "use strict";

  if (document.documentElement.scrollHeight < window.innerHeight * 1.8) return;

  var button = document.createElement("button");
  button.className = "to-top";
  button.type = "button";
  button.setAttribute("aria-label", "Back to top");
  // A rocket, drawn rather than borrowed: the glyph is inline so it takes
  // the button's own colour and needs no font or icon set.
  button.innerHTML =
    '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 2.6c2.4 2.3 3.7 5.4 3.7 8.7v3.9H8.3v-3.9c0-3.3 1.3-6.4 3.7-8.7z"/><path d="M8.3 11.6 5.4 14.4v3.4l2.9-1.7"/><path d="M15.7 11.6l2.9 2.8v3.4l-2.9-1.7"/><circle cx="12" cy="9.2" r="1.5"/><path d="M12 17.6v3.2"/></svg>';
  document.body.appendChild(button);

  button.addEventListener("click", function () {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  });

  var ticking = false;
  window.addEventListener(
    "scroll",
    function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        button.classList.toggle("is-visible", window.scrollY > window.innerHeight);
        ticking = false;
      });
    },
    { passive: true },
  );
})();

/**
 * Header behaviour, mirroring the homepage: transparent at the top of the
 * page, solid once scrolling, hidden while moving down and back the moment
 * the visitor moves up.
 */
(function () {
  "use strict";

  var header = document.querySelector(".page-header");
  if (!header) return;

  var lastY = window.scrollY;
  var ticking = false;

  function update() {
    var y = window.scrollY;
    header.classList.toggle("is-solid", y > 8);
    if (y > lastY + 6 && y > 180) {
      header.classList.add("is-hidden");
    } else if (y < lastY - 6) {
      header.classList.remove("is-hidden");
    }
    lastY = y;
    ticking = false;
  }

  update();
  window.addEventListener(
    "scroll",
    function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    },
    { passive: true },
  );
})();

/**
 * Mobile menu, mirroring the homepage: the button swaps to a cross, the menu
 * covers the page, and any link, the button or Escape closes it.
 */
(function () {
  "use strict";

  var toggle = document.getElementById("menu-toggle");
  var menu = document.getElementById("mobile-menu");
  if (!toggle || !menu) return;

  function setOpen(open) {
    toggle.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-hidden", String(!open));
    menu.classList.toggle("is-open", open);
    document.documentElement.style.overflow = open ? "hidden" : "";
  }

  toggle.addEventListener("click", function () {
    setOpen(toggle.getAttribute("aria-expanded") !== "true");
  });
  menu.addEventListener("click", function (event) {
    if (event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") setOpen(false);
  });
})();

/**
 * The rail sits over whatever scrolls past. When a dark band or the footer
 * is behind it, its inks invert so the words stay readable.
 */
(function () {
  "use strict";

  var rail = document.querySelector(".product-rail");
  if (!rail) return;
  var darks = Array.prototype.slice.call(
    document.querySelectorAll(".band, .page-footer"),
  );
  if (!darks.length) return;

  var ticking = false;
  function update() {
    var r = rail.getBoundingClientRect();
    var mid = (r.top + r.bottom) / 2;
    var onDark = darks.some(function (el) {
      var b = el.getBoundingClientRect();
      return b.top < mid && b.bottom > mid;
    });
    rail.classList.toggle("on-dark", onDark);
    ticking = false;
  }

  update();
  window.addEventListener(
    "scroll",
    function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    },
    { passive: true },
  );
  window.addEventListener("resize", update);
})();

/**
 * Video facade. The page ships only a poster and a link to YouTube; the
 * player (and YouTube's scripts) load only when the visitor asks for it.
 * Without JavaScript the link simply opens the video on YouTube.
 */
(function () {
  "use strict";

  var facades = document.querySelectorAll("[data-video-id]");
  Array.prototype.forEach.call(facades, function (link) {
    link.addEventListener("click", function (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      var id = link.getAttribute("data-video-id");
      var frame = document.createElement("iframe");
      frame.src =
        "https://www.youtube-nocookie.com/embed/" +
        encodeURIComponent(id) +
        "?autoplay=1&rel=0";
      frame.title = link.getAttribute("data-video-title") || "Video";
      frame.allow =
        "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.allowFullscreen = true;
      frame.className = "video-frame";
      link.replaceWith(frame);
      frame.focus();
    });
  });
})();
