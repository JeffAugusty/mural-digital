import { criarCadastroDeImagem } from './imagens-cadastro.mjs';
import { editorAlbuns } from "./albuns.mjs";
import {
    enviarImagemParaR2, excluirArquivoDaImagem, excluirImagemR2, otimizarImagemParaTv,
} from "./armazenamento.mjs";
import { criarIdImagem, validarArquivoImagem } from "./arquivos.mjs";
import { ID_CONFIGURACAO_IMAGENS } from "./documentos.mjs";
import { estado } from "./estado.mjs";
import { db, doc, onSnapshot, serverTimestamp, setDoc } from "./firebase.mjs";
import { escaparHTML, formatarData } from "./formatacao.mjs";
import { $, esconderMensagem, imagemForm, mostrarMensagem } from "./interface.mjs";
import { renderizarProgramacao } from "./programacao.mjs";

let urlPreviewImagem = '';

function liberarPreviewImagem() {
    if (urlPreviewImagem.startsWith('blob:')) {
        URL.revokeObjectURL(urlPreviewImagem);
    }
    urlPreviewImagem = '';
}

function mostrarPreviewImagem(url, nome = 'Prévia da imagem') {
    liberarPreviewImagem();
    urlPreviewImagem = url || '';

    const area = $('#imagem-preview');
    if (!url) {
        area.innerHTML = '<span>Prévia da imagem</span>';
        return;
    }

    const imagem = document.createElement('img');
    imagem.src = url;
    imagem.alt = nome;
    area.replaceChildren(imagem);
}

function limparFormularioImagem() {
    imagemForm.reset();
    $('#imagem-id').value = '';
    $('#imagem-url-atual').value = '';
    $('#imagem-ativa').checked = true;
    $('#imagem-duracao').value = 15;
    $('#imagem-ordem').value = 0;
    $('#imagem-form-titulo').textContent = 'Nova imagem';
    $('#imagem-salvar-botao').textContent = 'Enviar imagem';
    $('#imagem-cancelar-botao').classList.add('oculto');
    mostrarPreviewImagem('');
}

function periodoImagem(item) {
    const inicio = item.exibirDesde
        ? formatarData(item.exibirDesde)
        : 'sem data inicial';
    const fim = item.exibirAte
        ? formatarData(item.exibirAte)
        : 'sem data final';
    return `${inicio} até ${fim}`;
}

function renderizarImagens() {
    const lista = $('#lista-imagens');
    const ordenadas = [...estado.imagens].sort((a, b) =>
        (Number(a.ordem || 0) - Number(b.ordem || 0)) ||
        String(a.nome || '').localeCompare(String(b.nome || ''))
    );

    $('#total-imagens').textContent = `${ordenadas.length} imagem${ordenadas.length === 1 ? '' : 'ns'}`;
    $('#resumo-imagens').textContent = ordenadas.length;

    if (!ordenadas.length) {
        lista.innerHTML = '<div class="vazio">Nenhuma imagem cadastrada. Envie a primeira pelo formulário.</div>';
        return;
    }

    lista.innerHTML = ordenadas.map(item => `
        <article class="imagem-item">
            <div class="imagem-miniatura">
                <img src="${escaparHTML(item.url)}" alt="${escaparHTML(item.nome || 'Imagem do mural')}" loading="lazy">
            </div>
            <div class="imagem-dados">
                <h4>${escaparHTML(item.nome || 'Imagem sem nome')}</h4>
                <div class="imagem-status-linha">
                    <span class="status ${item.ativo !== false ? 'status-ativo' : 'status-inativo'}">
                        ${item.ativo !== false ? 'Ativa' : 'Inativa'}
                    </span>
                </div>
                <p>${Number(item.duracao || 15)} segundos na TV</p>
                <p>${escaparHTML(periodoImagem(item))}</p>
            </div>
            <div class="imagem-acoes">
                <button type="button" data-acao-imagem="editar" data-id="${item.id}">Editar/Substituir</button>
                <button type="button" data-acao-imagem="alternar" data-id="${item.id}">
                    ${item.ativo !== false ? 'Desativar' : 'Ativar'}
                </button>
                <button type="button" class="excluir" data-acao-imagem="excluir" data-id="${item.id}">Excluir</button>
            </div>
        </article>
    `).join('');
}

async function salvarListaImagens(novaLista) {
    await setDoc(
        doc(db, 'eventos', ID_CONFIGURACAO_IMAGENS),
        {
            tipo: 'configuracao-imagens',
            imagens: novaLista,
            atualizadoEm: serverTimestamp()
        },
        { merge: true }
    );
}

function iniciarEscutaImagens() {
    if (estado.pararEscutaImagens) estado.pararEscutaImagens();

    estado.pararEscutaImagens = onSnapshot(
        doc(db, 'eventos', ID_CONFIGURACAO_IMAGENS),
        documento => {
            const dados = documento.exists() ? documento.data() : {};
            estado.imagens = Array.isArray(dados.imagens) ? dados.imagens : [];
            estado.albuns = Array.isArray(dados.albuns) ? dados.albuns : [];
            editorAlbuns.carregar(estado.albuns);
            renderizarImagens();
            renderizarProgramacao();
        },
        erro => {
            $('#lista-imagens').innerHTML = `<div class="mensagem mensagem-erro">Erro ao carregar imagens: ${escaparHTML(erro.message)}</div>`;
        }
    );
}

function editarImagem(id) {
    const item = estado.imagens.find(imagem => imagem.id === id);
    if (!item) return;

    $('#imagem-id').value = item.id;
    $('#imagem-url-atual').value = item.url || '';
    $('#imagem-nome').value = item.nome || '';
    $('#imagem-ativa').checked = item.ativo !== false;
    $('#imagem-exibir-desde').value = item.exibirDesde || '';
    $('#imagem-exibir-ate').value = item.exibirAte || '';
    $('#imagem-duracao').value = item.duracao || 15;
    $('#imagem-ordem').value = item.ordem || 0;
    $('#imagem-arquivo').value = '';
    $('#imagem-form-titulo').textContent = 'Editar ou substituir imagem';
    $('#imagem-salvar-botao').textContent = 'Salvar alterações';
    $('#imagem-cancelar-botao').classList.remove('oculto');
    mostrarPreviewImagem(item.url, item.nome);
    $('#imagem-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function alternarImagem(id) {
    const novaLista = estado.imagens.map(item =>
        item.id === id
            ? { ...item, ativo: item.ativo === false }
            : item
    );

    try {
        await salvarListaImagens(novaLista);
        mostrarMensagem($('#imagem-mensagem'), 'Situação da imagem atualizada.', 'sucesso');
    } catch (erro) {
        mostrarMensagem($('#imagem-mensagem'), `Não foi possível atualizar: ${erro.message}`);
    }
}

async function excluirImagem(id) {
    const item = estado.imagens.find(imagem => imagem.id === id);
    if (!item || !window.confirm(`Excluir definitivamente a imagem “${item.nome}”?`)) return;

    try {
        await salvarListaImagens(estado.imagens.filter(imagem => imagem.id !== id));

        try {
            await excluirArquivoDaImagem(item);
        } catch (erroExclusao) {
            console.warn('A imagem saiu do mural, mas o arquivo não foi removido do armazenamento:', erroExclusao);
        }

        if ($('#imagem-id').value === id) limparFormularioImagem();
        mostrarMensagem($('#imagem-mensagem'), 'Imagem excluída com sucesso.', 'sucesso');
    } catch (erro) {
        mostrarMensagem($('#imagem-mensagem'), `Não foi possível excluir: ${erro.message}`);
    }
}

function vincularImagens() {
    $('#imagem-arquivo').addEventListener('change', evento => {
        const arquivo = evento.target.files[0];
        const erro = validarArquivoImagem(arquivo);

        if (erro) {
            mostrarMensagem($('#imagem-mensagem'), erro);
            evento.target.value = '';
            mostrarPreviewImagem(
                $('#imagem-url-atual').value,
                $('#imagem-nome').value
            );
            return;
        }

        esconderMensagem($('#imagem-mensagem'));
        if (!arquivo) {
            mostrarPreviewImagem(
                $('#imagem-url-atual').value,
                $('#imagem-nome').value
            );
            return;
        }

        if (!$('#imagem-nome').value.trim()) {
            $('#imagem-nome').value = arquivo.name.replace(/\.[^.]+$/, '');
        }

        mostrarPreviewImagem(
            URL.createObjectURL(arquivo),
            arquivo.name
        );
    });

    imagemForm.addEventListener('submit', criarCadastroDeImagem({
        $, estado, esconderMensagem, mostrarMensagem, validarArquivoImagem, criarIdImagem,
        otimizarImagemParaTv, enviarImagemParaR2, salvarListaImagens, excluirArquivoDaImagem,
        excluirImagemR2, limparFormularioImagem
    }));

    $('#lista-imagens').addEventListener('click', evento => {
        const botao = evento.target.closest('button[data-acao-imagem]');
        if (!botao) return;
        if (botao.dataset.acaoImagem === 'editar') editarImagem(botao.dataset.id);
        if (botao.dataset.acaoImagem === 'alternar') alternarImagem(botao.dataset.id);
        if (botao.dataset.acaoImagem === 'excluir') excluirImagem(botao.dataset.id);
    });

    $('#imagem-cancelar-botao').addEventListener('click', limparFormularioImagem);
}

export { iniciarEscutaImagens, limparFormularioImagem, vincularImagens };
