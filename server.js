// Importando bibliotecas
const express = require("express");
const { MongoClient } = require("mongodb");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const bcrypt = require("bcrypt");
const path = require("path");
require("dotenv").config();

// Criando a aplicação
const app = express();
const port = process.env.PORT || 3000;

// Variáveis de ambiente obrigatórias
const sessionSecret = process.env.SESSION_SECRET || "korall_sessao_segura";
if (!process.env.SESSION_SECRET) {
  console.warn("⚠️ Usando SESSION_SECRET padrão. Defina a variável de ambiente para reforçar a segurança.");
}

const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) {
  console.error("❌ Defina a variável de ambiente MONGODB_URI (ex: no arquivo .env) antes de iniciar o servidor.");
  process.exit(1);
}
const dbName = process.env.MONGODB_DB || "korall";

let db;

const wantsJson = (req) => {
  const accept = req.headers?.accept || "";
  const contentType = req.headers?.["content-type"] || "";
  const requestedWith = req.headers?.["x-requested-with"] || "";
  return accept.includes("application/json")
    || contentType.includes("application/json")
    || requestedWith.toLowerCase() === "xmlhttprequest"
    || req.xhr === true;
};

const respondWithError = (req, res, status, mensagem, fallback = "/login.html") => {
  if (wantsJson(req)) {
    return res.status(status).json({ erro: mensagem });
  }
  return res.redirect(`${fallback}?erro=${encodeURIComponent(mensagem)}`);
};

const escapeRegex = (valor = "") =>
  String(valor).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Configurações de sessão
app.use(session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: mongoUri,
    dbName,
    collectionName: "sessions",
    ttl: 60 * 60 * 24 * 7 // 7 dias
  }),
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 24 * 7 // 7 dias
  }
}));

// Middlewares
app.use(express.urlencoded({ extended: true })); // para formulários
app.use(express.json()); // 🔥 para ler JSON vindo do fetch()

// Protege o acesso direto ao painel
app.use((req, res, next) => {
  if (req.path === "/perfil.html") {
    if (!req.session || !req.session.usuario) {
      return res.redirect("/login.html");
    }
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");
  }
  next();
});

app.use(express.static(path.join(__dirname, "public"))); // CSS, JS, imagens


// =======================================================
// ROTAS PÚBLICAS
// =======================================================

// Página inicial
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Página de login
app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "login.html"));
});

// Página de registro
app.get("/registro", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "login.html"));
});

// Página de detalhes do produto
app.get("/info/:id", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "info.html"));
});

// Página institucional
app.get("/sobre", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "sobre.html"));
});

// =======================================================
// REGISTRO DE NOVO USUÁRIO
// =======================================================
app.post("/registrar", async (req, res) => {
  const { nome, email, senha } = req.body || {};
  const nomeLimpo = String(nome ?? "").trim();
  const emailLimpo = String(email ?? "").trim();
  const senhaLimpa = String(senha ?? "").trim();

  if (!nomeLimpo || !emailLimpo || !senhaLimpa) {
    console.log("⚠️ Campos obrigatórios não preenchidos.");
    return respondWithError(req, res, 400, "Preencha todos os campos obrigatórios.");
  }

  try {
    const emailRegex = new RegExp(`^${escapeRegex(emailLimpo)}$`, "i");
    const usuarioExistente = await db.collection("usuarios").findOne({ email: emailRegex });
    if (usuarioExistente) {
      console.log("⚠️ Email já cadastrado.");
      return respondWithError(req, res, 409, "Este e-mail já está cadastrado.");
    }

    const senhaCriptografada = await bcrypt.hash(senhaLimpa, 10);

    await db.collection("usuarios").insertOne({
      nome: nomeLimpo,
      email: emailLimpo,
      senha: senhaCriptografada,
      criadoEm: new Date()
    });

    console.log("✅ Usuário cadastrado com sucesso!");
    if (wantsJson(req)) {
      return res.status(201).json({ sucesso: true, mensagem: "Cadastro realizado com sucesso! Entre com seus dados." });
    }
    return res.redirect("/login.html?sucesso=1");
  } catch (erro) {
    console.error("❌ Erro ao registrar usuário:", erro);
    if (wantsJson(req)) {
      return res.status(500).json({ erro: "Erro interno ao registrar usuário." });
    }
    return res.redirect("/login.html?erro=erro_interno");
  }
});

// =======================================================
// LOGIN DE USUÁRIO
// =======================================================
app.post("/logar", async (req, res) => {
  const { email, senha } = req.body || {};
  const emailLimpo = String(email ?? "").trim();
  const senhaLimpa = String(senha ?? "").trim();

  if (!emailLimpo || !senhaLimpa) {
    return respondWithError(req, res, 400, "Informe e-mail e senha.");
  }

  try {
    const emailRegex = new RegExp(`^${escapeRegex(emailLimpo)}$`, "i");
    const usuario = await db.collection("usuarios").findOne({ email: emailRegex });

    if (!usuario) {
      console.log("❌ Usuário não encontrado.");
      return respondWithError(req, res, 401, "Usuário não encontrado.");
    }

    const senhaValida = await bcrypt.compare(senhaLimpa, usuario.senha);
    if (!senhaValida) {
      console.log("❌ Senha incorreta.");
      return respondWithError(req, res, 401, "Senha incorreta.");
    }

    req.session.usuario = {
      _id: usuario._id,
      nome: usuario.nome,
      email: usuario.email
    };
    console.log(`✅ ${usuario.nome} logou com sucesso!`);

    if (wantsJson(req)) {
      return res.json({ sucesso: true, mensagem: `Bem-vindo, ${usuario.nome}!` });
    }
    return res.redirect("/perfil");
  } catch (erro) {
    console.error("❌ Erro ao realizar login:", erro);
    if (wantsJson(req)) {
      return res.status(500).json({ erro: "Erro interno ao realizar login." });
    }
    return res.redirect("/login.html?erro=erro_interno");
  }
});
// =======================================================
// PERFIL DO USUÁRIO (layout externo)
// =======================================================
app.get("/perfil", (req, res) => {
  if (!req.session.usuario) {
    console.log("⚠️ Acesso negado — usuário não logado.");
    return res.redirect("/login.html");
  }
  res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");
  res.sendFile(path.join(__dirname, "public", "perfil.html"));
});

// =======================================================
// PERFIL - Dados do usuário logado
// =======================================================
// Obter dados do usuário logado
app.get("/api/me", (req, res) => {
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({ erro: "Não autenticado" });
  }
  const { nome, email } = req.session.usuario;
  res.json({ nome, email });
});

// Atualizar nome e/ou senha do usuário logado
app.put("/api/me", async (req, res) => {
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({ erro: "Não autenticado" });
  }

  const { nome, senha } = req.body || {};
  if ((!nome || !String(nome).trim()) && (!senha || !String(senha).trim())) {
    return res.status(400).json({ erro: "Nada para atualizar" });
  }

  const email = req.session.usuario.email;
  const update = {};
  if (nome && String(nome).trim()) update.nome = String(nome).trim();
  if (senha && String(senha).trim()) {
    try {
      update.senha = await bcrypt.hash(String(senha).trim(), 10);
    } catch (e) {
      return res.status(500).json({ erro: "Falha ao criptografar senha" });
    }
  }

  try {
    await db.collection("usuarios").updateOne({ email }, { $set: update });
    if (update.nome) req.session.usuario.nome = update.nome;
    return res.json({ sucesso: true, nome: req.session.usuario.nome, email });
  } catch (err) {
    console.error("Erro ao atualizar perfil:", err);
    return res.status(500).json({ erro: "Erro ao atualizar perfil" });
  }
});

// =======================================================
// LOGOUT
// =======================================================
app.get("/logout", (req, res) => {
  req.session.destroy((erro) => {
    if (erro) {
      console.error("❌ Erro ao encerrar sessão:", erro);
      if (wantsJson(req)) {
        return res.status(500).json({ erro: "Não foi possível encerrar a sessão." });
      }
      return res.redirect("/login.html?erro=logout_falhou");
    }

    console.log("👋 Sessão encerrada com sucesso.");
    if (wantsJson(req)) {
      return res.json({ sucesso: true });
    }
    return res.redirect("/");
  });
});

// =======================================================
// LISTAGEM DE PRODUTOS (Versão Didática)
// =======================================================
app.get("/api/products", async (req, res) => {
  try {
    const produtos = await db.collection("products").find().toArray();
    res.json(produtos);
  } catch (erro) {
    console.error("Erro ao listar produtos:", erro);
    res.status(500).json({ erro: "Erro ao listar produtos" });
  }
});

app.get("/api/products/:id", async (req, res) => {
  const { ObjectId } = require("mongodb");
  try {
    const produto = await db.collection("products").findOne({ _id: new ObjectId(req.params.id) });
    if (!produto) {
      return res.status(404).json({ erro: "Produto não encontrado" });
    }
    res.json(produto);
  } catch (erro) {
    console.error("Erro ao buscar produto:", erro);
    res.status(500).json({ erro: "Erro ao buscar produto" });
  }
});

app.get("/produtos", async (req, res) => {
  try {
    const produtos = await db.collection("produtos").find().toArray();

    let html = `
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8">
        <title>Produtos Korall</title>
        <link rel="stylesheet" href="css/produtos.css">
      </head>
      <body>
        <h1>Lista de Produtos</h1>
        <div id="produtos-grid"></div>
        <script>
          var produtos = ${JSON.stringify(produtos)};
        </script>
        <script src="js/product.js"></script>
      </body>
      </html>
    `;
    res.send(html);
  } catch (err) {
    console.error("❌ Erro ao listar produtos:", err);
    res.send("Erro ao carregar produtos.");
  }
});

// =======================================================
// API KORALL — Endereços, Cartões, Carrinho e Pedidos
// =======================================================

// Middleware para proteger as rotas da API
function autenticar(req, res, next) {
  if (!req.session.usuario) {
    return res.status(401).json({ erro: "Usuário não autenticado" });
  }
  next();
}

// =======================================================
// ENDEREÇOS
// =======================================================

// Listar endereços do usuário logado
app.get("/api/enderecos", autenticar, async (req, res) => {
  try {
    const email = req.session.usuario.email;
    const enderecos = await db.collection("enderecos").find({ usuarioEmail: email }).toArray();
    res.json(enderecos);
  } catch (erro) {
    res.status(500).json({ erro: "Erro ao listar endereços" });
  }
});

// =======================================================
// ENDEREÇOS — Adicionar com validação e verificação de duplicados
// =======================================================
app.post("/api/enderecos", autenticar, async (req, res) => {
  const { nome, rua, numero, cidade, cep } = req.body;
  const email = req.session.usuario.email;

  // 🔹 Verificação básica de campos obrigatórios
  if (!nome || !rua || !numero || !cidade || !cep) {
    return res.status(400).json({ erro: "Preencha todos os campos obrigatórios." });
  }

  // 🔹 Validação simples de formato de CEP (XXXXX-XXX)
  const cepRegex = /^[0-9]{5}-?[0-9]{3}$/;
  if (!cepRegex.test(cep)) {
    return res.status(400).json({ erro: "CEP inválido. Use o formato 00000-000." });
  }

  try {
    // 🔹 Verifica se já existe um endereço igual cadastrado para o usuário
    const enderecoExistente = await db.collection("enderecos").findOne({
      usuarioEmail: email,
      rua: rua.trim(),
      numero: numero.trim(),
      cidade: cidade.trim(),
      cep: cep.trim()
    });

    if (enderecoExistente) {
      return res.status(400).json({ erro: "Esse endereço já está cadastrado." });
    }

    // 🔹 Salva novo endereço
    await db.collection("enderecos").insertOne({
      usuarioEmail: email,
      nome: nome.trim(),
      rua: rua.trim(),
      numero: numero.trim(),
      cidade: cidade.trim(),
      cep: cep.trim(),
      criadoEm: new Date()
    });

    res.json({ sucesso: true, mensagem: "Endereço salvo com sucesso!" });

  } catch (erro) {
    console.error("❌ Erro ao salvar endereço:", erro);
    res.status(500).json({ erro: "Erro interno ao salvar endereço." });
  }
});



// Excluir endereço
app.delete("/api/enderecos/:id", autenticar, async (req, res) => {
  const { ObjectId } = require("mongodb");
  const id = req.params.id;
  const email = req.session.usuario.email;

  try {
    await db.collection("enderecos").deleteOne({ _id: new ObjectId(id), usuarioEmail: email });
    res.json({ sucesso: true });
  } catch (erro) {
    res.status(500).json({ erro: "Erro ao excluir endereço" });
  }
});

// =======================================================
// CARTÕES
// =======================================================

// Listar cartões
app.get("/api/cartoes", autenticar, async (req, res) => {
  try {
    const email = req.session.usuario.email;
    const cartoes = await db.collection("cartoes").find({ usuarioEmail: email }).toArray();
    res.json(cartoes);
  } catch (erro) {
    res.status(500).json({ erro: "Erro ao listar cartões" });
  }
});

// Adicionar cartão
app.post("/api/cartoes", autenticar, async (req, res) => {
  const { bandeira, numero, validade } = req.body;
  const email = req.session.usuario.email;

  if (!bandeira || !numero || !validade)
    return res.status(400).json({ erro: "Campos obrigatórios faltando" });

  try {
    const numeroMascarado = "**** **** **** " + numero.slice(-4);
    await db.collection("cartoes").insertOne({
      usuarioEmail: email,
      bandeira,
      numero: numeroMascarado,
      validade,
      criadoEm: new Date()
    });
    res.json({ sucesso: true, mensagem: "Cartão salvo com sucesso!" });
  } catch (erro) {
    res.status(500).json({ erro: "Erro ao salvar cartão" });
  }
});

// Excluir cartão
app.delete("/api/cartoes/:id", autenticar, async (req, res) => {
  const { ObjectId } = require("mongodb");
  const id = req.params.id;
  const email = req.session.usuario.email;

  try {
    await db.collection("cartoes").deleteOne({ _id: new ObjectId(id), usuarioEmail: email });
    res.json({ sucesso: true });
  } catch (erro) {
    res.status(500).json({ erro: "Erro ao excluir cartão" });
  }
});

// =======================================================
// CARRINHO
// =======================================================

// Listar itens do carrinho
app.get("/api/carrinho", autenticar, async (req, res) => {
  try {
    const email = req.session.usuario.email;
    const carrinho = await db.collection("carrinho").findOne({ usuarioEmail: email });
    res.json(carrinho || { itens: [], total: 0 });
  } catch (erro) {
    res.status(500).json({ erro: "Erro ao carregar carrinho" });
  }
});

// Atualizar carrinho
app.post("/api/carrinho", autenticar, async (req, res) => {
  const { itens, total } = req.body;
  const email = req.session.usuario.email;

  try {
    await db.collection("carrinho").updateOne(
      { usuarioEmail: email },
      { $set: { itens, total, atualizadoEm: new Date() } },
      { upsert: true }
    );
    res.json({ sucesso: true, mensagem: "Carrinho atualizado com sucesso!" });
  } catch (erro) {
    res.status(500).json({ erro: "Erro ao atualizar carrinho" });
  }
});

// =======================================================
// PEDIDOS
// =======================================================

// Listar pedidos do usuário
app.get("/api/pedidos", autenticar, async (req, res) => {
  try {
    const email = req.session.usuario.email;
    const pedidos = await db.collection("pedidos").find({ usuarioEmail: email }).toArray();
    res.json(pedidos);
  } catch (erro) {
    res.status(500).json({ erro: "Erro ao listar pedidos" });
  }
});

// Cancelar pedido
app.put("/api/pedidos/:id/cancelar", autenticar, async (req, res) => {
  const { ObjectId } = require("mongodb");
  const id = req.params.id;
  const email = req.session.usuario.email;

  try {
    await db.collection("pedidos").updateOne(
      { _id: new ObjectId(id), usuarioEmail: email },
      { $set: { status: "Cancelado" } }
    );
    res.json({ sucesso: true });
  } catch (erro) {
    res.status(500).json({ erro: "Erro ao cancelar pedido" });
  }
});

// Atualizar endereço de entrega de um pedido
app.put("/api/pedidos/:id/alterar-endereco", autenticar, async (req, res) => {
  const { ObjectId } = require("mongodb");
  const id = req.params.id;
  const { novoEndereco } = req.body;
  const email = req.session.usuario.email;

  try {
    await db.collection("pedidos").updateOne(
      { _id: new ObjectId(id), usuarioEmail: email },
      { $set: { enderecoEntrega: novoEndereco } }
    );
    res.json({ sucesso: true });
  } catch (erro) {
    res.status(500).json({ erro: "Erro ao alterar endereço de entrega" });
  }
});

// =======================================================
// INICIALIZA O SERVIDOR
// =======================================================
async function startServer() {
  try {
    const client = await MongoClient.connect(mongoUri);
    db = client.db(dbName);
    app.locals.db = db;
    console.log("✅ Conectado ao MongoDB com sucesso!");

    app.listen(port, () => {
      console.log(`🚀 Servidor rodando em http://localhost:${port}`);
    });
  } catch (erro) {
    console.error("❌ Erro ao conectar no MongoDB:", erro);
    process.exit(1);
  }
}

startServer();
