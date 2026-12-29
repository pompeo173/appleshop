"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const formatPrice = (p) => (p > 0 ? `${p.toLocaleString("ru-RU")} ₽` : "Цена по запросу");

  const COLOR_HEX = {
    black: "#1d1d20",
    white: "#f3f4f6",
    blue: "#6991cc",
    red: "#b91c1c",
    gold: "#d6b877",
    green: "#3f6b4e",
    purple: "#6b5b8c"
  };

  const CAT_ICON = {
    iphone: "📱",
    watch: "⌚",
    ipad: "📋",
    mac: "💻",
    airpods: "🎧",
    gear: ""
  };

  const SECTION_NAME = {
    new: "Новая техника",
    used: "Б/У · Проверено",
    exchange: "Обменка Apple",
    accessories: "Аксессуар"
  };

  const DEFAULT_SPECS = {
    iphone: [
      "Оригинальное устройство Apple с проверкой по серийному номеру",
      "Дисплей: Super Retina XDR OLED",
      "Гарантия: 1 год от магазина ЭплШоп43",
      "Самовывоз: Киров, ТРК ДжемСити, ул. Горького, 5а, 1 этаж"
    ],
    watch: [
      "Оригинальные смарт-часы Apple Watch",
      "Защита от воды WR50 и мониторинг здоровья",
      "Гарантия: 1 год от магазина ЭплШоп43",
      "Самовывоз: Киров, ТРК ДжемСити, ул. Горького, 5а, 1 этаж"
    ],
    ipad: [
      "Оригинальный планшет Apple iPad (Wi-Fi)",
      "Дисплей Liquid Retina с поддержкой Apple Pencil",
      "Гарантия: 1 год от магазина ЭплШоп43",
      "Самовывоз: Киров, ТРК ДжемСити, ул. Горького, 5а, 1 этаж"
    ],
    mac: [
      "Оригинальный ноутбук Apple MacBook",
      "Тихая автономная работа и дисплей Retina",
      "Гарантия: 1 год от магазина ЭплШоп43",
      "Самовывоз: Киров, ТРК ДжемСити, ул. Горького, 5а, 1 этаж"
    ],
    airpods: [
      "Оригинальные беспроводные наушники Apple",
      "Мгновенное подключение к iPhone, iPad и Mac",
      "Проверка серийного номера на сайте Apple до оплаты",
      "Самовывоз: Киров, ТРК ДжемСити, ул. Горького, 5а, 1 этаж"
    ],
    gear: [
      "Оригинальный аксессуар Apple в запечатанной упаковке",
      "Самовывоз: Киров, ТРК ДжемСити, ул. Горького, 5а, 1 этаж"
    ]
  };

  let catalog = window.loadShopCatalog();
  let activeSection = "all";
  let activeCat = "all";
  let onlyStock = false;
  let searchQuery = "";
  let cart = [];
  let deliveryMethod = "Самовывоз (ТРК ДжемСити, 1 этаж)";

  let cfgState = {
    model: "iPhone 18 Pro Max",
    colorKey: "black",
    storage: "256GB",
    sim: "eSim"
  };

  const savedBg = localStorage.getItem("appleshop_hero_bg");
  if (savedBg) {
    const bgLayer = document.querySelector("[data-hero-bg-layer]");
    if (bgLayer) bgLayer.style.backgroundImage = `url(${savedBg})`;
  }
  const syncConfigurator = () => {
    const modelItems = catalog.filter((i) => i.model === cfgState.model && i.colorKey);
    if (!modelItems.length) return;

    const colors = [];
    modelItems.forEach((it) => {
      if (!colors.some((c) => c.key === it.colorKey)) {
        colors.push({ key: it.colorKey, name: it.colorName || it.colorKey });
      }
    });
    if (!colors.some((c) => c.key === cfgState.colorKey)) cfgState.colorKey = colors[0].key;

    const storages = [...new Set(modelItems.map((i) => i.storage))];
    if (!storages.includes(cfgState.storage)) cfgState.storage = storages[0];

    const sims = [...new Set(modelItems.map((i) => i.sim))];
    if (!sims.includes(cfgState.sim)) cfgState.sim = sims[0];

    const match = modelItems.find(
      (i) => i.colorKey === cfgState.colorKey && i.storage === cfgState.storage && i.sim === cfgState.sim
    ) || modelItems[0];

    document.querySelector("[data-cfg-model-title]").textContent = cfgState.model;
    document.querySelector("[data-cfg-color-name]").textContent = match.colorName || cfgState.colorKey;
    document.querySelector("[data-cfg-spec-caption]").textContent = `${match.storage} · ${match.colorName} · ${match.sim}`;
    document.querySelector("[data-cfg-price]").textContent = formatPrice(match.price);

    const mockup = document.querySelector("[data-cfg-mockup]");
    if (mockup) {
      mockup.dataset.phoneColor = cfgState.colorKey;
      mockup.dataset.phoneBody = cfgState.model === "iPhone Air" ? "air" : (cfgState.model === "iPhone 17" ? "base" : "pro");
    }

    const stockTag = document.querySelector("[data-cfg-stock]");
    stockTag.textContent = match.inStock ? "● В наличии" : "○ На заказ 1–4 дня";
    stockTag.classList.toggle("is-order", !match.inStock);

    const colorsBox = document.querySelector("[data-cfg-colors]");
    colorsBox.replaceChildren();
    colors.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch-btn" + (c.key === cfgState.colorKey ? " is-active" : "");
      btn.style.background = COLOR_HEX[c.key] || "#71717a";
      btn.title = c.name;
      btn.addEventListener("click", () => { cfgState.colorKey = c.key; syncConfigurator(); });
      colorsBox.appendChild(btn);
    });

    const renderPills = (selector, list, activeVal, key) => {
      const box = document.querySelector(selector);
      box.replaceChildren();
      list.forEach((val) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "seg-btn" + (val === activeVal ? " is-active" : "");
        btn.textContent = val;
        btn.addEventListener("click", () => { cfgState[key] = val; syncConfigurator(); });
        box.appendChild(btn);
      });
    };

    renderPills("[data-cfg-storages]", storages, cfgState.storage, "storage");
    renderPills("[data-cfg-sims]", sims, cfgState.sim, "sim");

    const addBtn = document.querySelector("[data-cfg-add]");
    addBtn.onclick = () => addToCart(match);
  };

  document.querySelectorAll("[data-cfg-models] .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-cfg-models] .seg-btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      cfgState.model = btn.dataset.model;
      syncConfigurator();
    });
  });

  // Модальное окно просмотра товара
  const pmModal = document.querySelector("[data-product-modal]");
  const pmBackdrop = document.querySelector("[data-product-backdrop]");
  const closeProductModal = () => {
    if (pmModal) pmModal.hidden = true;
    if (pmBackdrop) pmBackdrop.hidden = true;
  };
  document.querySelector("[data-close-product]")?.addEventListener("click", closeProductModal);
  pmBackdrop?.addEventListener("click", closeProductModal);

  const openProductModal = (item) => {
    if (!pmModal) return;
    document.querySelector("[data-pm-section]").textContent = SECTION_NAME[item.section] || "Apple";
    const stockEl = document.querySelector("[data-pm-stock]");
    stockEl.textContent = item.inStock ? "● В наличии в ТРК ДжемСити" : "○ На заказ (1–4 дня)";
    stockEl.classList.toggle("is-order", !item.inStock);

    document.querySelector("[data-pm-title]").textContent = item.title;
    document.querySelector("[data-pm-spec]").textContent = item.spec;
    document.querySelector("[data-pm-desc]").textContent = item.description || "Оригинальная техника Apple в магазине ЭплШоп43 (Киров, ТРК ДжемСити, ул. Горького, 5а, 1 этаж). Полная проверка устройства по серийному номеру до оплаты.";
    document.querySelector("[data-pm-price]").textContent = formatPrice(item.price);

    const mediaBox = document.querySelector("[data-pm-media]");
    mediaBox.replaceChildren();
    if (item.photo) {
      const img = document.createElement("img");
      img.src = item.photo;
      img.alt = item.title;
      mediaBox.appendChild(img);
    } else {
      const ph = document.createElement("span");
      ph.className = "card-placeholder";
      ph.textContent = CAT_ICON[item.category] || "";
      mediaBox.appendChild(ph);
    }

    const specsList = document.querySelector("[data-pm-specs-list]");
    specsList.replaceChildren();
    const lines = Array.isArray(item.features) && item.features.length ? item.features : (DEFAULT_SPECS[item.category] || DEFAULT_SPECS.iphone);
    lines.forEach((line) => {
      const row = document.createElement("div");
      row.className = "pm-spec-row";
      const parts = line.split(":");
      if (parts.length > 1) {
        const k = document.createElement("span");
        k.textContent = parts[0].trim();
        const v = document.createElement("strong");
        v.textContent = parts.slice(1).join(":").trim();
        row.append(k, v);
      } else {
        const v = document.createElement("strong");
        v.textContent = line;
        row.appendChild(v);
      }
      specsList.appendChild(row);
    });

    const editBtn = document.querySelector("[data-pm-admin-edit]");
    const isAdmin = typeof window.isAdminLoggedIn === "function" && window.isAdminLoggedIn();
    editBtn.hidden = !isAdmin;
    editBtn.onclick = () => { closeProductModal(); window.openProductEditor(item); };

    document.querySelector("[data-pm-add]").onclick = () => { closeProductModal(); addToCart(item); };
    pmModal.hidden = false;
    pmBackdrop.hidden = false;
  };
  const renderCatalog = () => {
    const grid = document.querySelector("[data-catalog-grid]");
    const countEl = document.querySelector("[data-results-count]");
    if (!grid) return;

    const isAdmin = typeof window.isAdminLoggedIn === "function" && window.isAdminLoggedIn();

    const filtered = catalog.filter((item) => {
      if (activeSection !== "all" && item.section !== activeSection) return false;
      if (activeCat !== "all" && item.category !== activeCat) return false;
      if (onlyStock && !item.inStock) return false;
      if (searchQuery) {
        const hay = `${item.title} ${item.spec}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

    countEl.textContent = `Найдено позиций: ${filtered.length}`;
    grid.replaceChildren();

    filtered.forEach((item) => {
      const card = document.createElement("article");
      card.className = "product-card";
      card.addEventListener("click", () => openProductModal(item));

      const media = document.createElement("div");
      media.className = "card-media";
      if (item.photo) {
        const img = document.createElement("img");
        img.src = item.photo;
        img.alt = item.title;
        img.loading = "lazy";
        media.appendChild(img);
      } else {
        const ph = document.createElement("span");
        ph.className = "card-placeholder";
        ph.textContent = CAT_ICON[item.category] || "";
        media.appendChild(ph);
      }

      const body = document.createElement("div");
      body.className = "card-body";

      const topInfo = document.createElement("div");
      const topRow = document.createElement("div");
      topRow.className = "card-top";

      const secBadge = document.createElement("span");
      secBadge.className = "card-badge" + (item.section === "used" ? " is-used" : "");
      secBadge.textContent = SECTION_NAME[item.section] || "Apple";

      const stockTag = document.createElement("span");
      stockTag.className = "stock-tag" + (item.inStock ? "" : " is-order");
      stockTag.textContent = item.inStock ? "● В наличии" : "○ На заказ";

      topRow.append(secBadge, stockTag);

      const title = document.createElement("h3");
      title.className = "card-title";
      title.textContent = item.title;

      const spec = document.createElement("p");
      spec.className = "card-spec";
      spec.textContent = item.spec;

      topInfo.append(topRow, title, spec);

      const bottomRow = document.createElement("div");
      bottomRow.className = "card-bottom";

      const price = document.createElement("span");
      price.className = "card-price" + (item.price > 0 ? "" : " is-request");
      price.textContent = formatPrice(item.price);

      const actionsRow = document.createElement("div");
      actionsRow.className = "card-actions-row";

      if (isAdmin) {
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn-edit-card";
        editBtn.textContent = "✎";
        editBtn.title = "Редактировать карточку";
        editBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          window.openProductEditor(item);
        });
        actionsRow.appendChild(editBtn);
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-add-sm";
      btn.textContent = item.price > 0 ? "+ В заказ" : "Уточнить";
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        addToCart(item);
      });

      actionsRow.appendChild(btn);
      bottomRow.append(price, actionsRow);
      body.append(topInfo, bottomRow);
      card.append(media, body);
      grid.appendChild(card);
    });
  };

  const addToCart = (item) => {
    const existing = cart.find((c) => c.id === item.id);
    if (existing) existing.qty += 1;
    else cart.push({ ...item, qty: 1 });
    renderCart();
    openCart();
  };

  const renderCart = () => {
    const count = cart.reduce((acc, i) => acc + i.qty, 0);
    document.querySelector("[data-cart-count]").textContent = String(count);

    const list = document.querySelector("[data-cart-items]");
    list.replaceChildren();

    if (!cart.length) {
      const empty = document.createElement("p");
      empty.style.color = "#66666e";
      empty.textContent = "Корзина пока пуста. Выберите технику в конфигураторе или каталоге.";
      list.appendChild(empty);
      document.querySelector("[data-cart-total]").textContent = "0 ₽";
      return;
    }

    let total = 0;
    cart.forEach((item) => {
      total += (item.price || 0) * item.qty;
      const row = document.createElement("div");
      row.className = "cart-row";

      const left = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = `${item.title} (${item.spec})`;
      const sub = document.createElement("div");
      sub.style.fontSize = "12px";
      sub.style.color = "#66666e";
      sub.textContent = `${formatPrice(item.price)} × ${item.qty} шт.`;
      left.append(name, sub);

      const del = document.createElement("button");
      del.type = "button";
      del.className = "icon-close";
      del.textContent = "✕";
      del.addEventListener("click", () => {
        cart = cart.filter((x) => x.id !== item.id);
        renderCart();
      });

      row.append(left, del);
      list.appendChild(row);
    });

    document.querySelector("[data-cart-total]").textContent = `${total.toLocaleString("ru-RU")} ₽`;
  };

  const openCart = () => {
    document.querySelector("[data-cart-drawer]").hidden = false;
    document.querySelector("[data-cart-backdrop]").hidden = false;
  };
  const closeCart = () => {
    document.querySelector("[data-cart-drawer]").hidden = true;
    document.querySelector("[data-cart-backdrop]").hidden = true;
  };

  document.querySelector("[data-open-cart]")?.addEventListener("click", openCart);
  document.querySelector("[data-close-cart]")?.addEventListener("click", closeCart);
  document.querySelector("[data-cart-backdrop]")?.addEventListener("click", closeCart);

  document.querySelectorAll(".deliv-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".deliv-btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      deliveryMethod = btn.dataset.delivery;
    });
  });

  document.querySelector("[data-copy-order]")?.addEventListener("click", () => {
    if (!cart.length) return;
    const lines = cart.map((i, idx) => `${idx + 1}. ${i.title} (${i.spec}) — ${i.qty} шт. (${formatPrice(i.price)})`);
    const total = document.querySelector("[data-cart-total]").textContent;
    const text = `Здравствуйте! Хочу оформить заказ в ЭплШоп43:\n\n${lines.join("\n")}\n\nСпособ получения: ${deliveryMethod}\nИтого: ${total}`;
    navigator.clipboard.writeText(text).then(() => {
      const toast = document.querySelector("[data-copy-toast]");
      toast.hidden = false;
      setTimeout(() => { toast.hidden = true; }, 3000);
    });
  });

  document.querySelectorAll("[data-section-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-section-tab]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      activeSection = btn.dataset.sectionTab;
      renderCatalog();
    });
  });

  document.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-cat]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      activeCat = btn.dataset.cat;
      renderCatalog();
    });
  });

  document.querySelectorAll("[data-nav-cat]").forEach((link) => {
    link.addEventListener("click", () => {
      const cat = link.dataset.navCat;
      if (cat === "exchange") {
        activeSection = "exchange";
        activeCat = "all";
      } else {
        activeSection = "all";
        activeCat = cat;
      }
      document.querySelectorAll("[data-section-tab]").forEach((b) => b.classList.toggle("is-active", b.dataset.sectionTab === activeSection));
      document.querySelectorAll("[data-cat]").forEach((b) => b.classList.toggle("is-active", b.dataset.cat === activeCat));
      renderCatalog();
    });
  });

  document.querySelector("[data-only-stock]")?.addEventListener("change", (e) => {
    onlyStock = e.target.checked;
    renderCatalog();
  });

  document.querySelector("[data-search-input]")?.addEventListener("input", (e) => {
    searchQuery = e.target.value.toLowerCase().trim();
    renderCatalog();
  });

  window.initAdminPanel(() => {
    catalog = window.loadShopCatalog();
    syncConfigurator();
    renderCatalog();
  });

  syncConfigurator();
  renderCatalog();
  renderCart();
});