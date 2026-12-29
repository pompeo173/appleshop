"use strict";

(() => {
  let sessionSecret = null;
  let sessionExpires = 0;

  window.isAdminLoggedIn = () => Boolean(sessionSecret && Date.now() < sessionExpires);

  window.initAdminPanel = (onCatalogUpdated) => {
    const modal = document.querySelector("[data-admin-modal]");
    const backdrop = document.querySelector("[data-admin-backdrop]");
    const loginForm = document.querySelector("[data-admin-login-form]");
    const mount = document.querySelector("[data-admin-mount]");
    const tpl = document.querySelector("[data-admin-template]");
    const logoutBtn = document.querySelector("[data-admin-logout]");
    const errorEl = document.querySelector("[data-admin-error]");
    const passInput = document.querySelector("[data-admin-pass]");

    if (!modal || !loginForm || !mount || !tpl) return;

    let pendingPhoto = "";
    let editPhotoData = null;
    let clickCount = 0;
    let clickTimer = null;
    let keyBuffer = "";

    const sha256Hex = async (str) => {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    };

    const sanitize = (str, max = 80) => String(str || "").replace(/[<>]/g, "").trim().slice(0, max);

    const compressImage = (file, maxDim, quality) => new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const cvs = document.createElement("canvas");
          cvs.width = Math.round(img.width * scale);
          cvs.height = Math.round(img.height * scale);
          cvs.getContext("2d").drawImage(img, 0, 0, cvs.width, cvs.height);
          resolve(cvs.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => resolve("");
        img.src = e.target.result;
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });

    const destroyWorkspace = () => {
      sessionSecret = null;
      sessionExpires = 0;
      document.querySelector("[data-edit-modal]")?.remove();
      document.querySelector("[data-edit-backdrop]")?.remove();
      mount.replaceChildren();
      loginForm.hidden = false;
      logoutBtn.hidden = true;
    };

    const openModal = () => {
      modal.hidden = false;
      backdrop.hidden = false;
      if (!window.isAdminLoggedIn()) destroyWorkspace();
    };

    const closeModal = () => {
      modal.hidden = true;
      backdrop.hidden = true;
    };

    document.querySelector("[data-secret-logo]")?.addEventListener("click", (e) => {
      e.preventDefault();
      clickCount += 1;
      clearTimeout(clickTimer);
      clickTimer = setTimeout(() => { clickCount = 0; }, 3000);
      if (clickCount >= 7) { clickCount = 0; openModal(); }
    });

    document.addEventListener("keydown", (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (e.key.length === 1) {
        keyBuffer = (keyBuffer + e.key.toLowerCase()).slice(-10);
        if (keyBuffer.endsWith("pompeo")) { keyBuffer = ""; openModal(); }
      }
    });

    document.querySelector("[data-close-admin]")?.addEventListener("click", closeModal);
    backdrop?.addEventListener("click", closeModal);
    logoutBtn?.addEventListener("click", () => {
      destroyWorkspace();
      onCatalogUpdated();
    });
    const mountWorkspace = () => {
      mount.replaceChildren(tpl.content.cloneNode(true));
      loginForm.hidden = true;
      logoutBtn.hidden = false;

      const editModal = mount.querySelector("[data-edit-modal]");
      const editBackdrop = mount.querySelector("[data-edit-backdrop]");
      const editForm = mount.querySelector("[data-edit-form]");
      const editPreview = mount.querySelector("[data-edit-preview]");
      const editClearPhotoBtn = mount.querySelector("[data-edit-clear-photo]");

      const closeEditor = () => {
        if (editModal) editModal.hidden = true;
        if (editBackdrop) editBackdrop.hidden = true;
        editPhotoData = null;
      };

      mount.querySelectorAll("[data-close-edit]").forEach((b) => b.addEventListener("click", closeEditor));
      editBackdrop?.addEventListener("click", closeEditor);

      window.openProductEditor = (item) => {
        if (!window.isAdminLoggedIn() || !editForm) return;
        editForm.elements.id.value = item.id;
        editForm.elements.section.value = item.section || "new";
        editForm.elements.title.value = item.title || "";
        editForm.elements.spec.value = item.spec || "";
        editForm.elements.price.value = String(item.price || 0);
        editForm.elements.inStock.value = String(Boolean(item.inStock));
        editForm.elements.description.value = item.description || "";
        editForm.elements.features.value = Array.isArray(item.features) ? item.features.join("\n") : (item.features || "");
        editPhotoData = item.photo || "";

        if (editPhotoData) {
          editPreview.src = editPhotoData;
          editPreview.hidden = false;
          editClearPhotoBtn.hidden = false;
        } else {
          editPreview.hidden = true;
          editClearPhotoBtn.hidden = true;
        }
        document.body.append(editBackdrop, editModal);
        editModal.hidden = false;
        editBackdrop.hidden = false;
      };

      mount.querySelector("[data-edit-photo]")?.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file || !window.isAdminLoggedIn()) return;
        const compressed = await compressImage(file, 600, 0.78);
        if (compressed) {
          editPhotoData = compressed;
          editPreview.src = compressed;
          editPreview.hidden = false;
          editClearPhotoBtn.hidden = false;
        }
      });

      editClearPhotoBtn?.addEventListener("click", () => {
        if (!window.isAdminLoggedIn()) return;
        editPhotoData = "";
        editPreview.hidden = true;
        editClearPhotoBtn.hidden = true;
      });

      editForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!window.isAdminLoggedIn()) { destroyWorkspace(); return; }
        const fd = new FormData(editForm);
        const items = window.loadShopCatalog();
        const target = items.find((x) => x.id === fd.get("id"));
        if (target) {
          target.section = sanitize(fd.get("section"), 20);
          target.title = sanitize(fd.get("title"), 80);
          target.spec = sanitize(fd.get("spec"), 80);
          target.price = Math.max(0, Math.min(999999, Number(fd.get("price")) || 0));
          target.inStock = fd.get("inStock") === "true";
          target.description = sanitize(fd.get("description"), 350);
          target.features = sanitize(fd.get("features"), 500).split("\n").map((s) => s.trim()).filter(Boolean);
          target.photo = editPhotoData || "";
          window.saveShopCatalog(items);
        }
        closeEditor();
        renderWorkspace();
        onCatalogUpdated();
      });
      const photoInput = mount.querySelector("[data-product-photo]");
      const photoPreview = mount.querySelector("[data-photo-preview]");
      const photoStatus = mount.querySelector("[data-photo-status]");

      photoInput?.addEventListener("change", async () => {
        const file = photoInput.files?.[0];
        if (!file || !window.isAdminLoggedIn()) return;
        pendingPhoto = await compressImage(file, 600, 0.78);
        if (pendingPhoto) {
          photoPreview.src = pendingPhoto;
          photoPreview.hidden = false;
          photoStatus.textContent = "Фото сжато и готово к публикации";
        }
      });

      mount.querySelector("[data-hero-bg-upload]")?.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file || !window.isAdminLoggedIn()) return;
        const bgData = await compressImage(file, 1400, 0.75);
        if (bgData) {
          localStorage.setItem("appleshop_hero_bg", bgData);
          const layer = document.querySelector("[data-hero-bg-layer]");
          if (layer) layer.style.backgroundImage = `url(${bgData})`;
        }
      });

      const addForm = mount.querySelector("[data-admin-add-form]");
      addForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!window.isAdminLoggedIn()) { destroyWorkspace(); return; }
        const fd = new FormData(addForm);
        const items = window.loadShopCatalog();
        items.unshift({
          id: "custom-" + Date.now(),
          section: sanitize(fd.get("section"), 20),
          category: sanitize(fd.get("category"), 20),
          title: sanitize(fd.get("title"), 80),
          spec: sanitize(fd.get("spec"), 80),
          price: Math.max(0, Math.min(999999, Number(fd.get("price")) || 0)),
          inStock: fd.get("inStock") === "true",
          photo: pendingPhoto || ""
        });
        window.saveShopCatalog(items);
        pendingPhoto = "";
        addForm.reset();
        photoPreview.hidden = true;
        photoStatus.textContent = "Фото не выбрано (будет стильная иконка)";
        renderWorkspace();
        onCatalogUpdated();
      });

      mount.querySelector("[data-apply-bulk]")?.addEventListener("click", () => {
        if (!window.isAdminLoggedIn()) { destroyWorkspace(); return; }
        const sec = mount.querySelector("[data-bulk-section]").value;
        const val = Number(mount.querySelector("[data-bulk-val]").value);
        const type = mount.querySelector("[data-bulk-type]").value;
        if (!val) return;
        const items = window.loadShopCatalog().map((it) => {
          if (!it.price || (sec !== "all" && it.section !== sec)) return it;
          const next = type === "percent" ? Math.round((it.price * (1 + val / 100)) / 100) * 100 : it.price + val;
          return { ...it, price: Math.max(100, next) };
        });
        window.saveShopCatalog(items);
        renderWorkspace();
        onCatalogUpdated();
      });

      mount.querySelector("[data-export-json]")?.addEventListener("click", () => {
        if (!window.isAdminLoggedIn()) return;
        const blob = new Blob([JSON.stringify(window.loadShopCatalog(), null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "appleshop43-price-2026.json";
        a.click();
      });
      mount.querySelector("[data-import-json]")?.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file || !window.isAdminLoggedIn()) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            const data = JSON.parse(ev.target.result);
            if (Array.isArray(data) && data.length > 0) {
              window.saveShopCatalog(data);
              renderWorkspace();
              onCatalogUpdated();
            }
          } catch (err) { alert("Ошибка чтения JSON-файла"); }
        };
        reader.readAsText(file);
      });

      mount.querySelector("[data-reset-catalog]")?.addEventListener("click", () => {
        if (!window.isAdminLoggedIn() || !confirm("Вернуть базовый прайс от 14.12.2026?")) return;
        localStorage.removeItem("appleshop_catalog_v1");
        localStorage.removeItem("appleshop_hero_bg");
        renderWorkspace();
        onCatalogUpdated();
      });

      const filterInput = mount.querySelector("[data-admin-filter]");
      filterInput?.addEventListener("input", () => renderWorkspace());

      function renderWorkspace() {
        if (!window.isAdminLoggedIn()) { destroyWorkspace(); return; }
        const items = window.loadShopCatalog();
        const q = (filterInput?.value || "").toLowerCase().trim();
        const inStockCount = items.filter((i) => i.inStock).length;
        const usedCount = items.filter((i) => i.section === "used").length;

        const statsEl = mount.querySelector("[data-admin-stats]");
        if (statsEl) {
          statsEl.innerHTML = `
            <div class="stat-chip">Всего позиций<strong>${items.length}</strong></div>
            <div class="stat-chip">В наличии ●<strong>${inStockCount}</strong></div>
            <div class="stat-chip">На заказ ○<strong>${items.length - inStockCount}</strong></div>
            <div class="stat-chip">Б/У техника<strong>${usedCount}</strong></div>
          `;
        }

        const filtered = q ? items.filter((i) => `${i.title} ${i.spec}`.toLowerCase().includes(q)) : items;
        mount.querySelector("[data-admin-count]").textContent = String(filtered.length);

        const listEl = mount.querySelector("[data-admin-items]");
        listEl.replaceChildren();

        filtered.forEach((item) => {
          const row = document.createElement("div");
          row.className = "admin-row";

          const info = document.createElement("div");
          const strong = document.createElement("strong");
          strong.textContent = item.title;
          const small = document.createElement("div");
          small.style.color = "#66666e";
          small.textContent = `${item.spec} [${item.section}]`;
          info.append(strong, small);

          const stockBtn = document.createElement("button");
          stockBtn.type = "button";
          stockBtn.className = "btn-ghost";
          stockBtn.textContent = item.inStock ? "● В наличии" : "○ На заказ";
          stockBtn.addEventListener("click", () => {
            if (!window.isAdminLoggedIn()) return;
            const all = window.loadShopCatalog();
            const target = all.find((x) => x.id === item.id);
            if (target) { target.inStock = !target.inStock; window.saveShopCatalog(all); renderWorkspace(); onCatalogUpdated(); }
          });

          const priceInput = document.createElement("input");
          priceInput.type = "number";
          priceInput.className = "price-inline";
          priceInput.value = String(item.price || 0);
          priceInput.addEventListener("change", () => {
            if (!window.isAdminLoggedIn()) return;
            const all = window.loadShopCatalog();
            const target = all.find((x) => x.id === item.id);
            if (target) { target.price = Math.max(0, Number(priceInput.value) || 0); window.saveShopCatalog(all); onCatalogUpdated(); }
          });

          const actions = document.createElement("div");
          actions.style.display = "flex";
          actions.style.gap = "6px";

          const editBtn = document.createElement("button");
          editBtn.type = "button";
          editBtn.className = "btn-ghost";
          editBtn.textContent = "✎";
          editBtn.addEventListener("click", () => window.openProductEditor(item));

          const delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.className = "btn-ghost btn-danger";
          delBtn.textContent = "✕";
          delBtn.addEventListener("click", () => {
            if (!window.isAdminLoggedIn()) return;
            const next = window.loadShopCatalog().filter((x) => x.id !== item.id);
            window.saveShopCatalog(next);
            renderWorkspace();
            onCatalogUpdated();
          });

          actions.append(editBtn, delBtn);
          row.append(info, stockBtn, priceInput, actions);
          listEl.appendChild(row);
        });
      }

      renderWorkspace();
    };

    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const lockUntil = Number(sessionStorage.getItem("appleshop_lock_until") || 0);
      if (Date.now() < lockUntil) {
        const sec = Math.ceil((lockUntil - Date.now()) / 1000);
        errorEl.textContent = `Слишком много попыток. Повторите через ${sec} сек.`;
        errorEl.hidden = false;
        return;
      }

      const hash = await sha256Hex(passInput.value);
      const expectedHash = await sha256Hex(atob("cG9tcGVvMjAyNg=="));
      if (hash === expectedHash) {
        sessionSecret = crypto.getRandomValues(new Uint32Array(4)).join("-");
        sessionExpires = Date.now() + 10 * 60 * 1000;
        sessionStorage.removeItem("appleshop_fails");
        passInput.value = "";
        errorEl.hidden = true;
        mountWorkspace();
        onCatalogUpdated();
      } else {
        const fails = Number(sessionStorage.getItem("appleshop_fails") || 0) + 1;
        sessionStorage.setItem("appleshop_fails", String(fails));
        if (fails >= 3) {
          sessionStorage.setItem("appleshop_lock_until", String(Date.now() + 60000));
          sessionStorage.removeItem("appleshop_fails");
          errorEl.textContent = "Доступ заблокирован на 60 секунд.";
        } else {
          errorEl.textContent = `Неверный пароль. Осталось попыток: ${3 - fails}`;
        }
        errorEl.hidden = false;
      }
    });
  };
})();