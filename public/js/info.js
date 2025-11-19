(() => {
  const produtoId = window.location.pathname.split("/").filter(Boolean).pop();
  const imagemEl = document.getElementById("produto-imagem");
  const nomeEl = document.getElementById("produto-nome");
  const descricaoEl = document.getElementById("produto-descricao");
  const ratingEl = document.getElementById("produto-rating");
  const precoEl = document.getElementById("produto-preco");
  const botaoCarrinho = document.querySelector("[data-add-cart]");
  const relacionadosGrid = document.getElementById("relacionados-grid");
  const detalheContainer = document.getElementById("produto-detalhe");

  let produtoAtual = null;

  const formatarMoeda = (valor) => {
    const numero = Number(valor);
    return Number.isFinite(numero)
      ? numero.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      : "R$ 0,00";
  };

  const formatarRating = (produto) => {
    const nota = Number(produto?.rating);
    const avaliacoes = Number(produto?.ratingCount);
    if (!Number.isFinite(nota) && !Number.isFinite(avaliacoes)) {
      return "Sem avaliações";
    }
    const notaFormatada = Number.isFinite(nota) ? nota.toFixed(1) : "–";
    const avaliacaoFormatada = Number.isFinite(avaliacoes) ? avaliacoes.toLocaleString("pt-BR") : "0";
    return `⭐ ${notaFormatada} (${avaliacaoFormatada} avaliações)`;
  };

  const exibirProduto = (produto) => {
    if (!produto) return;
    produtoAtual = produto;
    if (imagemEl) imagemEl.src = produto.image ?? "";
    if (nomeEl) nomeEl.textContent = produto.name ?? "Produto Korall";
    if (descricaoEl) descricaoEl.textContent = produto.description ?? "";
    if (ratingEl) ratingEl.textContent = formatarRating(produto);
    if (precoEl) precoEl.textContent = formatarMoeda(produto.price);
  };

  const exibirErro = (mensagem) => {
    if (detalheContainer) {
      detalheContainer.innerHTML = `<p>${mensagem}</p>`;
    }
  };

  const carregarProduto = async () => {
    if (!produtoId) {
      exibirErro("Produto não encontrado.");
      return;
    }

    try {
      const resposta = await fetch(`/api/products/${encodeURIComponent(produtoId)}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store"
      });
      if (!resposta.ok) {
        throw new Error("Produto não encontrado");
      }
      const produto = await resposta.json();
      if (!produto || produto.erro) {
        throw new Error(produto?.erro || "Produto não disponível");
      }
      exibirProduto(produto);
    } catch (err) {
      console.error("Erro ao carregar produto:", err);
      exibirErro("Produto não encontrado.");
    }
  };

  const carregarRelacionados = async () => {
    if (!produtoId || !relacionadosGrid) return;

    try {
      const resposta = await fetch(`/api/products/${encodeURIComponent(produtoId)}/relacionados`, {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store"
      });

      if (!resposta.ok) {
        relacionadosGrid.innerHTML = "<p>Não encontramos produtos relacionados.</p>";
        return;
      }

      const produtos = await resposta.json();
      if (!Array.isArray(produtos) || produtos.length === 0) {
        relacionadosGrid.innerHTML = "<p>Não encontramos produtos relacionados.</p>";
        return;
      }

      relacionadosGrid.innerHTML = "";
      produtos.forEach((p) => {
        const card = document.createElement("div");
        card.className = "col-md-4";
        card.innerHTML = `
          <div class="prod-card relacionado-card" role="button" tabindex="0">
            <img src="${p.image}" alt="${p.name}">
            <div class="info">
              <h3>${p.name}</h3>
              <p>${p.description}</p>
              <div class="rating">⭐ ${p.rating?.toFixed(1) ?? "–"} (${p.ratingCount?.toLocaleString() ?? "0"})</div>
              <div class="preco">${formatarMoeda(p.price)}</div>
            </div>
          </div>
        `;
        card.addEventListener("click", () => {
          window.location.href = "/info/" + p._id;
        });
        card.addEventListener("keypress", (evt) => {
          if (evt.key === "Enter") {
            window.location.href = "/info/" + p._id;
          }
        });
        relacionadosGrid.appendChild(card);
      });
    } catch (err) {
      console.error("Erro ao carregar relacionados:", err);
      relacionadosGrid.innerHTML = "<p>Não foi possível carregar produtos relacionados.</p>";
    }
  };

  const inicializarAdicionarAoCarrinho = () => {
    if (!botaoCarrinho || !window.Cart) return;
    botaoCarrinho.addEventListener("click", async (evt) => {
      evt.preventDefault();
      if (!produtoAtual) {
        await carregarProduto();
        if (!produtoAtual) return;
      }

      const original = botaoCarrinho.textContent;
      botaoCarrinho.disabled = true;
      botaoCarrinho.textContent = "Adicionando...";
      try {
        await window.Cart.addItem(produtoAtual, 1);
        botaoCarrinho.textContent = "Adicionado!";
        setTimeout(() => {
          botaoCarrinho.disabled = false;
          botaoCarrinho.textContent = original;
        }, 1200);
      } catch (err) {
        botaoCarrinho.disabled = false;
        botaoCarrinho.textContent = original;
      }
    });
  };

  carregarProduto().then(() => inicializarAdicionarAoCarrinho());
  carregarRelacionados();
})();
