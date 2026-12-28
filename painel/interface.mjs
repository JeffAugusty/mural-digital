const $ = seletor => document.querySelector(seletor);

const loginTela = $('#login-tela');

const primeiroAcessoTela = $('#primeiro-acesso-tela');

const adminApp = $('#admin-app');

const form = $('#evento-form');

const loginForm = $('#login-form');

const imagemForm = $('#imagem-form');

const midiaForm = $('#midia-form');

const musicaForm = $('#musica-form');

const interacaoMusicaForm = $('#interacao-musica-form');

const usuarioForm = $('#usuario-form');

const previewMuralIframe = $('#preview-mural-iframe');

const previewSomBotao = $('#preview-som-botao');

function mostrarMensagem(elemento, texto, tipo = 'erro') {
    elemento.textContent = texto;
    elemento.className = `mensagem mensagem-${tipo}`;
    elemento.classList.remove('oculto');
}

function esconderMensagem(elemento) {
    elemento.classList.add('oculto');
}

export {
    $, adminApp, esconderMensagem, form, imagemForm, interacaoMusicaForm, loginForm,
    loginTela, midiaForm, mostrarMensagem, musicaForm, previewMuralIframe, previewSomBotao,
    primeiroAcessoTela, usuarioForm,
};
