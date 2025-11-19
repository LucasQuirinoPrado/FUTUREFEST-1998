(() => {
  class AuthError extends Error {
    constructor(message = "Sessão expirada") {
      super(message);
      this.name = "AuthError";
    }
  }

  const defaultHeaders = {
    "Accept": "application/json",
    "Content-Type": "application/json"
  };

  let toastTimer;

  const ensureToastElement = () => {
    let toast = document.querySelector("[data-cart-toast]");
    if (!toast) {
      toast = document.createElement("div");
      toast.dataset.cartToast = "true";
      toast.style.position = "fixed";
      toast.style.bottom = "24px";
      toast.style.right = "24px";
      toast.style.maxWidth = "360px";
      toast.style.padding = "14px 20px";
      toast.style.borderRadius = "16px";
      toast.style.fontSize = "0.95rem";
      toast.style.fontWeight = "600";
      toast.style.boxShadow = "0 18px 38px rgba(0,0,0,0.18)";
      toast.style.color = "#0f1b1a";
      toast.style.background = "#ffffff";
      toast.style.opacity = "0";
      toast.style.transform = "translateY(12px)";
      toast.style.transition = "opacity 0.25s ease, transform 0.25s ease";
      toast.style.zIndex = "4000";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    return toast;
  };

  const showToast = (mensagem, tipo = "sucesso") => {
    const toast = ensureToastElement();
    toast.textContent = mensagem;
    toast.style.background = tipo === "erro" ? "#fdecea" : "#e6f4ea";
    toast.style.color = tipo === "erro" ? "#b3261e" : "#0f5132";
    clearTimeout(toastTimer);
    requestAnimationFrame(() => {
      toast.style.opacity = "1";
      toast.style.transform = "translateY(0)";
    });
    toastTimer = setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(12px)";
    }, 3200);
  };

  const normalizarItem = (item = {}) => {
    const preco = Number(item.preco);
    const quantidade = Number(item.quantidade);
    return {
      produtoId: item.produtoId || item.id || item._id,
      nome: item.nome || item.name || "Produto",
      preco: Number.isFinite(preco) ? preco : 0,
      quantidade: Number.isFinite(quantidade) && quantidade > 0 ? quantidade : 1,
      image: item.image || item.imagem || null
    };
  };

  const normalizarProduto = (produto = {}) => {
    const preco = Number(produto.price);
    return {
      produtoId: produto._id || produto.id || produto.produtoId,
      nome: produto.name || produto.nome || "Produto",
      preco: Number.isFinite(preco) ? preco : 0,
      image: produto.image || produto.imagem || null
    };
  };

  const calcularQuantidade = (itens = []) =>
    itens.reduce((acc, item) => acc + (Number(item.quantidade) || 0), 0);

  const calcularTotal = (itens = []) =>
    itens.reduce((acc, item) => acc + (Number(item.preco) || 0) * (Number(item.quantidade) || 1), 0);

  const fetchCarrinho = async () => {
    const resposta = await fetch("/api/carrinho", {
      method: "GET",
      headers: defaultHeaders,
      cache: "no-store"
    });
    if (resposta.status === 401) {
      throw new AuthError();
    }
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok || dados?.erro) {
      throw new Error(dados?.erro || "Não foi possível carregar o carrinho.");
    }
    const itens = Array.isArray(dados.itens) ? dados.itens.map(normalizarItem) : [];
    const total = calcularTotal(itens);
    return { itens, total };
  };

  const salvarCarrinho = async (itensNormalizados = []) => {
    const payload = {
      itens: itensNormalizados.map(item => ({
        produtoId: item.produtoId,
        nome: item.nome,
        preco: item.preco,
        quantidade: item.quantidade,
        image: item.image || null
      })),
      total: Number(calcularTotal(itensNormalizados).toFixed(2))
    };

    const resposta = await fetch("/api/carrinho", {
      method: "POST",
      headers: defaultHeaders,
      cache: "no-store",
      body: JSON.stringify(payload)
    });

    if (resposta.status === 401) {
      throw new AuthError();
    }

    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok || dados?.erro) {
      throw new Error(dados?.erro || "Não foi possível atualizar o carrinho.");
    }

    const resultado = {
      itens: payload.itens,
      total: payload.total,
      quantidade: calcularQuantidade(payload.itens)
    };

    window.dispatchEvent(new CustomEvent("cart:updated", { detail: resultado }));
    return resultado;
  };

  const redirectToLogin = () => {
    const current = window.location.pathname;
    if (current !== "/login.html") {
      window.location.href = "/login.html";
    }
  };

  const ensureProdutoValido = (produto) => {
    const normalizado = normalizarProduto(produto);
    if (!normalizado.produtoId) {
      throw new Error("Produto inválido para adicionar ao carrinho.");
    }
    return normalizado;
  };

  const Cart = {
    async get() {
      return fetchCarrinho();
    },

    async addItem(produto, quantidade = 1) {
      try {
        const { itens } = await fetchCarrinho();
        const itemBase = ensureProdutoValido(produto);
        const qty = Number.isFinite(Number(quantidade)) ? Number(quantidade) : 1;
        if (qty <= 0) {
          throw new Error("Quantidade inválida.");
        }

        const indice = itens.findIndex(item => item.produtoId === itemBase.produtoId);
        if (indice >= 0) {
          itens[indice].quantidade += qty;
        } else {
          itens.push({ ...itemBase, quantidade: qty });
        }

        const resultado = await salvarCarrinho(itens);
        showToast(`${itemBase.nome} adicionado ao carrinho.`, "sucesso");
        return resultado;
      } catch (err) {
        if (err instanceof AuthError) {
          showToast("Entre com sua conta para usar o carrinho.", "erro");
          setTimeout(redirectToLogin, 900);
        } else {
          console.error("Erro ao adicionar item ao carrinho:", err);
          showToast(err.message || "Não foi possível adicionar ao carrinho.", "erro");
        }
        throw err;
      }
    },

    async removeItem(produtoId) {
      try {
        const { itens } = await fetchCarrinho();
        const filtrados = itens.filter(item => item.produtoId !== produtoId);
        const resultado = await salvarCarrinho(filtrados);
        showToast("Produto removido do carrinho.", "sucesso");
        return resultado;
      } catch (err) {
        if (err instanceof AuthError) {
          showToast("Sessão expirada. Faça login novamente.", "erro");
          setTimeout(redirectToLogin, 900);
        } else {
          console.error("Erro ao remover item do carrinho:", err);
          showToast(err.message || "Não foi possível remover o produto.", "erro");
        }
        throw err;
      }
    },

    async clear() {
      try {
        const resultado = await salvarCarrinho([]);
        showToast("Carrinho limpo com sucesso.", "sucesso");
        return resultado;
      } catch (err) {
        if (err instanceof AuthError) {
          showToast("Sessão expirada. Faça login novamente.", "erro");
          setTimeout(redirectToLogin, 900);
        } else {
          console.error("Erro ao limpar carrinho:", err);
          showToast(err.message || "Não foi possível limpar o carrinho.", "erro");
        }
        throw err;
      }
    }
  };

  window.Cart = Cart;
})();
