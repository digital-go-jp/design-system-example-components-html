export class ComboboxSelect extends HTMLElement {
  /**
   * @typedef {Object} OptionItem
   * @property {string} value
   * @property {string} label
   * @property {string} [subLabel]
   * @property {string} [sortKey]
   * @property {boolean} [disabled]
   * @property {boolean} [selected]
   */
  /**
   * @typedef {Object} OptionGroup
   * @property {string} group
   * @property {boolean} [disabled]
   * @property {OptionItem[]} items
   */

  static formAssociated = true;

  static observedAttributes = ["required"];

  static #PICKER_OFFSET_Y = -1;
  static #PICKER_MIN_WIDTH = 280;
  static #PICKER_VIEWPORT_MARGIN = 8;
  static #OPTION_ROW_HEIGHT_REM = new Map([
    ["lg", 61 / 16],
    ["md", 53 / 16],
    ["sm", 45 / 16],
  ]);

  static #MESSAGES = Object.freeze({
    label: Object.freeze({
      placeholder: "選択してください",
      noResults: "項目がありません",
      sortNone: "現在：なし",
      sortAsc: "現在：昇順",
      sortDesc: "現在：降順",
      searchInstruction: "Tabキーで{actions}",
      searchInstructionJoiner: "と",
      searchInstructionOptions: "表示オプション",
      selected: "選択中",
      checked: "チェックあり",
    }),
    announce: Object.freeze({
      searchResults: "{count}件の候補",
    }),
    error: Object.freeze({
      valueMissing: "このフィールドを入力してください。",
    }),
  });

  #abort = null;
  #internals = null;
  #items = [];
  #itemsByElement = new WeakMap();
  #groups = [];
  #sortDirection = "none";
  #cleanupPositioning = null;
  #idPrefix = `combobox-select-${Math.random().toString(36).slice(-6)}`;
  #initialSelections = new Map();
  #formDisabled = false;
  #multiple = false;
  #placeholderLabel = null;
  #originalChildOrder = [];
  #compositionEndedAt = -Infinity;
  #announceTimer = 0;

  connectedCallback() {
    this.#abort = new AbortController();
    if (!this.#internals) {
      this.#internals = this.attachInternals();
    }

    // On first connect, build UI from fallback <select>.
    // On reconnect, the UI is already built — just re-attach listeners.
    const fallback = this.querySelector("[data-js-select]");
    if (fallback) {
      this.#buildUI();
    }

    this.#setupEventListeners();
    this.#syncFormValue();
  }

  disconnectedCallback() {
    this.#abort.abort();
    clearTimeout(this.#announceTimer);
    this.#cleanupPositioning?.();
  }

  attributeChangedCallback(name) {
    if (name === "required") {
      this.#trigger?.setAttribute("aria-required", String(this.required));
      this.#updateValidity();
    }
  }

  formDisabledCallback(disabled) {
    this.#formDisabled = disabled;
    const trigger = this.#trigger;
    if (!trigger) return;

    trigger.disabled = disabled;

    this.#closePicker();
  }

  formResetCallback() {
    for (const item of this.#items) {
      item.selected = this.#initialSelections.get(item) ?? false;
    }

    this.#syncOptionElements();
    this.#updateTriggerContent();
    this.#syncFormValue();
  }

  formStateRestoreCallback(state, _reason) {
    // state is a string (single select) or FormData (multiple select)
    if (state == null) return;

    if (state instanceof FormData) {
      const values = state.getAll(this.name);
      for (const item of this.#items) {
        item.selected = values.includes(item.value);
      }
    } else {
      let matched = false;
      for (const item of this.#items) {
        item.selected = item.value === state && (this.#multiple || !matched);
        matched ||= item.selected;
      }
    }

    this.#syncOptionElements();
    this.#updateTriggerContent();
    this.#syncFormValue();
  }

  /**
   * @param {(OptionItem | OptionGroup)[]} options
   */
  setOptions(options) {
    const hadListboxFocus = this.#listbox.contains(document.activeElement);
    this.#items = [];
    this.#itemsByElement = new WeakMap();
    this.#groups = [];
    this.#originalChildOrder = [];

    for (const entry of options) {
      if ("group" in entry) {
        const group = {
          label: entry.group,
          disabled: !!entry.disabled,
          items: [],
        };
        for (const opt of entry.items) {
          const item = this.#createItem(opt.value, opt.label, opt, group);
          group.items.push(item);
          this.#items.push(item);
        }
        this.#groups.push(group);
        this.#originalChildOrder.push({
          type: "group",
          group,
          items: [...group.items],
        });
      } else {
        const item = this.#createItem(entry.value, entry.label, entry, null);
        this.#items.push(item);
        this.#originalChildOrder.push({ type: "item", item });
      }
    }

    if (!this.#multiple) {
      let selected = false;
      for (const item of this.#items) {
        item.selected = item.selected && !selected;
        selected ||= item.selected;
      }
    }

    if (this.#sortDirection !== "none") {
      this.#sortItems();
    }
    this.#renderListbox(this.#listbox);
    if (this.#isOpen) this.#applyFilters();
    if (this.#isOpen && hadListboxFocus) this.#focusInitialOption();
    this.#updateTriggerContent();
    this.#syncFormValue();
    this.#initialSelections = new Map(
      this.#items.map((item) => [item, item.selected]),
    );
  }

  #createItem(
    value,
    label,
    { subLabel, sortKey, disabled, selected } = {},
    group,
  ) {
    const id = `${this.#idPrefix}-option-${Math.random().toString(36).slice(-6)}`;
    const item = {
      id,
      value,
      label,
      subLabel: subLabel || "",
      sortKey: sortKey || "",
      disabled: disabled || (group ? group.disabled : false),
      selected: !!selected,
      group,
    };
    return item;
  }

  /* --- UI Construction --- */

  #buildUI() {
    const fallback = this.querySelector("[data-js-select]");
    const select = fallback.querySelector("select") || fallback;
    const isDisabled = select.disabled;

    if (this.#sortButton) {
      const direction = this.getAttribute("default-sort") ?? "none";
      if (!["none", "asc", "desc"].includes(direction)) {
        throw new TypeError(
          `Invalid default-sort "${direction}". Expected "none", "asc", or "desc".`,
        );
      }
      this.#sortDirection = direction;
    }

    // Mirror relevant attributes from select to host for form association
    if (select.name) {
      this.setAttribute("name", select.name);
    }
    if (select.hasAttribute("required")) {
      this.setAttribute("required", "");
    }
    if (select.hasAttribute("form")) {
      this.setAttribute("form", select.getAttribute("form"));
    }
    if (isDisabled) {
      this.setAttribute("disabled", "");
    }
    this.#multiple = select.hasAttribute("multiple");
    this.#parseSelectOptions(select);
    fallback.remove();

    if (this.#sortButton) {
      if (this.#sortDirection !== "none") {
        this.#sortItems();
      }
      this.#updateSortIcon();
    }

    const trigger = this.#trigger;
    trigger.setAttribute("aria-controls", `${this.#idPrefix}-picker`);
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-required", String(this.required));
    trigger.id = select.id || `${this.#idPrefix}-trigger`;
    for (const name of ["aria-label", "aria-labelledby"]) {
      if (select.hasAttribute(name)) {
        trigger.setAttribute(name, select.getAttribute(name));
      }
    }
    if (select.hasAttribute("aria-describedby")) {
      trigger.setAttribute(
        "aria-describedby",
        select.getAttribute("aria-describedby"),
      );
    }
    if (select.hasAttribute("aria-invalid")) {
      trigger.setAttribute("aria-invalid", select.getAttribute("aria-invalid"));
    }
    if (isDisabled) trigger.disabled = true;
    this.#updateTriggerContent();

    const picker = this.#picker;
    picker.id = `${this.#idPrefix}-picker`;
    trigger.setAttribute("popovertarget", picker.id);

    const listbox = this.#listbox;
    listbox.id = `${this.#idPrefix}-listbox`;
    listbox.setAttribute("tabindex", "0");
    if (this.#multiple) {
      listbox.setAttribute("aria-multiselectable", "true");
    }

    const searchInput = this.#searchInput;
    searchInput.setAttribute("aria-controls", listbox.id);

    const searchLabel = this.querySelector("[data-js-search-label]");
    if (searchLabel) {
      searchLabel.id = `${this.#idPrefix}-search-label`;
      searchInput.setAttribute("aria-labelledby", searchLabel.id);
    }

    this.#setupSearchInstruction(searchInput);

    this.#renderListbox(listbox);

    this.#initialSelections = new Map(
      this.#items.map((item) => [item, item.selected]),
    );
  }

  #setupSearchInstruction(searchInput) {
    const actionLabels = [];

    const clearBtn = this.#clearButton;
    if (clearBtn) {
      actionLabels.push(clearBtn.textContent.trim());
    }

    if (this.#sortButton || this.#selectionFilterCheckbox) {
      actionLabels.push(this.#getMessage("label", "searchInstructionOptions"));
    }

    if (actionLabels.length === 0) return;

    const joiner = this.#getMessage("label", "searchInstructionJoiner");
    const text = this.#getMessage("label", "searchInstruction").replace(
      /\{actions\}/g,
      actionLabels.join(joiner),
    );

    const instruction = document.createElement("span");
    instruction.id = `${this.#idPrefix}-search-instruction`;
    instruction.hidden = true;
    instruction.textContent = text;
    this.appendChild(instruction);

    searchInput.setAttribute("aria-describedby", instruction.id);
  }

  #parseSelectOptions(select) {
    this.#items = [];
    this.#itemsByElement = new WeakMap();
    this.#groups = [];
    this.#originalChildOrder = [];

    const children = select.children;
    for (const child of children) {
      if (child.tagName === "OPTGROUP") {
        const group = {
          label: child.label,
          disabled: child.disabled,
          items: [],
        };
        for (const option of child.children) {
          if (option.tagName === "OPTION") {
            const item = this.#parseOption(option, group);
            group.items.push(item);
            this.#items.push(item);
          }
        }
        this.#groups.push(group);
        this.#originalChildOrder.push({
          type: "group",
          group,
          items: [...group.items],
        });
      } else if (child.tagName === "OPTION") {
        if (child.value === "" && !this.#multiple) {
          this.#placeholderLabel ??= child.label.trim();
          continue;
        }
        const item = this.#parseOption(child, null);
        this.#items.push(item);
        this.#originalChildOrder.push({ type: "item", item });
      }
    }
  }

  #parseOption(option, group) {
    return this.#createItem(
      option.value,
      option.textContent.trim(),
      {
        subLabel: option.dataset.subLabel,
        sortKey: option.dataset.sortKey,
        disabled: option.disabled,
        selected: option.selected && option.value !== "",
      },
      group,
    );
  }

  #renderListbox(listbox) {
    listbox.replaceChildren();
    const isMultiple = this.#multiple;

    if (this.#groups.length > 0) {
      if (this.#sortDirection === "none") {
        this.#renderListboxOriginalOrder(listbox, isMultiple);
      } else {
        this.#renderListboxSorted(listbox, isMultiple);
      }
    } else {
      for (const item of this.#items) {
        listbox.appendChild(this.#createOptionElement(item, isMultiple));
      }
    }
    this.#updateTabStop();
  }

  #renderListboxOriginalOrder(listbox, isMultiple) {
    for (const entry of this.#originalChildOrder) {
      if (entry.type === "item") {
        listbox.appendChild(this.#createOptionElement(entry.item, isMultiple));
      } else {
        listbox.appendChild(this.#createGroupFragment(entry.group, isMultiple));
      }
    }
  }

  #renderListboxSorted(listbox, isMultiple) {
    const ungrouped = this.#items.filter((item) => !item.group);
    for (const item of ungrouped) {
      listbox.appendChild(this.#createOptionElement(item, isMultiple));
    }
    for (const group of this.#groups) {
      listbox.appendChild(this.#createGroupFragment(group, isMultiple));
    }
  }

  #createGroupFragment(group, isMultiple) {
    const fragment = document.createDocumentFragment();

    const groupLabel = document.createElement("div");
    groupLabel.className = "dads-combobox-select__group-label";
    groupLabel.setAttribute("aria-hidden", "true");
    groupLabel.textContent = group.label;
    groupLabel.hidden = group.items.length === 0;
    if (group.disabled) {
      groupLabel.setAttribute("data-disabled", "");
    }
    group.labelElement = groupLabel;
    fragment.appendChild(groupLabel);

    for (const item of group.items) {
      fragment.appendChild(this.#createOptionElement(item, isMultiple, true));
    }

    return fragment;
  }

  #createOptionElement(item, isMultiple, hasGroupIcon = false) {
    const template = this.querySelector("[data-js-option-template]");
    const clone = template.content.firstElementChild.cloneNode(true);

    clone.id = item.id;
    clone.tabIndex = -1;
    clone.setAttribute("data-value", item.value);
    this.#itemsByElement.set(clone, item);

    if (item.disabled) {
      clone.setAttribute("aria-disabled", "true");
    }

    this.#setOptionSelectionState(clone, item.selected);

    if (isMultiple) {
      const checkTemplate = this.querySelector(
        "[data-js-option-check-template]",
      );
      const check = checkTemplate.content.firstElementChild.cloneNode(true);
      clone.insertBefore(check, clone.firstChild);
    }

    if (hasGroupIcon) {
      const iconTemplate = this.querySelector(
        "[data-js-group-child-icon-template]",
      );
      const icon = iconTemplate.content.firstElementChild.cloneNode(true);
      clone.insertBefore(icon, clone.firstChild);
    }

    const labelSlot = clone.querySelector('[data-slot="label"]');
    if (labelSlot) labelSlot.textContent = item.label;

    // Expose membership in each option's name without relying on role="group".
    if (item.group && labelSlot) {
      const groupLabel = document.createElement("span");
      groupLabel.className = "dads-combobox-select__option-group-label";
      groupLabel.textContent = `（${item.group.label}）`;
      labelSlot.after(groupLabel);
    }

    const subLabelSlot = clone.querySelector('[data-slot="subLabel"]');
    if (subLabelSlot) {
      if (item.subLabel) {
        subLabelSlot.textContent = item.subLabel;
      } else {
        subLabelSlot.remove();
      }
    }

    return clone;
  }

  /* --- Event Listeners --- */

  #setupEventListeners() {
    const { signal } = this.#abort;

    // Delegate so replacing the sort button for VoiceOver preserves its listener.
    this.addEventListener(
      "click",
      (e) => {
        const button = e.target.closest("[data-js-sort-button]");
        if (button && button === this.#sortButton) {
          this.#handleSort();
        }
      },
      { signal },
    );

    this.#picker.addEventListener(
      "toggle",
      (e) => this.#handlePickerToggle(e),
      { signal },
    );

    this.#trigger.addEventListener(
      "keydown",
      (e) => this.#handleTriggerKeydown(e),
      { signal },
    );

    this.#searchInput.addEventListener(
      "input",
      (e) => {
        if (!e.isComposing) {
          this.#applyFilters();
        }
      },
      { signal },
    );

    this.#searchInput.addEventListener(
      "compositionend",
      (e) => {
        this.#compositionEndedAt = e.timeStamp;
        this.#applyFilters();
      },
      { signal },
    );

    this.#searchInput.addEventListener(
      "keydown",
      (e) => this.#handleSearchKeydown(e),
      { signal },
    );

    this.#listbox.addEventListener(
      "click",
      (e) => {
        const option = e.target.closest('[role="option"]');
        if (option) this.#handleOptionClick(option);
      },
      { signal },
    );

    this.#listbox.addEventListener(
      "keydown",
      (e) => this.#handleListboxKeydown(e),
      { signal },
    );

    this.#listbox.addEventListener(
      "focusin",
      (e) => {
        if (e.target === this.#listbox) {
          this.#focusInitialOption();
        } else if (e.target.matches('[role="option"]')) {
          this.#updateTabStop(e.target);
        }
      },
      { signal },
    );

    this.#clearButton?.addEventListener("click", () => this.#handleClear(), {
      signal,
    });

    this.#selectionFilterCheckbox?.addEventListener(
      "change",
      () => this.#applyFilters(),
      { signal },
    );

    // Prevent Enter on the selection filter checkbox from submitting the form
    this.#selectionFilterCheckbox?.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Enter") e.preventDefault();
      },
      { signal },
    );

    this.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Tab" || !this.#isOpen) return;

        const listbox = this.#listbox;
        const trigger = this.#trigger;

        if (e.shiftKey) {
          if (e.target === trigger) {
            e.preventDefault();
            listbox.focus();
          }
        } else {
          if (listbox.contains(e.target)) {
            e.preventDefault();
            trigger.focus();
          }
        }
      },
      { signal },
    );
  }

  /* --- Picker Open/Close --- */

  #openPicker() {
    if (this.#formDisabled) return;
    this.#picker.showPopover();
  }

  #closePicker() {
    this.#picker.hidePopover();
  }

  #handlePickerToggle(e) {
    if (e.newState === "open") {
      this.#trigger.setAttribute("aria-expanded", "true");
      this.#searchInput.value = "";
      this.#applyFilters();
      this.#startPositioning();
      this.#scrollToInitialSelection();
      this.#searchInput.focus();
    } else {
      this.#trigger.setAttribute("aria-expanded", "false");
      this.#updateTabStop();
      this.#cleanupPositioning?.();
    }
  }

  #startPositioning() {
    this.#cleanupPositioning?.();

    const trigger = this.#trigger;
    const picker = this.#picker;
    const listbox = this.#listbox;
    const viewport = document.documentElement;
    const offsetY = ComboboxSelect.#PICKER_OFFSET_Y;
    const margin = ComboboxSelect.#PICKER_VIEWPORT_MARGIN;
    const alignEnd = picker.dataset.pickerAlign === "end";
    const rowHeights = ComboboxSelect.#OPTION_ROW_HEIGHT_REM;
    const rowHeightRem =
      rowHeights.get(picker.dataset.size) ?? rowHeights.get("lg");
    const borders =
      Number.parseFloat(getComputedStyle(picker).borderBottomWidth) +
      Number.parseFloat(getComputedStyle(listbox).borderTopWidth);
    const getEdge = (rect, below) =>
      below ? rect.bottom + offsetY : rect.top - offsetY;
    let opensBelow = true;
    let viewportWidth;
    let viewportHeight;
    let width;
    let minHeight;

    const updatePosition = (rect) => {
      const innerHeight = viewportHeight - margin * 2;
      const alignedLeft = alignEnd ? rect.right - width : rect.left;
      const left = clamp(alignedLeft, margin, viewportWidth - margin - width);
      const scrollPanel = innerHeight < minHeight;
      const triggerEdge = getEdge(rect, opensBelow);
      const edge = scrollPanel
        ? clamp(triggerEdge, margin, viewportHeight - margin)
        : triggerEdge;
      const space = opensBelow ? viewportHeight - margin - edge : edge - margin;
      // Exclude the trigger so the panel height stays capped as it scrolls offscreen.
      const maxHeight = scrollPanel
        ? innerHeight
        : Math.max(
            minHeight,
            Math.min(space, innerHeight - rect.height - offsetY),
          );

      picker.toggleAttribute("data-scroll-panel", scrollPanel);
      picker.style.left = `${left}px`;
      picker.style.maxHeight = `${Math.max(0, maxHeight)}px`;
      picker.style.top = `${edge}px`;
      // Use the rendered height so filtering can move the panel without remeasuring it.
      picker.style.translate = opensBelow
        ? `0 min(0px, calc(${space}px - 100%))`
        : `0 max(-100%, ${-space}px)`;
    };

    const measureAndPosition = (initial = false) => {
      const rect = trigger.getBoundingClientRect();
      viewportWidth = viewport.getBoundingClientRect().width;
      viewportHeight = viewport.clientHeight;
      width = Math.min(
        Math.max(ComboboxSelect.#PICKER_MIN_WIDTH, rect.width),
        Math.max(0, viewportWidth - margin * 2),
      );
      const widthStyle = `${width}px`;
      if (picker.style.width !== widthStyle) picker.style.width = widthStyle;

      const rootFontSize = Number.parseFloat(
        getComputedStyle(viewport).fontSize,
      );
      const rowHeight = rowHeightRem * rootFontSize;
      // Measuring up to the listbox includes wrapping and the controls' negative margin.
      const controlsHeight =
        listbox.getBoundingClientRect().top -
        picker.getBoundingClientRect().top +
        picker.scrollTop +
        borders;
      minHeight = controlsHeight + rowHeight * 3;
      // Choose the direction once per opening, even if the available space changes.
      if (initial) {
        opensBelow =
          getPickerPlacement(
            viewportHeight - margin - getEdge(rect, true),
            getEdge(rect, false) - margin,
            controlsHeight + rowHeight * 5,
          ) === "bottom";
      }
      updatePosition(rect);
    };

    measureAndPosition(true);
    picker.setAttribute("data-positioned", "");

    const controller = new AbortController();
    const listenerOptions = { passive: true, signal: controller.signal };
    // Capture scroll events from any ancestor and ignore scrolling inside the picker.
    const handleScroll = (event) => {
      if (event.target instanceof Node && picker.contains(event.target)) return;
      updatePosition(trigger.getBoundingClientRect());
    };
    window.addEventListener("scroll", handleScroll, {
      ...listenerOptions,
      capture: true,
    });
    window.addEventListener(
      "resize",
      () => measureAndPosition(),
      listenerOptions,
    );
    const observer = new ResizeObserver(() => measureAndPosition());
    observer.observe(viewport, { box: "border-box" });
    observer.observe(trigger, { box: "border-box" });
    for (const child of picker.children) {
      if (child === listbox) break;
      observer.observe(child, { box: "border-box" });
    }

    this.#cleanupPositioning = () => {
      controller.abort();
      observer.disconnect();
      picker.removeAttribute("data-positioned");
      picker.removeAttribute("data-scroll-panel");
      picker.style.maxHeight = "";
      picker.style.translate = "";
      this.#cleanupPositioning = null;
    };
  }

  /* --- Keyboard Handlers --- */

  #handleTriggerKeydown(e) {
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp":
        e.preventDefault();
        this.#openPicker();
        break;
    }
  }

  #handleSearchKeydown(e) {
    if (e.isComposing) return;
    if (Math.abs(e.timeStamp - this.#compositionEndedAt) < 100) return;

    switch (e.key) {
      case "ArrowDown":
      case "Enter": {
        e.preventDefault();
        this.#focusInitialOption();
        break;
      }
    }
  }

  #focusInitialOption() {
    const visibleOptions = this.#getVisibleOptions();
    if (visibleOptions.length === 0) {
      this.#listbox.focus();
      return;
    }
    const initial = this.#getInitialActiveOption(visibleOptions);
    this.#focusOption(initial);
  }

  #handleListboxKeydown(e) {
    if (e.isComposing) return;

    const visibleOptions = this.#getVisibleOptions();

    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        const currentIndex = visibleOptions.indexOf(document.activeElement);
        if (currentIndex < visibleOptions.length - 1) {
          const next = visibleOptions[currentIndex + 1];
          this.#focusOption(next);
        }
        return;
      }
      case "ArrowUp": {
        e.preventDefault();
        const currentIndex = visibleOptions.indexOf(document.activeElement);
        if (currentIndex > 0) {
          const prev = visibleOptions[currentIndex - 1];
          this.#focusOption(prev);
        } else {
          // At first item — return focus to search field
          this.#searchInput.focus();
        }
        return;
      }
      case "Home": {
        e.preventDefault();
        if (visibleOptions.length > 0) {
          this.#focusOption(visibleOptions[0]);
        }
        return;
      }
      case "End": {
        e.preventDefault();
        if (visibleOptions.length > 0) {
          const last = visibleOptions[visibleOptions.length - 1];
          this.#focusOption(last);
        }
        return;
      }
      case "Enter":
      case " ": {
        e.preventDefault();
        const activeOption = document.activeElement;
        if (visibleOptions.includes(activeOption)) {
          this.#handleOptionClick(activeOption);
        }
        return;
      }
    }

    // Text input: transfer focus and input to search field
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      const searchInput = this.#searchInput;
      searchInput.value += e.key;
      searchInput.focus();
      // Trigger filtering
      this.#applyFilters();
    }
  }

  /* --- Option Selection --- */

  #handleOptionClick(optionEl) {
    if (optionEl.getAttribute("aria-disabled") === "true") return;

    const item = this.#itemsByElement.get(optionEl);
    if (!item) return;

    const changed = this.#multiple || !item.selected;
    if (this.#multiple) {
      item.selected = !item.selected;
      this.#setOptionSelectionState(optionEl, item.selected);

      // Replace the option to prompt a state announcement, preserving search highlights and attributes.
      item.id = `${this.#idPrefix}-option-${Math.random().toString(36).slice(-6)}`;
      const replacement = optionEl.cloneNode(true);
      replacement.id = item.id;
      this.#itemsByElement.set(replacement, item);
      optionEl.replaceWith(replacement);
      this.#focusOption(replacement);
    } else {
      for (const i of this.#items) {
        i.selected = false;
      }
      item.selected = true;
      this.#syncOptionElements();
    }

    this.#updateTriggerContent();
    this.#syncFormValue();
    if (!this.#multiple) this.#closePicker();
    if (changed) this.#dispatchInputAndChange();
  }

  #handleClear() {
    const changed = this.#items.some((item) => item.selected);
    for (const item of this.#items) {
      item.selected = false;
    }

    this.#syncOptionElements();
    this.#updateTriggerContent();
    this.#syncFormValue();
    this.#closePicker();
    if (changed) this.#dispatchInputAndChange();
  }

  #dispatchInputAndChange() {
    const options = { bubbles: true };
    this.dispatchEvent(new InputEvent("input", options));
    this.dispatchEvent(new Event("change", options));
  }

  /* --- Sorting --- */

  #handleSort() {
    const cycle = { none: "asc", asc: "desc", desc: "none" };
    this.#sortDirection = cycle[this.#sortDirection];
    this.#sortItems();
    this.#renderListbox(this.#listbox);
    this.#applyFilters();
    this.#updateSortIcon();
    this.#sortButton.focus();
  }

  #updateSortIcon() {
    const sortBtn = this.#sortButton;
    if (!sortBtn) return;

    sortBtn.setAttribute("data-sort", this.#sortDirection);

    const icon = sortBtn.querySelector("svg[role='img']");
    if (icon) {
      const keys = { none: "sortNone", asc: "sortAsc", desc: "sortDesc" };
      icon.setAttribute(
        "aria-label",
        this.#getMessage("label", keys[this.#sortDirection]),
      );
    }

    // Workaround for Safari + VoiceOver reading bug
    sortBtn.replaceWith(sortBtn.cloneNode(true));
  }

  #sortItems() {
    const originalItems = this.#originalChildOrder.flatMap((entry) =>
      entry.type === "group" ? entry.items : [entry.item],
    );
    this.#items = sortOptions(this.#items, originalItems, this.#sortDirection);
    for (const group of this.#groups) {
      group.items = this.#items.filter((item) => item.group === group);
    }
  }

  /* --- Filtering --- */

  #applyFilters() {
    const query = this.#searchInput.value.trim().toLowerCase();
    const showSelectedOnly = this.#selectionFilterCheckbox?.checked || false;
    const listbox = this.#listbox;
    const focusedOption = document.activeElement;
    const hadListboxFocus = listbox.contains(focusedOption);

    for (const nr of listbox.querySelectorAll(
      ".dads-combobox-select__no-results",
    )) {
      nr.remove();
    }

    const options = listbox.querySelectorAll(':scope > [role="option"]');
    const totalVisibleCount = this.#filterOptions(
      options,
      query,
      showSelectedOnly,
    );

    const visibleGroups = new Set();
    for (const option of options) {
      if (!option.hidden) {
        visibleGroups.add(this.#itemsByElement.get(option)?.group);
      }
    }
    for (const group of this.#groups) {
      group.labelElement.hidden = !visibleGroups.has(group);
    }

    if (totalVisibleCount === 0) {
      listbox.appendChild(this.#createNoResultsElement());
    }

    const visibleOptions = this.#getVisibleOptions();
    const current = visibleOptions.includes(focusedOption)
      ? focusedOption
      : null;
    this.#updateTabStop(current);
    if (hadListboxFocus && !current) this.#focusInitialOption();

    this.#scheduleSearchResultsAnnounce(totalVisibleCount);
  }

  #filterOptions(options, query, showSelectedOnly) {
    let visibleCount = 0;

    for (const opt of options) {
      const item = this.#itemsByElement.get(opt);
      if (!item) continue;

      if (matchesOption(item, query, showSelectedOnly)) {
        opt.removeAttribute("hidden");
        this.#highlightMatch(opt, item.label, query);
        visibleCount++;
      } else {
        opt.setAttribute("hidden", "");
      }
    }

    return visibleCount;
  }

  #scheduleSearchResultsAnnounce(count) {
    clearTimeout(this.#announceTimer);
    this.#announceTimer = window.setTimeout(() => {
      const announcer = this.#searchResultsAnnouncer;
      if (!announcer) return;
      const template = this.#getMessage("announce", "searchResults");
      announcer.textContent = "";
      this.#announceTimer = window.setTimeout(() => {
        announcer.textContent = template.replace(/\{count\}/g, String(count));
        this.#announceTimer = window.setTimeout(() => {
          announcer.textContent = "";
        }, 1000);
      }, 50);
    }, 300);
  }

  #highlightMatch(optionEl, label, query) {
    const labelEl = optionEl.querySelector(
      ".dads-combobox-select__option-label",
    );
    if (!labelEl) return;

    const index = query ? label.toLowerCase().indexOf(query) : -1;
    if (index === -1) {
      labelEl.textContent = label;
      return;
    }

    const fragment = document.createDocumentFragment();
    fragment.append(
      label.slice(0, index),
      Object.assign(document.createElement("mark"), {
        textContent: label.slice(index, index + query.length),
      }),
      label.slice(index + query.length),
    );
    labelEl.replaceChildren(fragment);
  }

  #createNoResultsElement() {
    const noResults = document.createElement("div");
    noResults.id = `${this.#idPrefix}-no-results`;
    noResults.className = "dads-combobox-select__no-results";
    noResults.setAttribute("role", "option");
    noResults.tabIndex = -1;
    noResults.setAttribute("aria-disabled", "true");
    noResults.textContent = this.#getMessage("label", "noResults");
    return noResults;
  }

  /* --- Option Focus Management (roving tabindex) --- */

  #focusOption(option) {
    option.focus({ preventScroll: true });
    this.#scrollOptionIntoView(option);
  }

  #updateTabStop(option = null) {
    const initial =
      option ?? this.#getInitialActiveOption(this.#getVisibleOptions());
    for (const opt of this.#listbox.querySelectorAll('[role="option"]')) {
      opt.tabIndex = opt === initial ? 0 : -1;
    }
    // Keep an empty listbox reachable until the no-results option is rendered.
    this.#listbox.tabIndex = initial ? -1 : 0;
  }

  #getInitialActiveOption(visibleOptions) {
    const selected = visibleOptions.find(
      (opt) => opt.getAttribute("aria-selected") === "true",
    );
    if (selected) return selected;
    return visibleOptions[0];
  }

  #scrollOptionIntoView(option) {
    option.scrollIntoView({ block: "nearest" });
  }

  #scrollToInitialSelection() {
    const visibleOptions = this.#getVisibleOptions();
    if (visibleOptions.length === 0) return;
    const initial = this.#getInitialActiveOption(visibleOptions);
    this.#scrollOptionIntoView(initial);
  }

  /* --- Trigger Content Update --- */

  #updateTriggerContent() {
    const trigger = this.#trigger;
    const existingLabel = trigger.querySelector(
      ".dads-combobox-select__trigger-label",
    );
    const existingChips = trigger.querySelector(
      ".dads-combobox-select__trigger-chips",
    );
    if (existingLabel) existingLabel.remove();
    if (existingChips) existingChips.remove();

    const selectedItems = this.#selectedItems;

    if (selectedItems.length === 0) {
      const label = document.createElement("span");
      label.className = "dads-combobox-select__trigger-label";
      label.setAttribute("data-placeholder", "");
      label.textContent =
        this.dataset.labelPlaceholder ||
        this.#placeholderLabel ||
        this.#getMessage("label", "placeholder");
      trigger.appendChild(label);
    } else {
      const chips = document.createElement("span");
      chips.className = "dads-combobox-select__trigger-chips";
      for (const item of selectedItems) {
        const chip = document.createElement("span");
        chip.textContent = item.label;
        chips.appendChild(document.createTextNode(" "));
        chips.appendChild(chip);
      }
      trigger.appendChild(chips);
    }
  }

  /* --- Sync --- */

  #syncFormValue() {
    if (!this.#internals) return;

    const selectedItems = this.#selectedItems;

    if (this.#multiple) {
      const formData = new FormData();
      const name = this.name;
      if (name) {
        for (const item of selectedItems) {
          formData.append(name, item.value);
        }
      }
      this.#internals.setFormValue(formData);
    } else {
      const value = selectedItems.length > 0 ? selectedItems[0].value : "";
      this.#internals.setFormValue(value);
    }

    this.#updateValidity();
  }

  #updateValidity() {
    if (!this.#internals) return;

    if (!this.required) {
      this.#internals.setValidity({});
      return;
    }

    const hasSelection = this.#items.some((i) => i.selected);
    if (hasSelection) {
      this.#internals.setValidity({});
    } else {
      this.#internals.setValidity(
        { valueMissing: true },
        this.#getMessage("error", "valueMissing"),
        this.#trigger,
      );
    }
  }

  #setOptionSelectionState(optionEl, selected) {
    optionEl.setAttribute("aria-selected", String(selected));
    // Keep the state in the accessible name too, accepting duplicate announcements.
    const checkState = optionEl.querySelector('[data-slot="checkState"]');
    if (checkState) {
      checkState.textContent = selected
        ? this.#getMessage("label", this.#multiple ? "checked" : "selected")
        : "";
    }
  }

  #syncOptionElements() {
    for (const opt of this.#listbox.querySelectorAll('[role="option"]')) {
      const item = this.#itemsByElement.get(opt);
      if (!item) continue;
      this.#setOptionSelectionState(opt, item.selected);
    }
  }

  /* --- Visible Options Helper --- */

  #getVisibleOptions() {
    return Array.from(
      this.#listbox.querySelectorAll('[role="option"]:not([hidden])'),
    );
  }

  /* --- Message Helper --- */

  #getMessage(category, key) {
    const datasetKey = `${category}${key.charAt(0).toUpperCase()}${key.slice(1)}`;
    const dataValue = this.dataset[datasetKey];
    if (dataValue) return dataValue;
    return ComboboxSelect.#MESSAGES[category]?.[key] || "";
  }

  /* --- DOM Getters --- */

  get #trigger() {
    return this.querySelector("[data-js-trigger]");
  }

  get #picker() {
    return this.querySelector("[data-js-picker]");
  }

  get #searchInput() {
    return this.querySelector("[data-js-search-input]");
  }

  get #listbox() {
    return this.querySelector("[data-js-listbox]");
  }

  get #clearButton() {
    return this.querySelector("[data-js-clear-button]");
  }

  get #sortButton() {
    return this.querySelector("[data-js-sort-button]");
  }

  get #selectionFilterCheckbox() {
    return this.querySelector("[data-js-selection-filter]");
  }

  get #searchResultsAnnouncer() {
    return this.querySelector("[data-js-search-results-announcer]");
  }

  get #selectedItems() {
    return this.#items.filter((i) => i.selected);
  }

  get name() {
    return this.getAttribute("name") || "";
  }

  set name(value) {
    this.setAttribute("name", value);
  }

  get required() {
    return this.hasAttribute("required");
  }

  set required(value) {
    this.toggleAttribute("required", Boolean(value));
  }

  get #isOpen() {
    return this.#picker?.matches(":popover-open");
  }
}

customElements.define("dads-combobox-select", ComboboxSelect);

/** DOMに依存しない検索・選択済みフィルターの判定。 */
export function matchesOption(item, query, showSelectedOnly) {
  const normalizedQuery = query.trim().toLowerCase();
  return (
    (!normalizedQuery ||
      item.label.toLowerCase().includes(normalizedQuery) ||
      (item.sortKey || "").toLowerCase().includes(normalizedQuery)) &&
    (!showSelectedOnly || item.selected)
  );
}

/** 元の項目の同一性とグループ順を保ち、入力配列を変更せず並び替える。 */
export function sortOptions(items, originalItems, direction) {
  if (direction === "none") {
    const order = new Map(originalItems.map((item, index) => [item, index]));
    return [...items].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  }

  const collator = new Intl.Collator("ja", {
    sensitivity: "base",
    numeric: true,
  });
  const sign = direction === "asc" ? 1 : -1;
  const compare = (a, b) =>
    sign * collator.compare(a.sortKey || a.label, b.sortKey || b.label);
  const groups = [...new Set(originalItems.map((item) => item.group))].filter(
    Boolean,
  );
  return [
    ...items.filter((item) => !item.group).sort(compare),
    ...groups.flatMap((group) =>
      items.filter((item) => item.group === group).sort(compare),
    ),
  ];
}

/** 下側を優先し、最低高さを確保できなければ空きの大きい側を使う。 */
export function getPickerPlacement(spaceBelow, spaceAbove, minHeight) {
  const fitsBelow = spaceBelow >= minHeight;
  const fitsAbove = spaceAbove >= minHeight;
  return fitsBelow || (!fitsAbove && spaceBelow >= spaceAbove)
    ? "bottom"
    : "top";
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max));
}
