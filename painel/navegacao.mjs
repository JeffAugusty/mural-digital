import { estado } from "./estado.mjs";
import { $ } from "./interface.mjs";
import { temPermissao } from "./permissoes.mjs";
import { carregarUsuarios } from "./usuarios.mjs";

const SECOES_ADMIN = {
    'visao-geral': {
        titulo: 'Visão geral'
    },
    programacao: {
        titulo: 'Programação da TV'
    },
    eventos: {
        titulo: 'Eventos'
    },
    imagens: {
        titulo: 'Imagens'
    },
    midias: {
        titulo: 'Vídeos e lives'
    },
    musicas: {
        titulo: 'Músicas'
    },
    usuarios: {
        titulo: 'Usuários'
    }
};

function aplicarPermissoesInterface() {
    document.querySelectorAll('[data-secao]').forEach(botao => {
        botao.classList.toggle('oculto', !temPermissao(botao.dataset.secao));
    });

    document.querySelectorAll('[data-ir-secao]').forEach(botao => {
        botao.classList.toggle('oculto', !temPermissao(botao.dataset.irSecao));
    });

    const nomesPapel = {
        superadmin: 'Administrador',
        admin: 'Administrador',
        usuario: 'Usuário'
    };
    $('#usuario-perfil').textContent = nomesPapel[estado.perfilUsuario?.papel] || 'Usuário';
}

function abrirSecaoAdmin(nome) {
    if (!SECOES_ADMIN[nome] || !temPermissao(nome)) return;

    document.querySelectorAll('[data-secao]').forEach(botao => {
        botao.classList.toggle('ativo', botao.dataset.secao === nome);
    });

    document.querySelectorAll('[data-painel]').forEach(painel => {
        painel.classList.toggle('ativo', painel.dataset.painel === nome);
    });

    $('#secao-titulo').textContent = SECOES_ADMIN[nome].titulo;
    if (nome === 'usuarios' && !estado.usuariosCarregados) carregarUsuarios();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function vincularNavegacao() {
    document.querySelectorAll('[data-secao]').forEach(botao => {
        botao.addEventListener('click', () => abrirSecaoAdmin(botao.dataset.secao));
    });

    document.querySelectorAll('[data-ir-secao]').forEach(botao => {
        botao.addEventListener('click', () => abrirSecaoAdmin(botao.dataset.irSecao));
    });
}

export { abrirSecaoAdmin, aplicarPermissoesInterface, vincularNavegacao };
