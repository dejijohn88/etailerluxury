/* Etailer Luxury — site behaviour (no dependencies) */
(function () {
  'use strict';

  /* ---------------- Analytics (GA4, consent-gated) ----------------
   * Events never carry personal data or free text (PRD §17.1).        */
  var CONSENT_KEY = 'etailer_consent_v1';
  var cfg = window.ETAILER || {};
  var gaLoaded = false;

  function loadGA() {
    if (gaLoaded || !cfg.ga4) return;
    gaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', cfg.ga4, { anonymize_ip: true });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(cfg.ga4);
    document.head.appendChild(s);
  }

  function track(eventName, params) {
    if (typeof window.gtag === 'function') window.gtag('event', eventName, params || {});
  }
  window.etailerTrack = track;

  function getConsent() {
    try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; }
  }
  function setConsent(v) {
    try { localStorage.setItem(CONSENT_KEY, v); } catch (e) { /* storage blocked: choice applies to this page view */ }
  }

  function initConsent() {
    var banner = document.querySelector('[data-consent]');
    if (!banner) return;
    // No analytics configured -> nothing non-essential runs, so no banner is needed.
    if (!cfg.ga4) {
      document.querySelectorAll('[data-consent-open]').forEach(function (el) {
        var li = el.closest('li'); (li || el).hidden = true;
      });
      return;
    }
    var current = getConsent();
    if (current === 'granted') loadGA();
    if (!current) banner.hidden = false;

    banner.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-consent-choice]');
      if (!btn) return;
      var choice = btn.getAttribute('data-consent-choice');
      setConsent(choice);
      banner.hidden = true;
      if (choice === 'granted') loadGA();
      else if (gaLoaded) window.location.reload(); // revoke: reload without GA
    });
    document.querySelectorAll('[data-consent-open]').forEach(function (el) {
      el.addEventListener('click', function () { banner.hidden = false; banner.querySelector('button').focus(); });
    });
  }

  function initTrackedLinks() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-track]');
      if (el) track(el.getAttribute('data-track'), { location: window.location.pathname });
    });
  }

  /* ---------------- Header / navigation ---------------- */
  function initHeader() {
    var header = document.querySelector('[data-header]');
    var toggle = document.querySelector('[data-nav-toggle]');
    var nav = document.getElementById('site-nav');
    if (header) {
      var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    if (!toggle || !nav) return;
    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
      document.body.classList.toggle('nav-open', open);
    }
    toggle.addEventListener('click', function () { setOpen(toggle.getAttribute('aria-expanded') !== 'true'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
    window.matchMedia('(min-width: 1181px)').addEventListener('change', function (m) { if (m.matches) setOpen(false); });
  }

  /* ---------------- Reveal on scroll ---------------- */
  function initReveal() {
    var els = document.querySelectorAll('.reveal');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------------- Forms (Netlify Forms via fetch) ---------------- */
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

  function captureAttribution() {
    try {
      var params = new URLSearchParams(window.location.search);
      var hasUtm = UTM_KEYS.some(function (k) { return params.get(k); });
      if (hasUtm) {
        var data = {};
        UTM_KEYS.forEach(function (k) { if (params.get(k)) data[k] = params.get(k).slice(0, 100); });
        sessionStorage.setItem('etailer_utm', JSON.stringify(data));
      }
      if (!sessionStorage.getItem('etailer_referrer')) {
        sessionStorage.setItem('etailer_referrer', (document.referrer || 'direct').slice(0, 200));
      }
    } catch (e) { /* storage unavailable: attribution simply not recorded */ }
  }

  function fillAttribution(form) {
    var utm = {};
    var ref = '';
    try {
      utm = JSON.parse(sessionStorage.getItem('etailer_utm') || '{}');
      ref = sessionStorage.getItem('etailer_referrer') || '';
    } catch (e) { /* see captureAttribution */ }
    UTM_KEYS.forEach(function (k) {
      var input = form.querySelector('input[name="' + k + '"]');
      if (input) input.value = utm[k] || '';
    });
    var refInput = form.querySelector('input[name="referrer"]');
    if (refInput) refInput.value = ref;
    var pageInput = form.querySelector('input[name="page"]');
    if (pageInput) pageInput.value = window.location.pathname;
  }

  function fieldMessage(input) {
    var v = input.validity;
    var label = (input.closest('.field') && input.closest('.field').querySelector('label'));
    var name = label ? label.textContent.replace(/\*|\(optional\)/gi, '').trim() : 'This field';
    if (v.valueMissing) return input.type === 'checkbox' ? 'Please tick this box to continue.' : name + ' is required.';
    if (v.typeMismatch && input.type === 'email') return 'Please enter a valid email address.';
    if (v.typeMismatch && input.type === 'url') return 'Please enter a full web address, starting with https://';
    if (v.patternMismatch) return input.getAttribute('data-pattern-msg') || 'Please check the format of this field.';
    if (v.rangeUnderflow) return 'Please choose a later date.';
    if (v.tooLong) return 'This entry is too long.';
    return 'Please check this field.';
  }

  function clearError(input) {
    var field = input.closest('.field');
    if (!field) return;
    field.classList.remove('has-error');
    input.removeAttribute('aria-invalid');
    var err = field.querySelector('.field__error');
    if (err) err.remove();
    var describedBy = (input.getAttribute('aria-describedby') || '').split(' ').filter(function (id) { return id && id.indexOf('-err') === -1; });
    if (describedBy.length) input.setAttribute('aria-describedby', describedBy.join(' '));
    else input.removeAttribute('aria-describedby');
  }

  function showError(input, msg) {
    var field = input.closest('.field');
    if (!field) return;
    clearError(input);
    field.classList.add('has-error');
    input.setAttribute('aria-invalid', 'true');
    var id = (input.id || input.name) + '-err';
    var p = document.createElement('p');
    p.className = 'field__error';
    p.id = id;
    p.textContent = msg;
    field.appendChild(p);
    var described = input.getAttribute('aria-describedby');
    input.setAttribute('aria-describedby', described ? described + ' ' + id : id);
  }

  function validate(form) {
    var firstInvalid = null;
    form.querySelectorAll('input, select, textarea').forEach(function (input) {
      if (input.type === 'hidden' || input.closest('.hp')) return;
      if (!input.checkValidity()) {
        showError(input, fieldMessage(input));
        if (!firstInvalid) firstInvalid = input;
      } else {
        clearError(input);
      }
    });
    return firstInvalid;
  }

  function setStatus(form, kind, title, message) {
    var status = form.querySelector('.form__status');
    if (!status) return;
    status.className = 'form__status' + (kind ? ' is-' + kind : '');
    status.innerHTML = '';
    if (title) { var s = document.createElement('strong'); s.textContent = title; status.appendChild(s); }
    if (message) { var m = document.createElement('span'); m.textContent = message; status.appendChild(m); }
  }

  function initForms() {
    captureAttribution();

    document.querySelectorAll('form[data-ajax-form]').forEach(function (form) {
      var started = false;
      var startEvent = form.getAttribute('data-start-event');
      form.addEventListener('input', function (e) {
        if (!started && startEvent) { started = true; track(startEvent, {}); }
        if (e.target.closest('.field.has-error') && e.target.checkValidity()) clearError(e.target);
      });
      form.addEventListener('change', function (e) {
        if (e.target.closest('.field.has-error') && e.target.checkValidity()) clearError(e.target);
      });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        setStatus(form, '', '', '');
        var invalid = validate(form);
        if (invalid) {
          setStatus(form, 'error', '', 'Please review the highlighted fields and try again.');
          invalid.focus();
          return;
        }
        fillAttribution(form);
        var btn = form.querySelector('button[type="submit"]');
        var btnText = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }

        var body = new URLSearchParams(new FormData(form)).toString();
        fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body
        }).then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          var evt = form.getAttribute('data-success-event');
          if (evt) track(evt, {});
          var title = form.getAttribute('data-success-title') || 'Thank you.';
          var msg = form.getAttribute('data-success-message') || 'We have received your details.';
          form.reset();
          form.querySelectorAll('.field, .form-section, .btn, .form-note').forEach(function (el) { el.hidden = true; });
          setStatus(form, 'success', title, msg);
          var status = form.querySelector('.form__status');
          status.setAttribute('tabindex', '-1');
          status.focus();
        }).catch(function (err) {
          // Never show a false success (PRD §20). Surface the failure and keep the user's input.
          console.error('[form:' + form.getAttribute('name') + '] submission failed:', err);
          setStatus(form, 'error', 'We could not send your submission.',
            'Please try again in a moment. If the problem continues, email us at ' + (form.getAttribute('data-fallback-email') || 'customerservice@etailerluxury.com') + '.');
        }).finally(function () {
          if (btn) { btn.disabled = false; btn.textContent = btnText; }
        });
      });
    });

    // Sourcing form: budget currency becomes required once a budget is chosen
    var budget = document.getElementById('sr-budget');
    var currency = document.getElementById('sr-currency');
    if (budget && currency) {
      var sync = function () {
        var needs = budget.value !== '' && budget.value !== 'Prefer not to say';
        currency.required = needs;
        var req = document.querySelector('[data-currency-req]');
        if (req) req.hidden = !needs;
        if (!needs) clearError(currency);
      };
      budget.addEventListener('change', sync);
      sync();
    }

    // Delivery date cannot be in the past
    var date = document.getElementById('sr-date');
    if (date) date.min = new Date().toISOString().slice(0, 10);
  }

  document.addEventListener('DOMContentLoaded', function () {
    initConsent();
    initTrackedLinks();
    initHeader();
    initReveal();
    initForms();
  });
})();
