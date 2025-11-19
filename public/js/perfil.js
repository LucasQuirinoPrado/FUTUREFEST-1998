// =======================================================
// perfil.js — Korall 2025 (versão estável e validada)
// =======================================================

// Função para mostrar mensagens visuais
function mostrarMensagem(msg, tipo = "erro") {
    let box = document.querySelector(".msg");
    if (!box) {
        box = document.createElement("div");
        box.className = "msg";
        document.body.appendChild(box);
    }
    box.textContent = msg;
    box.className = `msg ${tipo}`;
    box.style.display = "block";
    setTimeout(() => box.style.display = "none", 4000);
}

// =======================================================
// Função utilitária para chamadas à API
async function api(url, method = "GET", body = null) {
    const opt = {
        method,
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        cache: "no-store"
    };
    if (body) opt.body = JSON.stringify(body);

    const res = await fetch(url, opt);
    if (res.status === 401) {
        window.location.replace("/login.html");
        throw new Error("Não autenticado");
    }
    if (!res.ok) {
        let detalhes = {};
        try {
            detalhes = await res.json();
        } catch (_) {
            detalhes = {};
        }
        throw new Error(detalhes.erro || "Erro ao processar a requisição.");
    }
    return res.json();
}

const isAuthError = (err) => err && err.message === "Não autenticado";

// =======================================================
// PERFIL DO USUÁRIO
// =======================================================
async function carregarPerfil() {
    try {
        const r = await fetch('/api/me', {
            headers: { "Accept": "application/json" },
            cache: "no-store"
        });
        if (r.status === 401) {
            window.location.replace('/login.html');
            return;
        }
        const me = await r.json();
        const nome = document.getElementById('nome');
        const email = document.getElementById('email');
        if (me && nome && email) {
            nome.value = me.nome || '';
            email.value = me.email || '';
        }
    } catch (e) {
        console.error('Erro ao carregar perfil:', e);
        if (!isAuthError(e)) {
            mostrarMensagem('Erro ao carregar perfil.', 'erro');
        }
    }
}

// =======================================================
// Validação de CEP via ViaCEP
async function validarCEP(cep) {
    cep = cep.replace(/\D/g, ""); // remove tudo que não for número
    if (cep.length !== 8) return false;

    try {
        const resposta = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
        const dados = await resposta.json();
        return !dados.erro; // true se CEP existe
    } catch (err) {
        console.error("Erro ao validar CEP:", err);
        return false;
    }
}

// =======================================================
// ENDEREÇOS
// =======================================================
async function carregarEnderecos() {
    const lista = document.getElementById("lista-enderecos");
    lista.innerHTML = "<p>Carregando...</p>";

    try {
        const enderecos = await api("/api/enderecos");
        if (!enderecos || enderecos.length === 0) {
            lista.innerHTML = "<p>Nenhum endereço cadastrado.</p>";
            return;
        }

        lista.innerHTML = enderecos.map(e => `
            <div class="endereco">
                <h4>${e.nome}</h4>
                <p><strong>${e.rua}, ${e.numero}</strong> — ${e.cidade}</p>
                <p>CEP: ${e.cep}</p>
                <div class="acoes">
                    <button onclick="editarEndereco('${e._id}', '${e.nome}', '${e.rua}', '${e.numero}', '${e.cidade}', '${e.cep}')">Editar</button>
                    <button onclick="excluirEndereco('${e._id}')">Excluir</button>
                </div>
            </div>
        `).join("");

    } catch (err) {
        console.error("Erro ao carregar endereços:", err);
        if (!isAuthError(err)) {
            lista.innerHTML = "<p>Erro ao carregar endereços.</p>";
        }
    }
}

async function adicionarOuAtualizarEndereco() {
    const id = formEndereco.dataset.editando;
    const nome = nomeEnderecoInput.value.trim();
    const rua = ruaInput.value.trim();
    const numero = numeroInput.value.trim();
    const cidade = cidadeInput.value.trim();
    let cep = cepInput.value.trim();

    if (!nome || !rua || !numero || !cidade || !cep)
        return mostrarMensagem("Preencha todos os campos.", "erro");

    // Remove traço e valida formato
    cep = cep.replace(/\D/g, "");
    if (!/^[0-9]{8}$/.test(cep))
        return mostrarMensagem("CEP inválido. Exemplo válido: 12345-678", "erro");

    // Só valida no ViaCEP se for novo endereço ou se o CEP mudou
    let cepValido = true;
    if (!id || formEndereco.dataset.cepAntigo !== cep) {
        cepValido = await validarCEP(cep);
        if (!cepValido)
            return mostrarMensagem("CEP não encontrado. Verifique o número digitado.", "erro");
    }

    try {
        if (id) {
            await api(`/api/enderecos/${id}`, "DELETE");
        }

        const res = await api("/api/enderecos", "POST", { nome, rua, numero, cidade, cep });

        if (res.sucesso) {
            mostrarMensagem(id ? "Endereço atualizado com sucesso!" : "Endereço salvo com sucesso!", "sucesso");
            formEndereco.reset();
            delete formEndereco.dataset.editando;
            delete formEndereco.dataset.cepAntigo;
            formEndereco.querySelector("button").textContent = "Salvar Endereço";
            carregarEnderecos();
        } else {
            mostrarMensagem(res.erro || "Erro ao salvar endereço.", "erro");
        }
    } catch (err) {
        console.error("Erro ao salvar endereço:", err);
        if (!isAuthError(err)) {
            mostrarMensagem("Erro ao processar o endereço.", "erro");
        }
    }
}


function editarEndereco(id, nome, rua, numero, cidade, cep) {
    nomeEnderecoInput.value = nome;
    ruaInput.value = rua;
    numeroInput.value = numero;
    cidadeInput.value = cidade;
    cepInput.value = cep;
    formEndereco.dataset.editando = id;
    formEndereco.dataset.cepAntigo = cep.replace(/\D/g, ""); // 🔹 salva o CEP antigo
    formEndereco.querySelector("button").textContent = "Atualizar Endereço";
}


async function excluirEndereco(id) {
    if (!confirm("Excluir este endereço?")) return;
    try {
        await api(`/api/enderecos/${id}`, "DELETE");
        mostrarMensagem("Endereço removido.", "sucesso");
        carregarEnderecos();
    } catch (err) {
        console.error("Erro ao excluir endereço:", err);
        if (!isAuthError(err)) {
            mostrarMensagem(err.message || "Erro ao excluir endereço.", "erro");
        }
    }
}

// =======================================================
// CARTÕES
// =======================================================
async function carregarCartoes() {
    const lista = document.getElementById("lista-cartoes");
    lista.innerHTML = "<p>Carregando...</p>";

    try {
        const cartoes = await api("/api/cartoes");
        if (!cartoes || cartoes.length === 0) {
            lista.innerHTML = "<p>Nenhum cartão adicionado.</p>";
            return;
        }

        lista.innerHTML = cartoes.map(c => `
            <div class="cartao">
                <p>${c.bandeira} — ${c.numero} (Val: ${c.validade})</p>
                <button onclick="excluirCartao('${c._id}')">Excluir</button>
            </div>
        `).join("");
    } catch (err) {
        console.error("Erro ao carregar cartões:", err);
        if (!isAuthError(err)) {
            lista.innerHTML = "<p>Erro ao carregar cartões.</p>";
        }
    }
}

async function adicionarCartao() {
    const bandeira = bandeiraInput.value.trim();
    const numero = numeroCartaoInput.value.trim();
    const validade = validadeInput.value.trim();

    const numeroValido = /^[0-9]{13,19}$/.test(numero);
    const validadeValida = /^(0[1-9]|1[0-2])\/\d{2}$/.test(validade);

    if (!bandeira || !numero || !validade)
        return mostrarMensagem("Preencha todos os campos.", "erro");
    if (!numeroValido)
        return mostrarMensagem("Número de cartão inválido (13 a 19 dígitos).", "erro");
    if (!validadeValida)
        return mostrarMensagem("Validade inválida. Use o formato MM/AA.", "erro");

    try {
        const res = await api("/api/cartoes", "POST", { bandeira, numero, validade });
        if (res && res.sucesso) {
            mostrarMensagem("Cartão adicionado com sucesso!", "sucesso");
            formCartao.reset();
            carregarCartoes();
        } else {
            mostrarMensagem(res?.erro || "Erro ao adicionar cartão.", "erro");
        }
    } catch (err) {
        console.error("Erro ao adicionar cartão:", err);
        if (err.message !== "Não autenticado") {
            mostrarMensagem(err.message || "Erro ao adicionar cartão.", "erro");
        }
    }
}

async function excluirCartao(id) {
    if (!confirm("Excluir este cartão?")) return;
    try {
        await api(`/api/cartoes/${id}`, "DELETE");
        mostrarMensagem("Cartão removido.", "sucesso");
        carregarCartoes();
    } catch (err) {
        console.error("Erro ao excluir cartão:", err);
        if (err.message !== "Não autenticado") {
            mostrarMensagem(err.message || "Erro ao excluir cartão.", "erro");
        }
    }
}

// =======================================================
// PEDIDOS
// =======================================================
async function carregarPedidos() {
    const lista = document.getElementById("lista-pedidos");
    lista.innerHTML = "<p>Carregando...</p>";

    try {
        const pedidos = await api("/api/pedidos");
        if (!pedidos || pedidos.length === 0) {
            lista.innerHTML = "<p>Você ainda não possui pedidos.</p>";
            return;
        }

        lista.innerHTML = pedidos.map(p => `
            <div class="pedido">
                <p><strong>Produtos:</strong> ${p.produtos.join(", ")}</p>
                <p><strong>Status:</strong> ${p.status}</p>
                <p><strong>Total:</strong> R$ ${p.total.toFixed(2)}</p>
                <button onclick="cancelarPedido('${p._id}')">Cancelar</button>
            </div>
        `).join("");
    } catch (err) {
        console.error("Erro ao carregar pedidos:", err);
        if (!isAuthError(err)) {
            lista.innerHTML = "<p>Erro ao carregar pedidos.</p>";
        }
    }
}

async function cancelarPedido(id) {
    if (!confirm("Deseja realmente cancelar este pedido?")) return;
    try {
        const res = await api(`/api/pedidos/${id}/cancelar`, "PUT");
        if (res && res.sucesso) {
            mostrarMensagem("Pedido cancelado com sucesso!", "sucesso");
            carregarPedidos();
        } else {
            mostrarMensagem(res?.erro || "Erro ao cancelar pedido", "erro");
        }
    } catch (err) {
        console.error("Erro ao cancelar pedido:", err);
        if (err.message !== "Não autenticado") {
            mostrarMensagem(err.message || "Erro ao cancelar pedido.", "erro");
        }
    }
}

// =======================================================
// CARRINHO
// =======================================================
const formatarDinheiro = (valor) => {
    const numero = Number(valor);
    return Number.isFinite(numero)
        ? numero.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : "0,00";
};

function renderizarCarrinho(dados = {}) {
    const secaoCarrinho = document.getElementById("carrinho");
    if (!secaoCarrinho) return;
    const lista = secaoCarrinho.querySelector(".lista");
    const totalSpan = document.getElementById("totalCarrinho");
    const itens = Array.isArray(dados.itens) ? dados.itens : [];

    if (!lista) return;

    if (itens.length === 0) {
        lista.innerHTML = "<p>Seu carrinho está vazio.</p>";
    } else {
        lista.innerHTML = `
            <ul class="lista-carrinho">${itens.map(item => `
                <li class="item-carrinho">
                    <div>
                        <strong>${item.nome}</strong>
                        <span>Quantidade: ${item.quantidade}</span>
                        <span class="unitario">Preço unitário: R$ ${formatarDinheiro(item.preco)}</span>
                    </div>
                    <div class="item-carrinho-acoes">
                        <span>Total: R$ ${formatarDinheiro((Number(item.preco) || 0) * (Number(item.quantidade) || 1))}</span>
                        <button type="button" class="btn remover-item" data-remove-item="${item.produtoId}">Remover</button>
                    </div>
                </li>
            `).join("")}</ul>
        `;
        lista.querySelectorAll("[data-remove-item]").forEach(btn => {
            btn.addEventListener("click", async (evt) => {
                evt.preventDefault();
                const id = btn.getAttribute("data-remove-item");
                if (!id || !window.Cart) return;
                const original = btn.textContent;
                btn.disabled = true;
                btn.textContent = "Removendo...";
                try {
                    await window.Cart.removeItem(id);
                } catch (err) {
                    btn.disabled = false;
                    btn.textContent = original;
                    if (!isAuthError(err)) {
                        mostrarMensagem(err.message || "Erro ao remover item.", "erro");
                    }
                }
            });
        });
    }

    const totalCalculado = typeof dados.total === "number" && Number.isFinite(dados.total)
        ? dados.total
        : itens.reduce((acc, item) => acc + (Number(item.preco) || 0) * (Number(item.quantidade) || 1), 0);

    if (totalSpan) {
        totalSpan.textContent = formatarDinheiro(totalCalculado);
    }
}

async function carregarCarrinho() {
    try {
        const dados = await api("/api/carrinho");
        renderizarCarrinho(dados);
    } catch (err) {
        console.error("Erro ao carregar carrinho:", err);
        if (!isAuthError(err)) {
            mostrarMensagem("Erro ao carregar carrinho.", "erro");
            const secaoCarrinho = document.getElementById("carrinho");
            const lista = secaoCarrinho?.querySelector(".lista");
            if (lista) {
                lista.innerHTML = "<p>Erro ao carregar carrinho.</p>";
            }
            const totalSpan = document.getElementById("totalCarrinho");
            if (totalSpan) totalSpan.textContent = "0,00";
        }
    }
}

// =======================================================
// INICIALIZAÇÃO
// =======================================================
document.addEventListener("DOMContentLoaded", () => {
    // Navegação lateral (sidebar)
    const menuItems = document.querySelectorAll('.sidebar li');
    const sections = document.querySelectorAll('.secao');
    function ativarSecao(id) {
        sections.forEach(s => s.classList.toggle('ativa', s.id === id));
        menuItems.forEach(li => li.classList.toggle('active', li.getAttribute('data-section') === id));
    }
    menuItems.forEach(li => li.addEventListener('click', () => ativarSecao(li.getAttribute('data-section'))));

    // Perfil: carregar e salvar
    carregarPerfil();
    const formPerfil = document.getElementById('formPerfil');
    if (formPerfil) {
        formPerfil.addEventListener('submit', async (e) => {
            e.preventDefault();
            const nome = document.getElementById('nome').value.trim();
            const senha = document.getElementById('senha').value.trim();
            const body = {};
            if (nome) body.nome = nome;
            if (senha) body.senha = senha;
            if (!body.nome && !body.senha) {
                mostrarMensagem('Nada para atualizar', 'erro');
                return;
            }
            try {
                const r = await fetch('/api/me', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });
                const data = await r.json();
                if (r.ok && data && data.sucesso) {
                    document.getElementById('senha').value = '';
                    mostrarMensagem('Perfil atualizado com sucesso!', 'sucesso');
                } else {
                    mostrarMensagem((data && data.erro) || 'Erro ao atualizar perfil', 'erro');
                }
            } catch (err) {
                console.error('Erro ao salvar perfil:', err);
                mostrarMensagem('Erro ao salvar perfil', 'erro');
            }
        });
    }
    // Campos de endereço
    window.nomeEnderecoInput = document.getElementById("nome-endereco");
    window.ruaInput = document.getElementById("rua");
    window.numeroInput = document.getElementById("numero");
    window.cidadeInput = document.getElementById("cidade");
    window.cepInput = document.getElementById("cep");
    window.formEndereco = document.getElementById("form-endereco");

    // Campos de cartão
    window.bandeiraInput = document.getElementById("bandeira");
    window.numeroCartaoInput = document.getElementById("numero-cartao");
    window.validadeInput = document.getElementById("validade");
    window.formCartao = document.getElementById("form-cartao");

    // Eventos dos formulários
    formEndereco.addEventListener("submit", e => {
        e.preventDefault();
        adicionarOuAtualizarEndereco();
    });

    formCartao.addEventListener("submit", e => {
        e.preventDefault();
        adicionarCartao();
    });

    // Carregar dados
    carregarEnderecos();
    carregarCartoes();
    carregarPedidos();
    carregarCarrinho();
});

window.addEventListener("cart:updated", (evt) => {
    if (evt?.detail) {
        renderizarCarrinho(evt.detail);
    } else {
        carregarCarrinho();
    }
});

window.addEventListener("pageshow", (evt) => {
    if (evt?.persisted) {
        window.location.reload();
    }
});
