import { editorAlbuns } from "./albuns.mjs";
import { chamarApiUsuarios } from "./api-usuarios.mjs";
import { estado } from "./estado.mjs";
import { iniciarEscuta } from "./eventos.mjs";
import {
    auth, db, doc, onAuthStateChanged, onSnapshot, signInWithEmailAndPassword, signOut,
    updatePassword,
} from "./firebase.mjs";
import { iniciarEscutaImagens } from "./imagens.mjs";
import {
    $, adminApp, esconderMensagem, loginForm, loginTela, mostrarMensagem,
    primeiroAcessoTela,
} from "./interface.mjs";
import { abrirSecaoAdmin, aplicarPermissoesInterface } from "./navegacao.mjs";
import { temPermissao } from "./permissoes.mjs";
import { iniciarEscutaProgramacao } from "./programacao.mjs";
import { iniciarEscutaMidias } from "./sincronizacao.mjs";

const TEMPO_INATIVIDADE = 10 * 60 * 1000;

let pararEscutaPerfil = null;

let timerInatividade = null;

let autenticacaoEmAndamento = 0;

function limparCamposLogin() {
    loginForm.reset();
    $('#login-email').value = '';
    $('#login-senha').value = '';

    window.setTimeout(() => {
        $('#login-email').value = '';
        $('#login-senha').value = '';
    }, 100);
}

function pararTimerInatividade() {
    window.clearTimeout(timerInatividade);
    timerInatividade = null;
}

function reiniciarTimerInatividade() {
    if (!auth.currentUser) return;

    pararTimerInatividade();

    timerInatividade = window.setTimeout(async () => {
        try {
            await signOut(auth);
        } finally {
            limparCamposLogin();
            mostrarMensagem(
                $('#login-mensagem'),
                'Sessão encerrada após 10 minutos sem atividade.'
            );
        }
    }, TEMPO_INATIVIDADE);
}

function encerrarEscutasPainel() {
    if (estado.pararEscuta) estado.pararEscuta();
    if (estado.pararEscutaImagens) estado.pararEscutaImagens();
    if (estado.pararEscutaMidias) estado.pararEscutaMidias();
    if (estado.pararEscutaProgramacao) estado.pararEscutaProgramacao();
    if (pararEscutaPerfil) pararEscutaPerfil();
    estado.pararEscuta = null;
    estado.pararEscutaImagens = null;
    estado.pararEscutaMidias = null;
    estado.pararEscutaProgramacao = null;
    pararEscutaPerfil = null;
}

function assinaturaPermissoes(perfil) {
    return JSON.stringify([
        perfil?.papel, [...(perfil?.permissoes || [])].sort(),
        perfil?.primeiroAcesso === true, perfil?.ativo !== false
    ]);
}

function iniciarEscutaPerfil() {
    if (!auth.currentUser) return;
    if (pararEscutaPerfil) pararEscutaPerfil();
    const uid = auth.currentUser.uid;

    pararEscutaPerfil = onSnapshot(
        doc(db, 'usuarios', uid),
        async registro => {
            if (!registro.exists() || auth.currentUser?.uid !== uid) return;
            const atualizado = { uid, ...registro.data() };
            if (atualizado.ativo === false) {
                await signOut(auth);
                mostrarMensagem($('#login-mensagem'), 'Seu acesso foi bloqueado por um administrador.');
                return;
            }

            const mudouAcesso = assinaturaPermissoes(estado.perfilUsuario) !== assinaturaPermissoes(atualizado);
            estado.perfilUsuario = atualizado;
            if (mudouAcesso) await auth.currentUser.getIdToken(true).catch(() => {});
            if (auth.currentUser?.uid !== uid) return;
            aplicarPermissoesInterface();
            const painelAtual = document.querySelector('[data-painel].ativo')?.dataset.painel;
            if (painelAtual && !temPermissao(painelAtual)) abrirSecaoAdmin('visao-geral');
        },
        erro => console.warn('Não foi possível acompanhar as permissões do usuário:', erro)
    );
}

function iniciarPainelAutorizado() {
    loginTela.classList.add('oculto');
    primeiroAcessoTela.classList.add('oculto');
    adminApp.classList.remove('oculto');
    $('#usuario-email').textContent = estado.perfilUsuario?.email || auth.currentUser?.email || '';
    aplicarPermissoesInterface();
    abrirSecaoAdmin('visao-geral');
    iniciarEscuta();
    iniciarEscutaImagens();
    iniciarEscutaMidias();
    iniciarEscutaProgramacao();
    iniciarEscutaPerfil();
    reiniciarTimerInatividade();
}

function iniciarSessao() {
    ['click', 'keydown', 'input', 'mousemove', 'touchstart'].forEach(tipo => {
        document.addEventListener(tipo, reiniciarTimerInatividade, {
            passive: true
        });
    });

    $('#login-form').addEventListener('submit', async evento => {
        evento.preventDefault();
        esconderMensagem($('#login-mensagem'));
        const botao = $('#login-botao');
        botao.disabled = true;
        botao.textContent = 'Entrando...';
        try {
            await signInWithEmailAndPassword(auth, $('#login-email').value.trim(), $('#login-senha').value);
            $('#login-senha').value = '';
        } catch (erro) {
            mostrarMensagem($('#login-mensagem'), 'E-mail ou senha incorretos.');
            botao.disabled = false;
            botao.textContent = 'Entrar';
        }
    });

    $('#primeiro-acesso-form').addEventListener('submit', async evento => {
        evento.preventDefault();
        esconderMensagem($('#primeiro-acesso-mensagem'));
        const senha = $('#nova-senha').value;
        const confirmacao = $('#confirmar-nova-senha').value;

        if (senha.length < 8) {
            mostrarMensagem($('#primeiro-acesso-mensagem'), 'A nova senha precisa ter pelo menos 8 caracteres.');
            return;
        }
        if (senha !== confirmacao) {
            mostrarMensagem($('#primeiro-acesso-mensagem'), 'As duas senhas não são iguais.');
            return;
        }
        if (!auth.currentUser) {
            mostrarMensagem($('#primeiro-acesso-mensagem'), 'Sua sessão expirou. Entre novamente.');
            return;
        }

        const botao = $('#primeiro-acesso-botao');
        botao.disabled = true;
        botao.textContent = 'Salvando...';
        try {
            await updatePassword(auth.currentUser, senha);
            const retorno = await chamarApiUsuarios({ acao: 'concluir-primeiro-acesso' });
            await auth.currentUser.getIdToken(true);
            estado.perfilUsuario = retorno.usuario;
            $('#primeiro-acesso-form').reset();
            primeiroAcessoTela.classList.add('oculto');
            iniciarPainelAutorizado();
        } catch (erro) {
            mostrarMensagem(
                $('#primeiro-acesso-mensagem'),
                erro.code === 'auth/requires-recent-login'
                    ? 'Entre novamente com a senha temporária e tente outra vez.'
                    : (erro.message || 'Não foi possível salvar a nova senha.')
            );
        } finally {
            botao.disabled = false;
            botao.textContent = 'Salvar nova senha';
        }
    });

    $('#primeiro-acesso-sair').addEventListener('click', async () => {
        await signOut(auth);
        limparCamposLogin();
    });

    $('#sair-botao').addEventListener('click', async () => {
        pararTimerInatividade();
        await signOut(auth);
        limparCamposLogin();
    });

    onAuthStateChanged(auth, async usuario => {
        const revisao = ++autenticacaoEmAndamento;
        if (usuario) {
            esconderMensagem($('#login-mensagem'));
            adminApp.classList.add('oculto');
            primeiroAcessoTela.classList.add('oculto');

            try {
                const retorno = await chamarApiUsuarios({ acao: 'me' });
                if (revisao !== autenticacaoEmAndamento || auth.currentUser?.uid !== usuario.uid) return;

                if (retorno.renovarToken !== false) await usuario.getIdToken(true);
                if (revisao !== autenticacaoEmAndamento || auth.currentUser?.uid !== usuario.uid) return;
                estado.perfilUsuario = retorno.usuario;

                if (estado.perfilUsuario.primeiroAcesso) {
                    loginTela.classList.add('oculto');
                    primeiroAcessoTela.classList.remove('oculto');
                    reiniciarTimerInatividade();
                    $('#nova-senha').focus();
                } else {
                    iniciarPainelAutorizado();
                }
            } catch (erro) {
                if (revisao !== autenticacaoEmAndamento) return;
                await signOut(auth).catch(() => {});
                mostrarMensagem(
                    $('#login-mensagem'),
                    erro.message || 'Não foi possível validar as permissões desta conta.'
                );
            } finally {
                if (revisao === autenticacaoEmAndamento) {
                    $('#login-botao').disabled = false;
                    $('#login-botao').textContent = 'Entrar';
                }
            }
        } else {
            pararTimerInatividade();
            encerrarEscutasPainel();
            estado.perfilUsuario = null;
            estado.albuns = [];
            editorAlbuns.limpar();
            estado.usuariosCadastrados = [];
            estado.usuariosCarregados = false;
            adminApp.classList.add('oculto');
            primeiroAcessoTela.classList.add('oculto');
            loginTela.classList.remove('oculto');
            limparCamposLogin();
            $('#login-botao').disabled = false;
            $('#login-botao').textContent = 'Entrar';
        }
    });
}

export { iniciarSessao };
