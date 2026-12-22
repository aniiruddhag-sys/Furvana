const header = document.querySelector('.navbar');
const toggleButton = document.querySelector('.nav-toggle');
const navLinks = document.querySelectorAll('.nav-menu a');

window.addEventListener('scroll', () => {
  if (window.scrollY > 20) {
    header.classList.add('scrolled');
  } else {
    header.classList.remove('scrolled');
  }
});

const setNavigationOpen = (isOpen) => {
  header.classList.toggle('nav-open', isOpen);
  toggleButton?.setAttribute('aria-expanded', String(isOpen));
};

toggleButton?.addEventListener('click', () => {
  setNavigationOpen(!header.classList.contains('nav-open'));
});

navLinks.forEach((link) => {
  link.addEventListener('click', () => setNavigationOpen(false));
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && header.classList.contains('nav-open')) {
    setNavigationOpen(false);
    toggleButton?.focus();
  }
});

// Accessible, keyboard-operable product tour tabs.
(function () {
  const tabs = Array.from(document.querySelectorAll('[data-tour-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-tour-panel]'));
  if (!tabs.length || tabs.length !== panels.length) return;

  const activateTab = (activeTab, moveFocus = false) => {
    const activeName = activeTab.dataset.tourTab;

    tabs.forEach((tab) => {
      const isActive = tab === activeTab;
      tab.classList.toggle('is-active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
    });

    panels.forEach((panel) => {
      const isActive = panel.dataset.tourPanel === activeName;
      panel.classList.toggle('is-entering', isActive && panel.hidden);
      panel.hidden = !isActive;
    });

    if (moveFocus) activeTab.focus();
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab));

    tab.addEventListener('keydown', (event) => {
      let nextIndex = index;
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        nextIndex = (index + 1) % tabs.length;
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        nextIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = tabs.length - 1;
      } else {
        return;
      }

      event.preventDefault();
      activateTab(tabs[nextIndex], true);
    });
  });
})();

const progressFill = document.querySelector('.progress-bar__fill');
if (progressFill) {
  document.body.classList.add('js-enabled');

  const updateProgress = () => {
    const scrollTop = window.scrollY;
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollHeight > 0 ? scrollTop / scrollHeight : 0;
    progressFill.style.transform = `scaleX(${progress})`;
  };

  const onScroll = () => {
    requestAnimationFrame(updateProgress);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  updateProgress();
}

// Reveal content and draw the route, safe zone and readings the first time they are seen.
// The hiding classes are added here, so everything stays visible without this script.
(function () {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      target.classList.add('in-view');
      observer.unobserve(target);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });

  const watch = (el, hidingClass) => {
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add(hidingClass);
    observer.observe(el);
  };

  document.querySelectorAll('[data-reveal-group]').forEach((group) => {
    group.querySelectorAll('[data-reveal]').forEach((el, index) => {
      el.style.setProperty('--reveal-delay', `${index * 90}ms`);
    });
  });
  document.querySelectorAll('[data-reveal]').forEach((el) => {
    // Hand transitions back to the element's own hover styles once it has arrived.
    el.addEventListener('transitionend', (event) => {
      if (event.target === el && el.classList.contains('in-view')) {
        el.classList.remove('will-fade', 'in-view');
      }
    });
    watch(el, 'will-fade');
  });
  document.querySelectorAll('[data-draw]').forEach((el) => watch(el, 'will-draw'));
})();

// Validation, error messages and submission shared by the waitlist and partner forms.
const setUpForm = ({ form, endpoint, requiredFields, busyLabel, onSuccess }) => {
  const submitButton = form.querySelector('button[type="submit"]');
  const submitLabel = submitButton.querySelector('.waitlist-submit-label');
  const idleLabel = submitLabel.textContent;
  const formError = form.querySelector('[data-form-error]');
  const errorElements = new Map(
    Array.from(form.querySelectorAll('[data-error-for]')).map((el) => [el.dataset.errorFor, el])
  );

  const showFormError = (message) => {
    formError.textContent = message;
    formError.classList.toggle('is-visible', Boolean(message));
  };

  const setFieldError = (name, message) => {
    const error = errorElements.get(name);
    if (error) error.textContent = message;
    const field = form.elements[name];
    const target = field?.classList ? field : form.querySelector(`[data-error-group="${name}"]`);
    target?.classList.add('has-error');
  };

  const clearErrors = () => {
    showFormError('');
    errorElements.forEach((el) => {
      el.textContent = '';
    });
    form.querySelectorAll('.has-error').forEach((el) => el.classList.remove('has-error'));
  };

  const showFieldErrors = (fieldErrors) => {
    Object.entries(fieldErrors).forEach(([name, message]) => setFieldError(name, message));
    form.querySelector('input.has-error, select.has-error, [data-error-group].has-error input')?.focus();
  };

  const setBusy = (busy) => {
    submitButton.disabled = busy;
    submitLabel.textContent = busy ? busyLabel : idleLabel;
  };

  const findErrors = (data) => {
    const fieldErrors = {};
    Object.entries(requiredFields).forEach(([name, message]) => {
      if (!data[name]) fieldErrors[name] = message;
    });
    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      fieldErrors.email = 'Please enter a valid email address.';
    }
    return fieldErrors;
  };

  form.addEventListener('input', ({ target }) => {
    const error = errorElements.get(target.name);
    if (error) error.textContent = '';
    target.classList.remove('has-error');
    target.closest('[data-error-group]')?.classList.remove('has-error');
    showFormError('');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();

    const data = Object.fromEntries(
      Array.from(new FormData(form), ([name, value]) => [name, String(value).trim()])
    );

    const fieldErrors = findErrors(data);
    if (Object.keys(fieldErrors).length) {
      showFieldErrors(fieldErrors);
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await response.json().catch(() => ({}));

      // 409 means these details are already saved, which is a success for the visitor.
      if (response.ok || response.status === 409) {
        onSuccess();
      } else if (response.status === 400 && result.fieldErrors) {
        showFieldErrors(result.fieldErrors);
      } else {
        showFormError(result.message || 'We couldn’t send your details. Please try again.');
      }
    } catch {
      showFormError('We couldn’t send your details. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  });

  return { clearErrors };
};

// Furvana waitlist modal and D1-backed submission.
(function () {
  const modal = document.querySelector('#waitlist-modal');
  const form = document.querySelector('#waitlist-form');
  const formView = document.querySelector('#waitlist-form-view');
  const successView = document.querySelector('#waitlist-success');
  const successMessage = document.querySelector('#waitlist-success-message');
  const shareButton = document.querySelector('#waitlist-share');
  const shareStatus = document.querySelector('#waitlist-share-status');
  const openers = document.querySelectorAll('[data-waitlist-open]');
  const closeButtons = document.querySelectorAll('[data-waitlist-close]');

  if (!modal || !form || !formView || !successView || !successMessage || !shareButton || !shareStatus) return;

  const firstInput = document.querySelector('#waitlist-name');
  let lastTrigger = null;

  const openModal = (trigger) => {
    lastTrigger = trigger || document.activeElement;
    clearErrors();
    shareStatus.textContent = '';

    const suggestedInterest = trigger?.dataset?.interestValue;
    if (suggestedInterest) {
      const suggestedOption = Array.from(form.querySelectorAll('input[name="interest"]'))
        .find((option) => option.value === suggestedInterest);
      if (suggestedOption) suggestedOption.checked = true;
    }

    formView.hidden = false;
    successView.hidden = true;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    modal.inert = false;
    document.body.classList.add('waitlist-open');

    window.setTimeout(() => firstInput?.focus(), 40);
  };

  const closeModal = () => {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    modal.inert = true;
    document.body.classList.remove('waitlist-open');

    if (lastTrigger && typeof lastTrigger.focus === 'function') {
      window.setTimeout(() => lastTrigger.focus(), 40);
    }
  };

  const keepFocusInModal = (event) => {
    const dialog = modal.querySelector('.waitlist-dialog');
    const focusable = Array.from(dialog.querySelectorAll('a[href], button, input, select'))
      .filter((el) => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length > 0);
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    const isOutside = !dialog.contains(active);

    if (event.shiftKey && (active === first || isOutside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || isOutside)) {
      event.preventDefault();
      first.focus();
    }
  };

  const successMessages = {
    profiles: 'Thanks for sharing that daily care is your priority. We’ll keep you posted as Furvana takes shape.',
    shopping: 'Thanks for sharing that shopping for your pet matters most. We’ll keep you posted as Furvana takes shape.',
    services: 'Thanks for sharing that local pet services matter most. We’ll keep you posted as Furvana takes shape.',
    insurance: 'Thanks for sharing that pet protection matters most. We’ll keep you posted as Furvana takes shape.',
    all: 'Thanks for being excited about all of Furvana. We’ll keep you posted as launch details are confirmed.',
  };

  const updateSuccessMessage = () => {
    const selectedInterest = form.querySelector('input[name="interest"]:checked')?.value;
    successMessage.textContent = successMessages[selectedInterest] ||
      'Thanks for joining Furvana. We’ll keep you posted as launch details are confirmed.';
    shareStatus.textContent = '';
  };

  const shareWaitlist = async () => {
    const shareUrl = document.querySelector('link[rel="canonical"]')?.href ||
      new URL('/', window.location.origin).href;
    const shareText = 'Join me on the Furvana waitlist for pet care updates.';
    shareStatus.textContent = '';

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Join the Furvana waitlist',
          text: shareText,
          url: shareUrl,
        });
        shareStatus.textContent = 'Thanks for sharing Furvana with a pet parent.';
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard sharing is unavailable.');
      }
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      shareStatus.textContent = 'Invitation copied. Paste it into a message to a pet parent.';
    } catch {
      shareStatus.textContent = 'Sharing is unavailable in this browser. Copy furvana.in from the address bar to invite a pet parent.';
    }
  };

  const showSuccess = () => {
    updateSuccessMessage();
    formView.hidden = true;
    successView.hidden = false;
    const successClose = successView.querySelector('[data-waitlist-close]');
    window.setTimeout(() => successClose?.focus(), 40);
  };

  openers.forEach((opener) => {
    opener.addEventListener('click', () => openModal(opener));
  });

  shareButton.addEventListener('click', shareWaitlist);

  closeButtons.forEach((button) => {
    button.addEventListener('click', closeModal);
  });

  document.addEventListener('keydown', (event) => {
    if (!modal.classList.contains('is-open')) return;

    if (event.key === 'Escape') {
      closeModal();
    } else if (event.key === 'Tab') {
      keepFocusInModal(event);
    }
  });

  const { clearErrors } = setUpForm({
    form,
    endpoint: '/api/waitlist',
    requiredFields: {
      full_name: 'Please enter your name.',
      email: 'Please enter your email address.',
    },
    busyLabel: 'Joining…',
    onSuccess: showSuccess,
  });
})();

// Partner sign-up.
(function () {
  const form = document.querySelector('#partner-form');
  const success = document.querySelector('#partner-success');
  if (!form || !success) return;

  setUpForm({
    form,
    endpoint: '/api/partners',
    requiredFields: {
      full_name: 'Please enter your name.',
      email: 'Please enter your email address.',
      city: 'Please enter the city you work in.',
      service: 'Please choose the service you offer.',
    },
    busyLabel: 'Sending…',
    onSuccess: () => {
      form.hidden = true;
      success.hidden = false;
      success.focus();
    },
  });
})();
