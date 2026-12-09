export class MegaMenu extends HTMLElement {
  #abort = null;
  #positionAbort = null;

  #frame = null;

  connectedCallback() {
    this.#abort = new AbortController();
    const { signal } = this.#abort;
    this.addEventListener("toggle", () => this.#update(), { signal });
    this.#update();
  }

  disconnectedCallback() {
    this.#abort.abort();
    this.#stopPositionTracking();
  }

  #update() {
    const open = this.matches(":popover-open");
    const button = this.#button;

    button?.setAttribute("aria-expanded", String(open));
    this.#stopPositionTracking();
    if (!open) {
      this.removeAttribute("data-positioned");
      return;
    }

    this.#positionAbort = new AbortController();
    window.addEventListener("resize", () => this.#schedulePosition(), {
      signal: this.#positionAbort.signal,
    });
    document.addEventListener("scroll", () => this.#schedulePosition(), {
      capture: true,
      signal: this.#positionAbort.signal,
    });

    this.#position();
  }

  #stopPositionTracking() {
    this.#positionAbort?.abort();
    this.#positionAbort = null;

    cancelAnimationFrame(this.#frame);
    this.#frame = null;
  }

  #schedulePosition() {
    if (!this.matches(":popover-open") || this.#frame !== null) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = null;
      if (this.isConnected && this.matches(":popover-open")) this.#position();
    });
  }

  #position() {
    const navigation = this.#navigation;
    const firstItem = navigation?.firstElementChild;
    if (!firstItem) return;

    const rect = navigation.getBoundingClientRect();
    const root = document.documentElement;
    const viewportWidth = root.getBoundingClientRect().width;
    const margin = Number.parseFloat(getComputedStyle(root).fontSize);
    const width = Math.min(rect.width, Math.max(0, viewportWidth - margin * 2));
    const left = Math.max(
      margin,
      Math.min(
        firstItem.getBoundingClientRect().left,
        viewportWidth - width - margin,
      ),
    );

    this.style.setProperty("--_mega-menu-viewport-width", `${viewportWidth}px`);
    this.style.setProperty("--_mega-menu-top", `${rect.bottom}px`);
    this.style.setProperty("--_mega-menu-left", `${left}px`);
    this.style.setProperty("--_mega-menu-width", `${width}px`);
    this.setAttribute("data-positioned", "");
  }

  get #button() {
    return document.querySelector(
      `button[popovertarget="${CSS.escape(this.id)}"]:not([popovertargetaction="hide"])`,
    );
  }

  get #navigation() {
    return this.closest("[data-js-mega-menu-navigation]");
  }
}

customElements.define("dads-mega-menu", MegaMenu);
