import { excluirArquivoDato } from "./armazenamento.mjs";
import { salvarListaMidias } from "./dados-midias.mjs";
import { ID_CONFIGURACAO_MIDIAS_YOUTUBE } from "./documentos.mjs";
import { estado } from "./estado.mjs";
import { db, doc, serverTimestamp, setDoc } from "./firebase.mjs";
import { escaparHTML } from "./formatacao.mjs";
import { $, esconderMensagem, interacaoMusicaForm, mostrarMensagem, musicaForm } from "./interface.mjs";
import {
    criarIdMidia, extrairIdYoutube, obterCapaYoutube, periodoMidia, urlCapaYoutube,
} from "./midias.mjs";
import { temPermissao } from "./permissoes.mjs";

let salvandoMusicasTV = false;

let urlPreviewCapaMusica = '';

function normalizarConfiguracaoInteracaoMusica(dados = {}) {
    return {
        ativo: dados.ativo === true,
        linkFormulario: String(dados.linkFormulario || '').trim(),
        duracao: Math.min(60, Math.max(5, Number(dados.duracao) || 15)),
        corPrincipal: /^#[0-9a-f]{6}$/i.test(dados.corPrincipal || '')
            ? dados.corPrincipal.toUpperCase()
            : '#004A8F',
        corSecundaria: /^#[0-9a-f]{6}$/i.test(dados.corSecundaria || '')
            ? dados.corSecundaria.toUpperCase()
            : '#0077C8'
    };
}

function preencherConfiguracaoInteracaoMusica() {
    const dados = normalizarConfiguracaoInteracaoMusica(
        estado.configuracaoInteracaoMusica
    );

    $('#interacao-musica-status').textContent = dados.ativo ? 'Ativada' : 'Desativada';
    $('#interacao-musica-ativa').checked = dados.ativo;
    $('#interacao-musica-link').value = dados.linkFormulario;
    $('#interacao-musica-duracao').value = dados.duracao;
    $('#interacao-musica-cor-principal').value = dados.corPrincipal.toLowerCase();
    $('#interacao-musica-cor-secundaria').value = dados.corSecundaria.toLowerCase();
}

function atualizarPreviewMusica() {
    const area = $('#musica-preview');
    const capa = area.querySelector('.musica-preview-capa');
    const imagemAnterior = capa.querySelector('img');

    if (imagemAnterior) imagemAnterior.remove();

    area.style.background = `linear-gradient(135deg, ${$('#musica-cor-principal').value}, ${$('#musica-cor-secundaria').value})`;
    $('#musica-preview-titulo').textContent = $('#musica-titulo').value.trim() || 'Nome da música';
    $('#musica-preview-artista').textContent = $('#musica-artista').value.trim() || 'Nome do artista';

    const videoId = extrairIdYoutube($('#musica-youtube-url').value.trim());
    urlPreviewCapaMusica = $('#musica-capa-url-atual').value ||
        (videoId ? urlCapaYoutube(videoId) : '');

    if (!urlPreviewCapaMusica) return;

    const imagem = document.createElement('img');
    imagem.src = urlPreviewCapaMusica;
    imagem.alt = 'Imagem de capa da música';
    capa.prepend(imagem);
}

function limparFormularioMusica() {
    if (urlPreviewCapaMusica.startsWith('blob:')) {
        URL.revokeObjectURL(urlPreviewCapaMusica);
    }

    urlPreviewCapaMusica = '';
    musicaForm.reset();
    $('#musica-id').value = '';
    $('#musica-capa-url-atual').value = '';
    $('#musica-capa-dato-id-atual').value = '';
    $('#musica-audio-url-atual').value = '';
    $('#musica-audio-dato-id-atual').value = '';
    $('#musica-youtube-url').value = '';
    $('#musica-ativa').checked = true;
    $('#musica-ordem').value = 0;
    $('#musica-cor-principal').value = '#121212';
    $('#musica-cor-secundaria').value = '#1db954';
    $('#musica-form-titulo').textContent = 'Nova música';
    $('#musica-salvar-botao').textContent = 'Adicionar música';
    $('#musica-cancelar-botao').classList.remove('oculto');
    $('#musica-cancelar-botao').textContent = 'Cancelar';
    musicaForm.classList.add('oculto');
    $('#musica-nova-botao').setAttribute('aria-expanded', 'false');
    esconderMensagem($('#musica-mensagem'));
    atualizarPreviewMusica();
}

function renderizarMusicasYoutube() {
    const lista = $('#lista-musicas');
    const ordenadas = estado.midiasYoutube
        .filter(item => item.tipo === 'musica')
        .sort((a, b) =>
            (Number(a.ordem || 0) - Number(b.ordem || 0)) ||
            String(a.titulo || '').localeCompare(String(b.titulo || ''))
        );

    $('#total-musicas').textContent = `${ordenadas.length} música${ordenadas.length === 1 ? '' : 's'}`;
    $('#resumo-musicas').textContent = ordenadas.length;

    $('#musica-busca-total').textContent = '';
    if (!ordenadas.length) {
        lista.innerHTML = '<div class="vazio">Nenhuma música cadastrada.</div>';
        return;
    }

    const normalizar = texto => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const busca = normalizar($('#musica-busca').value.trim());
    const filtradas = ordenadas.filter(item => normalizar(`${item.titulo} ${item.artista}`).includes(busca));
    $('#musica-busca-total').textContent = busca ? `(${filtradas.length} de ${ordenadas.length})` : '';
    if (!filtradas.length) {
        lista.innerHTML = '<div class="vazio">Nenhuma música encontrada.</div>';
        return;
    }
    lista.innerHTML = filtradas.map(item => {
        const miniatura = item.capaUrl || '';
        const youtubePronto = Boolean(extrairIdYoutube(item.url || item.link));
        const audioLegado = !youtubePronto && Boolean(item.audioUrl);
        const capaPronta = Boolean(item.capaDatoId && item.capaUrl);

        return `
            <article class="imagem-item">
                <div class="imagem-miniatura midia-miniatura musica-miniatura">
                    ${miniatura ? `<img src="${miniatura}" alt="${escaparHTML(item.titulo || 'Música')}" loading="lazy">` : ''}
                </div>
                <div class="imagem-dados">
                    <h4>${escaparHTML(item.titulo || 'Música sem título')}</h4>
                    <p>${escaparHTML(item.artista || 'Artista não informado')}</p>
                    <div class="imagem-status-linha">
                        <span class="status ${item.ativo !== false ? 'status-ativo' : 'status-inativo'}">
                            ${item.ativo !== false ? 'Ativa' : 'Inativa'}
                        </span>
                        <span class="status ${youtubePronto || audioLegado ? 'status-ativo' : 'status-inativo'}">
                            ${youtubePronto ? 'YouTube pronto' : audioLegado ? 'Áudio atual' : 'Informar YouTube'}
                        </span>
                    </div>
                    ${item.inicio || item.fim ? `<p>${escaparHTML(periodoMidia(item))}</p>` : ''}
                </div>
                <div class="imagem-acoes">
                    <button type="button" data-acao-musica="editar" data-id="${item.id}">Editar</button>
                    <button type="button" data-acao-musica="alternar" data-id="${item.id}">
                        ${item.ativo !== false ? 'Desativar' : 'Ativar'}
                    </button>
                    <button type="button" class="excluir" data-acao-musica="excluir" data-id="${item.id}">Excluir</button>
                </div>
            </article>
        `;
    }).join('');
}

function editarMusica(id) {
    const item = estado.midiasYoutube.find(musica => musica.id === id && musica.tipo === 'musica');
    if (!item) return;

    if (urlPreviewCapaMusica.startsWith('blob:')) {
        URL.revokeObjectURL(urlPreviewCapaMusica);
    }
    urlPreviewCapaMusica = item.capaUrl || '';

    $('#musica-id').value = item.id;
    $('#musica-capa-url-atual').value = item.capaUrl || '';
    $('#musica-capa-dato-id-atual').value = item.capaDatoId || '';
    $('#musica-audio-url-atual').value = item.audioUrl || '';
    $('#musica-audio-dato-id-atual').value = item.audioDatoId || '';
    $('#musica-ativa').checked = item.ativo !== false;
    $('#musica-titulo').value = item.titulo || '';
    $('#musica-artista').value = item.artista || '';
    $('#musica-youtube-url').value = item.url || item.link || '';
    $('#musica-inicio').value = item.inicio || '';
    $('#musica-fim').value = item.fim || '';
    $('#musica-ordem').value = item.ordem || 0;
    $('#musica-cor-principal').value = (item.corPrincipal || '#121212').toLowerCase();
    $('#musica-cor-secundaria').value = (item.corSecundaria || '#1DB954').toLowerCase();
    $('#musica-form-titulo').textContent = 'Editar música';
    $('#musica-salvar-botao').textContent = 'Salvar alterações';
    $('#musica-cancelar-botao').classList.remove('oculto');
    atualizarPreviewMusica();
    musicaForm.classList.remove('oculto');
    $('#musica-nova-botao').setAttribute('aria-expanded', 'true');
    musicaForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function alternarMusica(id) {
    const agora = new Date().toISOString();
    const novaLista = estado.midiasYoutube.map(item =>
        item.id === id && item.tipo === 'musica'
            ? { ...item, ativo: item.ativo === false, atualizadoEm: agora }
            : item
    );

    try {
        await salvarListaMidias(novaLista);
        mostrarMensagem($('#musica-mensagem'), 'Situação da música atualizada.', 'sucesso');
    } catch (erro) {
        mostrarMensagem($('#musica-mensagem'), `Não foi possível atualizar: ${erro.message}`);
    }
}

async function excluirMusica(id) {
    const item = estado.midiasYoutube.find(musica => musica.id === id && musica.tipo === 'musica');
    if (!item || !window.confirm(`Excluir definitivamente “${item.titulo}”?`)) return;

    try {
        await salvarListaMidias(estado.midiasYoutube.filter(musica => musica.id !== id));

        for (const uploadId of [item.capaDatoId, item.audioDatoId].filter(Boolean)) {
            try {
                await excluirArquivoDato(uploadId);
            } catch (erroExclusao) {
                console.warn('O registro foi excluído, mas um arquivo não pôde ser removido do DatoCMS:', erroExclusao);
            }
        }

        if ($('#musica-id').value === id) limparFormularioMusica();
        mostrarMensagem($('#musica-mensagem'), 'Música excluída com sucesso.', 'sucesso');
    } catch (erro) {
        mostrarMensagem($('#musica-mensagem'), `Não foi possível excluir: ${erro.message}`);
    }
}

function atualizarBotaoMusicasTV() {
    const botao = $('#musicas-tv-botao');
    botao.disabled = salvandoMusicasTV;
    botao.textContent = salvandoMusicasTV ? 'Salvando...' : estado.musicasHabilitadas ? 'Pausar músicas na TV' : 'Ativar músicas na TV';
    botao.setAttribute('aria-pressed', String(estado.musicasHabilitadas));
}

function vincularMusicas() {
    interacaoMusicaForm.addEventListener('submit', async evento => {
        evento.preventDefault();
        esconderMensagem($('#interacao-musica-mensagem'));

        const ativo = $('#interacao-musica-ativa').checked;
        const linkInformado = $('#interacao-musica-link').value.trim();
        let linkFormulario = '';

        if (linkInformado) {
            try {
                const url = new URL(linkInformado);
                if (!['https:', 'http:'].includes(url.protocol)) throw new Error();
                linkFormulario = url.href;
            } catch {
                mostrarMensagem(
                    $('#interacao-musica-mensagem'),
                    'Informe um link válido do formulário, começando com https://.'
                );
                return;
            }
        }

        if (ativo && !linkFormulario) {
            mostrarMensagem(
                $('#interacao-musica-mensagem'),
                'Cole o link do formulário antes de ativar a chamada.'
            );
            return;
        }

        const novaConfiguracao = normalizarConfiguracaoInteracaoMusica({
            ativo,
            linkFormulario,
            duracao: $('#interacao-musica-duracao').value,
            corPrincipal: $('#interacao-musica-cor-principal').value,
            corSecundaria: $('#interacao-musica-cor-secundaria').value
        });
        const botao = $('#interacao-musica-salvar-botao');

        botao.disabled = true;
        botao.textContent = 'Salvando...';

        try {
            await setDoc(
                doc(db, 'eventos', ID_CONFIGURACAO_MIDIAS_YOUTUBE),
                {
                    tipo: 'configuracao-videos',
                    interacaoMusica: novaConfiguracao,
                    atualizadoEm: serverTimestamp()
                },
                { merge: true }
            );

            estado.configuracaoInteracaoMusica = novaConfiguracao;
            preencherConfiguracaoInteracaoMusica();
            mostrarMensagem(
                $('#interacao-musica-mensagem'),
                ativo
                    ? 'Chamada interativa ativada com sucesso.'
                    : 'Configuração salva. A chamada está desativada.',
                'sucesso'
            );
        } catch (erro) {
            mostrarMensagem(
                $('#interacao-musica-mensagem'),
                `Não foi possível salvar a interação: ${erro.message}`
            );
        } finally {
            botao.disabled = false;
            botao.textContent = 'Salvar interação';
        }
    });

    musicaForm.addEventListener('submit', async evento => {
        evento.preventDefault();
        esconderMensagem($('#musica-mensagem'));

        const idAtual = $('#musica-id').value;
        const itemAtual = estado.midiasYoutube.find(item => item.id === idAtual && item.tipo === 'musica');
        const titulo = $('#musica-titulo').value.trim();
        const artista = $('#musica-artista').value.trim();
        const linkYoutube = $('#musica-youtube-url').value.trim();
        const inicio = $('#musica-inicio').value;
        const fim = $('#musica-fim').value;
        const videoId = extrairIdYoutube(linkYoutube);

        if (!titulo || !artista) {
            mostrarMensagem($('#musica-mensagem'), 'Informe o nome da música e o artista.');
            return;
        }

        if (!videoId) {
            mostrarMensagem($('#musica-mensagem'), 'Informe um link válido de vídeo do YouTube.');
            return;
        }

        if (inicio && fim && inicio > fim) {
            mostrarMensagem($('#musica-mensagem'), 'O início da exibição não pode ser posterior ao encerramento.');
            return;
        }

        const botao = $('#musica-salvar-botao');
        const agora = new Date().toISOString();
        const id = itemAtual ? itemAtual.id : criarIdMidia();
        const audioDatoAnteriorId = itemAtual?.audioDatoId || '';
        let capaUrl = itemAtual?.capaUrl || '';
        let capaDatoId = itemAtual?.capaDatoId || '';
        let capaDatoPath = itemAtual?.capaDatoPath || '';
        let audioUrl = itemAtual?.audioUrl || '';
        let audioDatoId = audioDatoAnteriorId;
        let audioDatoPath = itemAtual?.audioDatoPath || '';

        botao.disabled = true;
        botao.textContent = 'Preparando capa...';

        try {
            if (!capaUrl) {
                capaUrl = await obterCapaYoutube(videoId);
                capaDatoId = '';
                capaDatoPath = '';
            }

             botao.textContent = 'Salvando...';

            const novaMusica = {
                id,
                titulo,
                artista,
                capaUrl,
                capaDatoId,
                capaDatoPath,
                audioUrl,
                audioDatoId,
                audioDatoPath,
                url: linkYoutube,
                link: linkYoutube,
                provedorAudio: 'youtube',
                tipo: 'musica',
                comSom: true,
                ativo: $('#musica-ativa').checked,
                inicio,
                fim,
                ordem: Math.max(0, Number($('#musica-ordem').value) || 0),
                corPrincipal: $('#musica-cor-principal').value.toUpperCase(),
                corSecundaria: $('#musica-cor-secundaria').value.toUpperCase(),
                criadoEm: itemAtual?.criadoEm || agora,
                atualizadoEm: agora
            };

            const novaLista = itemAtual
                ? estado.midiasYoutube.map(item => item.id === id ? novaMusica : item)
                : [...estado.midiasYoutube, novaMusica];

            await salvarListaMidias(novaLista);

            limparFormularioMusica();
            mostrarMensagem(
                $('#musica-mensagem'),
                itemAtual ? 'Música atualizada com sucesso.' : 'Música adicionada com sucesso.',
                'sucesso'
            );
        } catch (erro) {
            mostrarMensagem($('#musica-mensagem'), `Não foi possível salvar: ${erro.message}`);
        } finally {
            botao.disabled = false;
            botao.textContent = $('#musica-id').value ? 'Salvar alterações' : 'Adicionar música';
        }
    });

    $('#musicas-tv-botao').addEventListener('click', async () => {
        if (!temPermissao('musicas') || salvandoMusicasTV) return;
        const novoEstado = !estado.musicasHabilitadas;
        salvandoMusicasTV = true;
        atualizarBotaoMusicasTV();
        try {
            await setDoc(doc(db, 'eventos', ID_CONFIGURACAO_MIDIAS_YOUTUBE), {
                tipo: 'configuracao-videos', musicasHabilitadas: novoEstado, atualizadoEm: serverTimestamp()
            }, { merge:true });
            estado.musicasHabilitadas = novoEstado;
            mostrarMensagem($('#musica-mensagem'), novoEstado ? 'Músicas ativadas na TV.' : 'Músicas pausadas na TV.', 'sucesso');
        } catch (erro) {
            mostrarMensagem($('#musica-mensagem'), `Não foi possível alterar: ${erro.message}`);
        } finally {
            salvandoMusicasTV = false;
            atualizarBotaoMusicasTV();
        }
    });

    $('#musica-busca').addEventListener('input', renderizarMusicasYoutube);

    $('#musica-nova-botao').addEventListener('click', () => {
        if (!musicaForm.classList.contains('oculto')) {
            $('#musica-titulo').focus();
            return;
        }
        limparFormularioMusica();
        musicaForm.classList.remove('oculto');
        $('#musica-nova-botao').setAttribute('aria-expanded', 'true');
        $('#musica-titulo').focus();
    });

    $('#lista-musicas').addEventListener('click', evento => {
        const botao = evento.target.closest('button[data-acao-musica]');
        if (!botao) return;
        if (botao.dataset.acaoMusica === 'editar') editarMusica(botao.dataset.id);
        if (botao.dataset.acaoMusica === 'alternar') alternarMusica(botao.dataset.id);
        if (botao.dataset.acaoMusica === 'excluir') excluirMusica(botao.dataset.id);
    });

    $('#musica-cancelar-botao').addEventListener('click', limparFormularioMusica);

    musicaForm.addEventListener('input', atualizarPreviewMusica);

    musicaForm.addEventListener('change', atualizarPreviewMusica);
}

export {
    atualizarBotaoMusicasTV, limparFormularioMusica, normalizarConfiguracaoInteracaoMusica,
    preencherConfiguracaoInteracaoMusica, renderizarMusicasYoutube, vincularMusicas,
};
