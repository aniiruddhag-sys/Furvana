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

// Fade-in sections when they enter the viewport (respect prefers-reduced-motion)
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const els = document.querySelectorAll('.will-fade');
  if (!els.length) return;

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  els.forEach((el) => io.observe(el));
})();

// Furvana waitlist modal and D1-backed submission.
(function () {
  const modal = document.querySelector('#waitlist-modal');
  const form = document.querySelector('#waitlist-form');
  const formView = document.querySelector('#waitlist-form-view');
  const successView = document.querySelector('#waitlist-success');
  const submitButton = document.querySelector('#waitlist-submit');
  const formError = document.querySelector('#waitlist-form-error');
  const successMessage = document.querySelector('#waitlist-success-message');
  const shareButton = document.querySelector('#waitlist-share');
  const shareStatus = document.querySelector('#waitlist-share-status');
  const openers = document.querySelectorAll('[data-waitlist-open]');
  const closeButtons = document.querySelectorAll('[data-waitlist-close]');

  if (!modal || !form || !formView || !successView || !submitButton || !formError || !successMessage || !shareButton || !shareStatus) return;

  const firstInput = document.querySelector('#waitlist-name');
  let lastTrigger = null;

  const errorElements = new Map(
    Array.from(document.querySelectorAll('[data-error-for]')).map((el) => [el.dataset.errorFor, el])
  );

  const clearErrors = () => {
    formError.textContent = '';
    formError.classList.remove('is-visible');
    errorElements.forEach((el) => {
      el.textContent = '';
    });
    form.querySelectorAll('.has-error').forEach((field) => field.classList.remove('has-error'));
  };

  const setFieldError = (name, message) => {
    const error = errorElements.get(name);
    const field = form.elements[name];
    if (error) error.textContent = message;
    if (field?.classList) {
      field.classList.add('has-error');
    } else {
      const group = Array.from(form.querySelectorAll('[data-error-group]'))
        .find((element) => element.dataset.errorGroup === name);
      group?.classList.add('has-error');
    }
  };

  const focusFirstError = () => {
    form.querySelector('input.has-error, select.has-error, textarea.has-error, [data-error-group].has-error input')?.focus();
  };

  const validateClientSide = (data) => {
    clearErrors();
    let valid = true;

    if (!data.full_name) {
      setFieldError('full_name', 'Please enter your name.');
      valid = false;
    }

    if (!data.email) {
      setFieldError('email', 'Please enter your email address.');
      valid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      setFieldError('email', 'Please enter a valid email address.');
      valid = false;
    }

    return valid;
  };

  const setSubmitState = (loading) => {
    submitButton.disabled = loading;
    submitButton.classList.toggle('is-loading', loading);
    const label = submitButton.querySelector('.waitlist-submit-label');
    if (label) label.textContent = loading ? 'Joining…' : 'Join the Waitlist';
  };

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
    setSubmitState(false);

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

  form.querySelectorAll('input, select').forEach((field) => {
    field.addEventListener('input', () => {
      const error = errorElements.get(field.name);
      if (error) error.textContent = '';
      field.classList.remove('has-error');
      field.closest('[data-error-group]')?.classList.remove('has-error');
      formError.textContent = '';
      formError.classList.remove('is-visible');
    });
    field.addEventListener('change', () => {
      const error = errorElements.get(field.name);
      if (error) error.textContent = '';
      field.classList.remove('has-error');
      field.closest('[data-error-group]')?.classList.remove('has-error');
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const formData = new FormData(form);
    const data = {
      full_name: String(formData.get('full_name') || '').trim(),
      email: String(formData.get('email') || '').trim().toLowerCase(),
      phone: String(formData.get('phone') || '').trim(),
      city: String(formData.get('city') || '').trim(),
      pet_type: String(formData.get('pet_type') || '').trim(),
      interest: String(formData.get('interest') || '').trim(),
      website: String(formData.get('website') || '').trim(),
    };

    if (!validateClientSide(data)) {
      focusFirstError();
      return;
    }

    // The honeypot is intentionally hidden from normal users.
    if (data.website) {
      showSuccess();
      return;
    }

    setSubmitState(true);
    formError.textContent = '';
    formError.classList.remove('is-visible');

    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 400 && result.fieldErrors) {
          Object.entries(result.fieldErrors).forEach(([field, message]) => {
            setFieldError(field, message);
          });
          focusFirstError();
        } else if (response.status === 409) {
          showSuccess();
        } else {
          throw new Error(result.message || 'Unable to join the waitlist.');
        }
        return;
      }

      showSuccess();
    } catch (error) {
      formError.textContent = error instanceof Error && error.message
        ? error.message
        : 'Something went wrong. Please try again.';
      formError.classList.add('is-visible');
    } finally {
      setSubmitState(false);
    }
  });
})();
