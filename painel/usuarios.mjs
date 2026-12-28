import { chamarApiUsuarios } from "./api-usuarios.mjs";
import { estado } from "./estado.mjs";
import { escaparHTML } from "./formatacao.mjs";
import { $, esconderMensagem, mostrarMensagem, usuarioForm } from "./interface.mjs";
import { temPermissao } from "./permissoes.mjs";

const PERMISSOES_ADMIN = [
    'visao-geral',
    'programacao',
    'eventos',
    'imagens',
    'midias',
    'musicas'
];

const ROTULOS_PERMISSOES = {
    'visao-geral': 'Visão geral',
    programacao: 'Programação',
    eventos: 'Eventos',
    imagens: 'Imagens',
    midias: 'Vídeos e lives',
    musicas: 'Músicas',
    usuarios: 'Usuários'
};

function iniciaisUsuario(nome, email) {
    const partes = String(nome || '').trim().split(/\s+/).filter(Boolean);
    if (partes.length >= 2) return `${partes[0][0]}${partes.at(-1)[0]}`;
    return (partes[0]?.slice(0, 2) || String(email || '').slice(0, 2) || 'US');
}

function formatarDataHoraUsuario(valor) {
    if (!valor) return 'Ainda não acessou';
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return 'Ainda não acessou';
    return data.toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short'
    });
}

function rotuloPapelUsuario(papel) {
    if (papel === 'superadmin') return 'Administrador';
    if (papel === 'admin') return 'Administrador';
    return 'Usuário comum';
}

function renderizarUsuarios() {
    const lista = $('#lista-usuarios');
    const usuarios = [...estado.usuariosCadastrados].sort((a, b) =>
        String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR')
    );

    $('#total-usuarios').textContent = `${usuarios.length} usuário${usuarios.length === 1 ? '' : 's'}`;
    if (!usuarios.length) {
        lista.innerHTML = '<div class="vazio">Nenhuma conta cadastrada.</div>';
        return;
    }

    lista.innerHTML = usuarios.map(usuario => {
        const permissoes = usuario.papel === 'superadmin'
            ? 'Acesso total'
            : (usuario.permissoes || [])
                .filter(item => item !== 'visao-geral')
                .map(item => ROTULOS_PERMISSOES[item] || item)
                .join(', ') || 'Somente visão geral';
        const ehProprio = usuario.uid === estado.perfilUsuario?.uid;
        const protegido = usuario.papel === 'superadmin';

        return `
            <article class="usuario-item">
                <div class="usuario-avatar" aria-hidden="true">${escaparHTML(iniciaisUsuario(usuario.nome, usuario.email))}</div>
                <div class="usuario-dados">
                    <h4>${escaparHTML(usuario.nome || 'Usuário sem nome')}</h4>
                    <p>${escaparHTML(usuario.email)}</p>
                    <div class="usuario-selos">
                        <span class="status ${usuario.ativo !== false ? 'status-ativo' : 'status-inativo'}">${usuario.ativo !== false ? 'Ativo' : 'Bloqueado'}</span>
                        <span class="status">${escaparHTML(rotuloPapelUsuario(usuario.papel))}</span>
                        ${usuario.primeiroAcesso ? '<span class="status status-inativo">Primeiro acesso pendente</span>' : ''}
                    </div>
                    <p style="margin-top:6px" title="${escaparHTML(permissoes)}">${escaparHTML(permissoes)}</p>
                    <p style="margin-top:3px">Último acesso: ${escaparHTML(formatarDataHoraUsuario(usuario.ultimoAcesso))}</p>
                </div>
                <div class="usuario-acoes">
                    ${protegido ? '' : `<button type="button" data-acao-usuario="editar" data-id="${escaparHTML(usuario.uid)}">Editar</button>`}
                    ${protegido || ehProprio ? '' : `<button type="button" data-acao-usuario="senha" data-id="${escaparHTML(usuario.uid)}">Nova senha temporária</button>`}
                    ${protegido || ehProprio ? '' : `<button type="button" class="${usuario.ativo !== false ? 'perigo' : ''}" data-acao-usuario="alternar" data-id="${escaparHTML(usuario.uid)}">${usuario.ativo !== false ? 'Bloquear' : 'Reativar'}</button>`}
                </div>
            </article>
        `;
    }).join('');
}

async function carregarUsuarios() {
    if (!temPermissao('usuarios')) return;
    const lista = $('#lista-usuarios');
    lista.innerHTML = '<div class="vazio">Carregando usuários...</div>';
    esconderMensagem($('#usuario-mensagem'));
    $('#usuarios-configuracao-aviso').classList.add('oculto');

    try {
        const retorno = await chamarApiUsuarios({ acao: 'listar' });
        estado.usuariosCadastrados = Array.isArray(retorno.usuarios) ? retorno.usuarios : [];
        estado.usuariosCarregados = true;
        renderizarUsuarios();
    } catch (erro) {
        estado.usuariosCarregados = false;
        lista.innerHTML = '<div class="vazio">Não foi possível carregar as contas.</div>';
        if (erro.status === 503) {
            const aviso = $('#usuarios-configuracao-aviso');
            aviso.textContent = erro.message;
            aviso.classList.remove('oculto');
        } else {
            mostrarMensagem($('#usuario-mensagem'), erro.message);
        }
    }
}

function gerarSenhaTemporaria() {
    const caracteres = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const valores = new Uint32Array(10);
    window.crypto.getRandomValues(valores);
    const parte = Array.from(valores, valor => caracteres[valor % caracteres.length]).join('');
    return `Mural-${parte}!`;
}

function permissoesFormularioUsuario() {
    return Array.from(document.querySelectorAll('input[name="usuario-permissao"]:checked'))
        .map(campo => campo.value);
}

function marcarPermissoesUsuario(permissoes) {
    const liberadas = new Set(['visao-geral', ...(permissoes || [])]);
    document.querySelectorAll('input[name="usuario-permissao"]').forEach(campo => {
        campo.checked = liberadas.has(campo.value);
    });
}

function limparFormularioUsuario() {
    usuarioForm.reset();
    $('#usuario-id').value = '';
    $('#usuario-email-cadastro').disabled = false;
    $('#senha-temporaria-campo').classList.remove('oculto');
    $('#usuario-senha-temporaria').required = true;
    $('#usuario-papel').value = 'usuario';
    $('#usuario-form-titulo').textContent = 'Novo usuário';
    $('#usuario-salvar-botao').textContent = 'Criar usuário';
    $('#usuario-cancelar-botao').classList.add('oculto');
    marcarPermissoesUsuario(['visao-geral', 'eventos']);
    esconderMensagem($('#usuario-mensagem'));
}

function editarUsuario(uid) {
    const usuario = estado.usuariosCadastrados.find(item => item.uid === uid);
    if (!usuario || usuario.papel === 'superadmin') return;
    $('#usuario-id').value = usuario.uid;
    $('#usuario-nome').value = usuario.nome || '';
    $('#usuario-email-cadastro').value = usuario.email || '';
    $('#usuario-email-cadastro').disabled = true;
    $('#usuario-papel').value = usuario.papel === 'admin' ? 'admin' : 'usuario';
    $('#senha-temporaria-campo').classList.add('oculto');
    $('#usuario-senha-temporaria').required = false;
    $('#usuario-senha-temporaria').value = '';
    $('#usuario-form-titulo').textContent = 'Editar usuário';
    $('#usuario-salvar-botao').textContent = 'Salvar permissões';
    $('#usuario-cancelar-botao').classList.remove('oculto');
    marcarPermissoesUsuario(usuario.permissoes);
    usuarioForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function alternarUsuario(uid) {
    const usuario = estado.usuariosCadastrados.find(item => item.uid === uid);
    if (!usuario) return;
    const ativar = usuario.ativo === false;
    const verbo = ativar ? 'reativar' : 'bloquear';
    if (!window.confirm(`Deseja ${verbo} o acesso de ${usuario.nome}?`)) return;

    try {
        await chamarApiUsuarios({ acao: 'alternar', uid, ativo: ativar });
        estado.usuariosCarregados = false;
        await carregarUsuarios();
        mostrarMensagem($('#usuario-mensagem'), `Usuário ${ativar ? 'reativado' : 'bloqueado'} com sucesso.`, 'sucesso');
    } catch (erro) {
        mostrarMensagem($('#usuario-mensagem'), erro.message);
    }
}

async function redefinirSenhaUsuario(uid) {
    const usuario = estado.usuariosCadastrados.find(item => item.uid === uid);
    if (!usuario) return;
    const sugestao = gerarSenhaTemporaria();
    const senha = window.prompt(
        `Defina a senha temporária de ${usuario.nome}. A pessoa deverá trocá-la no próximo login:`,
        sugestao
    );
    if (senha === null) return;
    if (senha.length < 8) {
        mostrarMensagem($('#usuario-mensagem'), 'A senha temporária precisa ter pelo menos 8 caracteres.');
        return;
    }

    try {
        await chamarApiUsuarios({
            acao: 'redefinir-senha',
            uid,
            senhaTemporaria: senha
        });
        estado.usuariosCarregados = false;
        await carregarUsuarios();
        mostrarMensagem(
            $('#usuario-mensagem'),
            'Senha temporária definida. Entregue-a diretamente ao usuário; ela não será exibida novamente.',
            'sucesso'
        );
    } catch (erro) {
        mostrarMensagem($('#usuario-mensagem'), erro.message);
    }
}

function vincularUsuarios() {
    usuarioForm.addEventListener('submit', async evento => {
        evento.preventDefault();
        esconderMensagem($('#usuario-mensagem'));
        const uid = $('#usuario-id').value;
        const senhaTemporaria = $('#usuario-senha-temporaria').value;
        const dados = {
            acao: uid ? 'atualizar' : 'criar',
            uid,
            nome: $('#usuario-nome').value.trim(),
            email: $('#usuario-email-cadastro').value.trim(),
            papel: $('#usuario-papel').value,
            permissoes: permissoesFormularioUsuario(),
            senhaTemporaria
        };

        if (!uid && senhaTemporaria.length < 8) {
            mostrarMensagem($('#usuario-mensagem'), 'A senha temporária precisa ter pelo menos 8 caracteres.');
            return;
        }

        const botao = $('#usuario-salvar-botao');
        botao.disabled = true;
        botao.textContent = uid ? 'Salvando...' : 'Criando...';
        try {
            await chamarApiUsuarios(dados);
            limparFormularioUsuario();
            estado.usuariosCarregados = false;
            await carregarUsuarios();
            mostrarMensagem(
                $('#usuario-mensagem'),
                uid
                    ? 'Permissões atualizadas. Elas valerão na próxima renovação da sessão do usuário.'
                    : 'Usuário criado. Entregue diretamente a senha temporária que você definiu.',
                'sucesso'
            );
        } catch (erro) {
            mostrarMensagem($('#usuario-mensagem'), erro.message);
        } finally {
            botao.disabled = false;
            botao.textContent = $('#usuario-id').value ? 'Salvar permissões' : 'Criar usuário';
        }
    });

    $('#gerar-senha-botao').addEventListener('click', () => {
        const campo = $('#usuario-senha-temporaria');
        campo.value = gerarSenhaTemporaria();
        campo.focus();
        campo.select();
    });

    $('#usuario-papel').addEventListener('change', () => {
        if ($('#usuario-id').value) return;
        marcarPermissoesUsuario(
            $('#usuario-papel').value === 'admin'
                ? PERMISSOES_ADMIN
                : ['visao-geral', 'eventos']
        );
    });

    $('#usuario-cancelar-botao').addEventListener('click', limparFormularioUsuario);

    $('#lista-usuarios').addEventListener('click', evento => {
        const botao = evento.target.closest('button[data-acao-usuario]');
        if (!botao) return;
        if (botao.dataset.acaoUsuario === 'editar') editarUsuario(botao.dataset.id);
        if (botao.dataset.acaoUsuario === 'alternar') alternarUsuario(botao.dataset.id);
        if (botao.dataset.acaoUsuario === 'senha') redefinirSenhaUsuario(botao.dataset.id);
    });
}

export { carregarUsuarios, limparFormularioUsuario, vincularUsuarios };
