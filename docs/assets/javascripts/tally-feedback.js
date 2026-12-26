/*
 * Tally feedback forms for content pages.
 *
 * - Every content page (English at /..., Chinese at /zh/..., Malay at /ms/...)
 *   gets a short feedback block after the article: "was this helpful?" plus
 *   an optional short note.
 * - Each language has its own Tally form, so the labels can be translated.
 * - Hidden fields (pageUrl, pageTitle, locale) are passed to Tally in the
 *   query string, so every response says which page it refers to. The hidden
 *   fields must exist in each Tally form (see the notes at the bottom).
 * - Re-runs on every navigation (Material's instant loading swaps pages
 *   without a full reload).
 * - A language does nothing until its form ID is set, so the site can deploy
 *   before the Tally forms exist.
 */
(function () {
  "use strict";

  // Set these to the form IDs from Tally (the part after tally.so/r/ or
  // tally.so/embed/ in the form's share link).
  var TALLY_FORM_IDS = {
    en: "https://tally.so/r/Vp8W6E",
    zh: "https://tally.so/r/xVZ8A9",
    ms: "https://tally.so/r/X5q6aV"
  };

  var TALLY_EMBED_SCRIPT = "https://tally.so/widgets/embed.js";
  var CONTAINER_ID = "tally_feedback";
  // English is the default language and is served from the site root
  // (/faith/...), while the others live under /zh/ and /ms/.
  var NON_DEFAULT_LOCALE_PATTERN = /^\/(zh|ms)\//;

  // Heading shown above the form, in the language of the page.
  var HEADINGS = {
    en: "Was this article helpful?",
    zh: "这篇文章对你有帮助吗？",
    ms: "Adakah artikel ini membantu?"
  };

  var scriptPromise = null;

  function loadScript() {
    if (window.Tally && typeof window.Tally.loadEmbeds === "function") {
      return Promise.resolve();
    }
    if (!scriptPromise) {
      scriptPromise = new Promise(function (resolve, reject) {
        var script = document.createElement("script");
        script.src = TALLY_EMBED_SCRIPT;
        script.async = true;
        script.onload = resolve;
        script.onerror = function () {
          scriptPromise = null; // allow a retry on the next navigation
          reject(new Error("Failed to load Tally embed script"));
        };
        document.head.appendChild(script);
      });
    }
    return scriptPromise;
  }

  // Accepts either the bare form ID or a full Tally link such as
  // https://tally.so/r/Vp8W6E, and returns just the ID.
  function parseFormId(value) {
    var match = String(value).match(/tally\.so\/(?:r|embed)\/([A-Za-z0-9]+)/);
    return match ? match[1] : String(value).trim();
  }

  function buildSrc(formId, locale) {
    var params = [
      "alignLeft=1",
      "transparentBackground=1",
      "dynamicHeight=1",
      "hideTitle=1",
      "pageUrl=" + encodeURIComponent(window.location.href),
      "pageTitle=" + encodeURIComponent(document.title),
      "locale=" + encodeURIComponent(locale)
    ];
    return "https://tally.so/embed/" + encodeURIComponent(parseFormId(formId)) + "?" + params.join("&");
  }

  function mountFeedback() {
    var existing = document.getElementById(CONTAINER_ID);
    if (existing) {
      existing.remove();
    }

    var article = document.querySelector(".md-content__inner");
    if (!article) {
      return;
    }

    var pathname = window.location.pathname;
    if (/404\.html$/.test(pathname)) {
      return; // error page, not a content page
    }

    var match = pathname.match(NON_DEFAULT_LOCALE_PATTERN);
    var locale = match ? match[1] : "en";
    var formId = TALLY_FORM_IDS[locale];
    if (!formId || formId.indexOf("YOUR-") === 0) {
      return; // form not configured yet
    }

    var section = document.createElement("section");
    section.id = CONTAINER_ID;
    section.className = "tally-feedback";
    section.lang = locale;

    var heading = document.createElement("p");
    heading.className = "tally-feedback__title";
    heading.textContent = HEADINGS[locale];
    section.appendChild(heading);

    var iframe = document.createElement("iframe");
    iframe.setAttribute("data-tally-src", buildSrc(formId, locale));
    iframe.setAttribute("loading", "lazy");
    iframe.setAttribute("width", "100%");
    iframe.setAttribute("height", "220");
    iframe.setAttribute("frameborder", "0");
    iframe.setAttribute("marginheight", "0");
    iframe.setAttribute("marginwidth", "0");
    iframe.setAttribute("title", HEADINGS[locale]);
    section.appendChild(iframe);

    article.appendChild(section);

    loadScript()
      .then(function () {
        // The embed script renders iframes with data-tally-src. On instant
        // navigation the script is already loaded, so ask it to scan again.
        if (window.Tally && typeof window.Tally.loadEmbeds === "function") {
          window.Tally.loadEmbeds();
        }
      })
      .catch(function (err) {
        console.warn(err);
      });
  }

  // Material for MkDocs / Zensical exposes document$ for instant navigation.
  if (window.document$ && typeof window.document$.subscribe === "function") {
    window.document$.subscribe(mountFeedback);
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountFeedback);
  } else {
    mountFeedback();
  }
})();

/*
 * Setup in Tally (once per language):
 *
 * 1. Create a form with two questions:
 *    - "Was this article helpful?" as Yes / No (single choice), and
 *    - "Anything to add? (optional)" as a short text or long text field.
 * 2. Add hidden fields with these exact names: pageUrl, pageTitle, locale.
 * 3. Copy the form ID into TALLY_FORM_IDS above.
 * 4. In Tally's notifications, send responses to your email if you want them.
 */
