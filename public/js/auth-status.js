(() => {
  const loginLinks = Array.from(document.querySelectorAll(".js-login-link"));
  const profileLinks = Array.from(document.querySelectorAll(".js-profile-link"));
  const loginWrappers = Array.from(document.querySelectorAll("[data-login-wrapper]"));
  const profileWrappers = Array.from(document.querySelectorAll("[data-profile-wrapper]"));
  const profileMenus = Array.from(document.querySelectorAll(".profile-menu"));
  const profileToggles = Array.from(document.querySelectorAll(".js-profile-toggle"));
  const profileNameEls = Array.from(document.querySelectorAll("[data-profile-name]"));
  const profileEmailEls = Array.from(document.querySelectorAll("[data-profile-email]"));
  const cartCountEls = Array.from(document.querySelectorAll("[data-profile-cart-count]"));
  const cartTotalEls = Array.from(document.querySelectorAll("[data-profile-cart-total]"));

  if (!loginLinks.length && !profileWrappers.length) return;

  const formatCurrency = (valor) => {
    const num = Number(valor);
    return Number.isFinite(num)
      ? num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      : "R$ 0,00";
  };

  const closeMenus = () => {
    profileMenus.forEach(menu => {
      menu.classList.remove("is-open");
      const toggle = menu.querySelector(".js-profile-toggle");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    });
  };

  document.addEventListener("click", (evt) => {
    if (!profileMenus.length) return;
    const inside = profileMenus.some(menu => menu.contains(evt.target));
    if (!inside) closeMenus();
  });

  document.addEventListener("keydown", (evt) => {
    if (evt.key === "Escape") closeMenus();
  });

  profileToggles.forEach(btn => {
    btn.addEventListener("click", (evt) => {
      evt.preventDefault();
      const menu = btn.closest(".profile-menu");
      if (!menu) return;
      const isOpen = menu.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
      if (isOpen) {
        profileMenus.forEach(other => {
          if (other !== menu) other.classList.remove("is-open");
          const toggle = other.querySelector(".js-profile-toggle");
          if (other !== menu && toggle) toggle.setAttribute("aria-expanded", "false");
        });
      }
    });
  });

  const obterQuantidade = (dados = {}) => {
    if (typeof dados.quantidade === "number" && Number.isFinite(dados.quantidade)) {
      return dados.quantidade;
    }
    if (Array.isArray(dados.itens)) {
      return dados.itens.reduce((total, item) => total + (Number(item?.quantidade) || 0), 0);
    }
    return 0;
  };

  const obterTotal = (dados = {}) => {
    if (typeof dados.total === "number" && Number.isFinite(dados.total)) {
      return dados.total;
    }
    if (Array.isArray(dados.itens)) {
      return dados.itens.reduce((total, item) => total + (Number(item?.preco) || 0) * (Number(item?.quantidade) || 1), 0);
    }
    return 0;
  };

  const atualizarCarrinho = (dados = {}) => {
    const quantidade = obterQuantidade(dados);
    const total = obterTotal(dados);
    cartCountEls.forEach(el => el.textContent = quantidade);
    cartTotalEls.forEach(el => el.textContent = formatCurrency(total));
  };

  const mostrarLogin = () => {
    closeMenus();
    loginWrappers.forEach(el => el.style.display = "");
    loginLinks.forEach(el => el.style.display = "");
    profileLinks.forEach(el => el.style.display = "none");
    profileWrappers.forEach(el => el.style.display = "none");
    profileNameEls.forEach(el => el.textContent = "Minha conta");
    profileEmailEls.forEach(el => { el.textContent = ""; el.style.display = "none"; });
    atualizarCarrinho({ quantidade: 0, total: 0 });
  };

  const mostrarPerfil = async (usuario) => {
    loginWrappers.forEach(el => el.style.display = "none");
    loginLinks.forEach(el => el.style.display = "none");
    profileLinks.forEach(el => {
      el.style.display = "";
      if (usuario?.nome) el.setAttribute("title", `Olá, ${usuario.nome}!`);
    });
    profileWrappers.forEach(el => {
      if (el.dataset.profileWrapper === "desktop") {
        el.style.display = "flex";
      } else {
        el.style.display = "";
      }
    });

    const nome = usuario?.nome || "Minha conta";
    const email = usuario?.email;
    profileNameEls.forEach(el => el.textContent = nome);
    profileEmailEls.forEach(el => {
      if (email) {
        el.textContent = email;
        el.style.display = "block";
      } else {
        el.textContent = "";
        el.style.display = "none";
      }
    });

    try {
      if (cartCountEls.length || cartTotalEls.length) {
        const res = await fetch("/api/carrinho", { headers: { "Accept": "application/json" } });
        if (!res.ok) throw new Error("Falha ao carregar carrinho");
        const carrinho = await res.json();
        const itens = Array.isArray(carrinho?.itens) ? carrinho.itens : [];
        const total = typeof carrinho?.total === "number" ? carrinho.total : obterTotal({ itens });
        atualizarCarrinho({ itens, total });
      }
    } catch (err) {
      console.warn("Não foi possível carregar o carrinho:", err);
      atualizarCarrinho({ quantidade: 0, total: 0 });
    }
  };

  const carregar = async () => {
    try {
      const res = await fetch("/api/me", { headers: { "Accept": "application/json" } });
      if (!res.ok) {
        mostrarLogin();
        return;
      }
      const dados = await res.json();
      if (dados && !dados.erro) {
        await mostrarPerfil(dados);
        return;
      }
      mostrarLogin();
    } catch (err) {
      console.warn("Não foi possível verificar sessão do usuário:", err);
      mostrarLogin();
    }
  };

  window.addEventListener("pageshow", (evt) => {
    if (evt?.persisted) {
      carregar();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      carregar();
    }
  });

  window.addEventListener("cart:updated", (evt) => {
    if (evt?.detail) {
      atualizarCarrinho(evt.detail);
    } else {
      carregar();
    }
  });

  carregar();
})();
