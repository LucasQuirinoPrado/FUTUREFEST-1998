// =======================================================
// login.js — Fluxo moderno com feedback
// =======================================================

const container = document.getElementById("container");
const loginForm = container?.querySelector(".sign-in form");
const registerForm = container?.querySelector(".sign-up form");
const loginButton = document.getElementById("login");
const registerButton = document.getElementById("register");
const messageBox = document.getElementById("authMessage");

let messageTimer;

const verificarSessaoAtiva = async () => {
  try {
    const resposta = await fetch("/api/me", { headers: { "Accept": "application/json" } });
    if (resposta.ok) {
      window.location.replace("/");
    }
  } catch (err) {
    console.warn("Não foi possível verificar a sessão atual:", err);
  }
};

verificarSessaoAtiva();
window.addEventListener("pageshow", (evt) => {
  if (evt?.persisted) {
    verificarSessaoAtiva();
  }
});

const showMessage = (texto, tipo = "erro") => {
  if (!messageBox) return;
  clearTimeout(messageTimer);
  messageBox.textContent = texto;
  messageBox.className = `auth-message ${tipo} visivel`;
  if (tipo === "sucesso") {
    messageTimer = setTimeout(() => {
      messageBox.classList.remove("visivel");
    }, 5000);
  }
};

const setLoading = (form, carregando, texto = "") => {
  if (!form) return;
  const botao = form.querySelector('button[type="submit"], button');
  if (!botao) return;
  if (carregando) {
    botao.dataset.originalText = botao.textContent;
    botao.disabled = true;
    botao.textContent = texto || botao.textContent;
  } else {
    botao.disabled = false;
    if (botao.dataset.originalText) {
      botao.textContent = botao.dataset.originalText;
      delete botao.dataset.originalText;
    }
  }
};

const enviarRequisicao = async (url, payload) => {
  const resposta = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json"
    },
    body: JSON.stringify(payload)
  });
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok || dados.erro) {
    throw new Error(dados.erro || "Não foi possível completar a solicitação.");
  }
  return dados;
};

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = loginForm.querySelector('input[name="email"]')?.value.trim();
  const senha = loginForm.querySelector('input[name="senha"]')?.value.trim();

  if (!email || !senha) {
    showMessage("Informe e-mail e senha para entrar.");
    return;
  }

  try {
    setLoading(loginForm, true, "Entrando...");
    const resposta = await enviarRequisicao("/logar", { email, senha });
    showMessage(resposta.mensagem || "Login realizado! Redirecionando...", "sucesso");
    setTimeout(() => { window.location.href = "/perfil"; }, 800);
  } catch (err) {
    showMessage(err.message || "Não foi possível realizar o login.");
  } finally {
    setLoading(loginForm, false);
  }
});

registerForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const nome = registerForm.querySelector('input[name="nome"]')?.value.trim();
  const email = registerForm.querySelector('input[name="email"]')?.value.trim();
  const senha = registerForm.querySelector('input[name="senha"]')?.value.trim();

  if (!nome || !email || !senha) {
    showMessage("Informe nome, e-mail e senha para se cadastrar.");
    return;
  }

  try {
    setLoading(registerForm, true, "Enviando...");
    const resposta = await enviarRequisicao("/registrar", { nome, email, senha });
    showMessage(resposta.mensagem || "Cadastro realizado! Entre com seus dados.", "sucesso");
    registerForm.reset();
    container?.classList.remove("active");
    if (loginForm) {
      const loginEmail = loginForm.querySelector('input[name="email"]');
      const loginSenha = loginForm.querySelector('input[name="senha"]');
      if (loginEmail) loginEmail.value = email;
      if (loginSenha) loginSenha.value = "";
      loginEmail?.focus();
    }
  } catch (err) {
    showMessage(err.message || "Não foi possível realizar o cadastro.");
  } finally {
    setLoading(registerForm, false);
  }
});

loginButton?.addEventListener("click", () => {
  container?.classList.remove("active");
});

registerButton?.addEventListener("click", () => {
  container?.classList.add("active");
});
