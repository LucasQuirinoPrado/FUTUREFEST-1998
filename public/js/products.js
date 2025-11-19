const grid = document.getElementById("produtos-grid");
const botoes = document.querySelectorAll(".filtro");
const aplicarBtn = document.getElementById("aplicar-filtros");
const precoMinInput = document.getElementById("preco-min");
const precoMaxInput = document.getElementById("preco-max");
const limparBtn = document.getElementById("limpar-filtros");
const filtroTudoBtn = document.querySelector(".filtro[data-categoria='tudo']");

let produtos = [];

async function carregarProdutos() {
  try {
    const res = await fetch("/api/products"); // ← busca no MongoDB via Express
    produtos = await res.json();
    mostrarProdutos(produtos);

    botoes.forEach(btn => {
      btn.addEventListener("click", () => {
        botoes.forEach(b => b.classList.remove("ativo"));
        btn.classList.add("ativo");

        const cat = btn.dataset.categoria;
        if (cat === "tudo") mostrarProdutos(produtos);
        else {
          const filtrados = produtos.filter(p => normalizar(p.category) === cat);
          mostrarProdutos(filtrados);
        }
      });
    });
  } catch (err) {
    console.error("Erro ao carregar produtos:", err);
    grid.innerHTML = "<p>Não foi possível carregar os produtos.</p>";
  }
}

function normalizar(valor) {
  return typeof valor === "string" ? valor.trim().toLowerCase() : valor;
}

function obterCampo(produto, tipo) {
  switch (tipo) {
    case "categoria":
      return produto.category;
    case "genero":
      return produto.gender;
    case "tamanho":
      return produto.size;
    case "cabelos":
      return produto.hairType ?? produto.hairTypes;
    case "pele":
      return produto.skinType ?? produto.skinTypes;
    case "sustentabilidade":
      return produto.tags ?? produto.sustainability;
    default:
      return undefined;
  }
}

function produtoCombina(produto, filtrosPorTipo) {
  return Object.entries(filtrosPorTipo).every(([tipo, valores]) => {
    if (!valores.length) return true;
    const campo = obterCampo(produto, tipo);
    if (campo == null) return false;

    const valoresNormalizados = valores.map(normalizar);

    if (Array.isArray(campo)) {
      const campoArr = campo.map(normalizar);
      return valoresNormalizados.some(v => campoArr.includes(v));
    }

    return valoresNormalizados.includes(normalizar(campo));
  });
}

function aplicarFiltros() {
  const min = parseFloat(precoMinInput?.value) || 0;
  const max = parseFloat(precoMaxInput?.value) || Infinity;

  const selecionados = Array.from(document.querySelectorAll("input[type=checkbox]:checked"))
    .map(cb => ({ tipo: cb.dataset.tipo, valor: cb.value }));

  const filtrosPorTipo = selecionados.reduce((acc, filtro) => {
    acc[filtro.tipo] = acc[filtro.tipo] || [];
    acc[filtro.tipo].push(filtro.valor);
    return acc;
  }, {});

  const filtrados = produtos.filter(p => {
    const precoOk = typeof p.price === "number" ? (p.price >= min && p.price <= max) : true;
    return precoOk && produtoCombina(p, filtrosPorTipo);
  });

  mostrarProdutos(filtrados);
}

function mostrarProdutos(lista) {
  if (!grid) return;
  grid.innerHTML = "";
  if (!Array.isArray(lista) || lista.length === 0) {
    grid.innerHTML = "<p>Nenhum produto encontrado com os filtros selecionados.</p>";
    return;
  }

  lista.forEach(p => {
    const card = document.createElement("div");
    card.className = "prod-card";
    card.innerHTML = `
      <img src="${p.image}" alt="${p.name}">
      <div class="info">
        <div class="info-text">
          <h3>${p.name}</h3>
          <p>${p.description}</p>
          <div class="rating">⭐ ${p.rating?.toFixed(1) ?? "–"} (${p.ratingCount?.toLocaleString() ?? "0"})</div>
        </div>
        <div class="info-footer">
          <div class="preco">R$ ${Number(p.price || 0).toFixed(2)}</div>
          <button type="button" class="btn-add-cart js-add-cart">Adicionar ao carrinho</button>
        </div>
      </div>
    `;
    card.addEventListener("click", () => {
      window.location.href = "/info/" + p._id;
    });
    const btnAdd = card.querySelector(".js-add-cart");
    if (btnAdd && window.Cart) {
      btnAdd.addEventListener("click", async (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        const original = btnAdd.textContent;
        btnAdd.disabled = true;
        btnAdd.classList.add("is-loading");
        btnAdd.textContent = "Adicionando...";
        try {
          await window.Cart.addItem(p, 1);
          btnAdd.textContent = "Adicionado!";
          setTimeout(() => {
            btnAdd.disabled = false;
            btnAdd.classList.remove("is-loading");
            btnAdd.textContent = original;
          }, 1200);
        } catch (_) {
          btnAdd.disabled = false;
          btnAdd.classList.remove("is-loading");
          btnAdd.textContent = original;
        }
      });
    }
    grid.appendChild(card);
  });
}

if (aplicarBtn) {
  aplicarBtn.addEventListener("click", (e) => {
    e.preventDefault();
    aplicarFiltros();
  });
}

limparBtn?.addEventListener("click", () => {
  document.querySelectorAll("input[type=checkbox]:checked").forEach(cb => {
    cb.checked = false;
  });
  if (precoMinInput) precoMinInput.value = "";
  if (precoMaxInput) precoMaxInput.value = "";
  botoes.forEach(btn => btn.classList.remove("ativo"));
  filtroTudoBtn?.classList.add("ativo");
  mostrarProdutos(produtos);
});

document.querySelectorAll(".filtro-titulo").forEach(btn => {
  btn.addEventListener("click", () => {
    const grupo = btn.parentElement;
    const opcoes = grupo.querySelector(".filtro-opcoes");
    if (!opcoes) return;
    const aberto = !opcoes.classList.contains("aberto");
    opcoes.classList.toggle("aberto");
    btn.classList.toggle("aberto", aberto);
  });
});

carregarProdutos();
