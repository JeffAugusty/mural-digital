import { enviarVideoParaR2, excluirArquivoDato, excluirVideoR2 } from "./armazenamento.mjs";
import { validarArquivoVideo } from "./arquivos.mjs";
import { salvarListaMidias } from "./dados-midias.mjs";
import { estado } from "./estado.mjs";
import { escaparHTML } from "./formatacao.mjs";
import { $, esconderMensagem, midiaForm, mostrarMensagem } from "./interface.mjs";
import { criarIdMidia, extrairIdYoutube, midiaUsaArquivo, periodoMidia } from "./midias.mjs";

let urlPreviewVideoMidia = '';

let arquivoPreviewVideoMidia = null;

function liberarPreviewVideoMidia() {
    if (urlPreviewVideoMidia.startsWith('blob:')) {
        URL.revokeObjectURL(urlPreviewVideoMidia);
    }
    urlPreviewVideoMidia = '';
    arquivoPreviewVideoMidia = null;
}

function atualizarCamposOrigemMidia() {
    const arquivo = $('#midia-origem').value === 'arquivo';

    if (!arquivo && urlPreviewVideoMidia.startsWith('blob:')) {
        liberarPreviewVideoMidia();
    }

    $('#midia-campo-youtube').classList.toggle('oculto', arquivo);
    $('#midia-campo-arquivo').classList.toggle('oculto', !arquivo);
    $('#midia-campo-legenda').classList.toggle('oculto', arquivo);
    $('#midia-url').required = !arquivo;

    if (arquivo && $('#midia-tipo').value === 'live') {
        $('#midia-tipo').value = 'video';
    }

    const opcaoLive = $('#midia-tipo').querySelector('option[value="live"]');
    if (opcaoLive) opcaoLive.disabled = arquivo;
}

function atualizarPreviewMidia() {
    const area = $('#midia-preview');
    const origemArquivo = $('#midia-origem').value === 'arquivo';
    const videoId = origemArquivo ? '' : extrairIdYoutube($('#midia-url').value);
    const tipo = $('#midia-tipo').value === 'live' ? 'live' : 'video';
    const visualAnterior = area.querySelector('img, video');

    if (visualAnterior) {
        visualAnterior.remove();
    }

    area.style.background = `linear-gradient(135deg, ${$('#midia-cor-principal').value}, ${$('#midia-cor-secundaria').value})`;
    $('#midia-preview-selo').textContent = tipo === 'live' ? 'AO VIVO' : 'VÍDEO';
    $('#midia-preview-selo').classList.toggle('live', tipo === 'live');
    $('#midia-preview-titulo').textContent = $('#midia-titulo').value.trim() || 'Título da mídia';

    let possuiVisual = false;

    if (origemArquivo) {
        const arquivo = $('#midia-video-arquivo').files[0] || null;

        if (arquivo !== arquivoPreviewVideoMidia) {
            liberarPreviewVideoMidia();
            arquivoPreviewVideoMidia = arquivo;
            urlPreviewVideoMidia = arquivo
                ? URL.createObjectURL(arquivo)
                : $('#midia-video-url-atual').value;
        } else if (!arquivo && !urlPreviewVideoMidia) {
            urlPreviewVideoMidia = $('#midia-video-url-atual').value;
        }

        if (urlPreviewVideoMidia) {
            const video = document.createElement('video');
            video.src = urlPreviewVideoMidia;
            video.muted = true;
            video.playsInline = true;
            video.preload = 'metadata';
            video.setAttribute('aria-label', 'Prévia do vídeo enviado');
            area.prepend(video);
            possuiVisual = true;
        }
    } else if (videoId) {
        const imagem = document.createElement('img');
        imagem.src = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
        imagem.alt = 'Prévia do vídeo do YouTube';
        area.prepend(imagem);
        possuiVisual = true;
    }

    const placeholder = area.querySelector('.midia-preview-placeholder');
    if (placeholder) {
        placeholder.textContent = origemArquivo ? 'Prévia do arquivo' : 'Prévia do YouTube';
        placeholder.style.display = possuiVisual ? 'none' : '';
    }
}

function limparFormularioMidia() {
    liberarPreviewVideoMidia();
    midiaForm.reset();
    $('#midia-id').value = '';
    $('#midia-video-url-atual').value = '';
    $('#midia-video-r2-chave-atual').value = '';
    $('#midia-video-dato-id-atual').value = '';
    $('#midia-video-dato-path-atual').value = '';
    $('#midia-ativa').checked = true;
    $('#midia-com-som').checked = false;
    $('#midia-com-legenda').checked = false;
    $('#midia-origem').value = 'youtube';
    $('#midia-tipo').value = 'video';
    $('#midia-ordem').value = 0;
    $('#midia-cor-principal').value = '#004a8f';
    $('#midia-cor-secundaria').value = '#0077c8';
    $('#midia-form-titulo').textContent = 'Novo vídeo ou live';
    $('#midia-salvar-botao').textContent = 'Salvar mídia';
    $('#midia-cancelar-botao').classList.add('oculto');
    esconderMensagem($('#midia-mensagem'));
    atualizarCamposOrigemMidia();
    atualizarPreviewMidia();
}

function renderizarMidiasYoutube() {
    const lista = $('#lista-midias');
    const ordenadas = estado.midiasYoutube
        .filter(item => item.tipo !== 'musica')
        .sort((a, b) =>
        (Number(a.ordem || 0) - Number(b.ordem || 0)) ||
        String(a.titulo || '').localeCompare(String(b.titulo || ''))
    );

    $('#total-midias').textContent = `${ordenadas.length} mídia${ordenadas.length === 1 ? '' : 's'}`;
    $('#resumo-midias').textContent = ordenadas.length;

    if (!ordenadas.length) {
        lista.innerHTML = '<div class="vazio">Nenhum vídeo ou live cadastrado.</div>';
        return;
    }

    lista.innerHTML = ordenadas.map(item => {
        const origemArquivo = midiaUsaArquivo(item);
        const videoId = origemArquivo ? '' : extrairIdYoutube(item.url || item.link);
        const miniatura = videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '';
        const tipo = item.tipo === 'live' ? 'Live' : 'Anúncio';
        const origem = origemArquivo
            ? item.videoR2Chave || item.provedorVideo === 'r2'
                ? 'Arquivo no R2'
                : 'Arquivo atual'
            : 'YouTube';

        return `
            <article class="imagem-item">
                <div class="imagem-miniatura midia-miniatura">
                    ${origemArquivo && item.videoUrl
                        ? `<video src="${escaparHTML(item.videoUrl)}" muted playsinline preload="metadata" aria-label="${escaparHTML(item.titulo || 'Vídeo enviado')}"></video>`
                        : miniatura
                            ? `<img src="${miniatura}" alt="${escaparHTML(item.titulo || 'Vídeo do YouTube')}" loading="lazy">`
                            : ''}
                </div>
                <div class="imagem-dados">
                    <h4>${escaparHTML(item.titulo || 'Mídia sem título')}</h4>
                    <div class="imagem-status-linha">
                        <span class="status ${item.ativo !== false ? 'status-ativo' : 'status-inativo'}">
                            ${item.ativo !== false ? 'Ativa' : 'Inativa'}
                        </span>
                        <span class="status">${tipo}</span>
                        <span class="status">${origem}</span>
                        <span class="status">${item.comSom === true ? 'Com som' : 'Sem som'}</span>
                        ${origemArquivo ? '' : `<span class="status">${item.comLegenda === true ? 'Com legenda' : 'Sem legenda'}</span>`}
                    </div>
                    <p>${escaparHTML(periodoMidia(item))}</p>
                </div>
                <div class="imagem-acoes">
                    <button type="button" data-acao-midia="editar" data-id="${item.id}">Editar</button>
                    <button type="button" data-acao-midia="alternar" data-id="${item.id}">
                        ${item.ativo !== false ? 'Desativar' : 'Ativar'}
                    </button>
                    <button type="button" class="excluir" data-acao-midia="excluir" data-id="${item.id}">Excluir</button>
                </div>
            </article>
        `;
    }).join('');
}

function editarMidia(id) {
    const item = estado.midiasYoutube.find(midia => midia.id === id);
    if (!item) return;

    liberarPreviewVideoMidia();
    const origemArquivo = midiaUsaArquivo(item);

    $('#midia-id').value = item.id;
    $('#midia-video-url-atual').value = item.videoUrl || '';
    $('#midia-video-r2-chave-atual').value = item.videoR2Chave || '';
    $('#midia-video-dato-id-atual').value = item.videoDatoId || '';
    $('#midia-video-dato-path-atual').value = item.videoDatoPath || '';
    $('#midia-ativa').checked = item.ativo !== false;
    $('#midia-titulo').value = item.titulo || '';
    $('#midia-url').value = item.url || item.link || '';
    $('#midia-video-arquivo').value = '';
    $('#midia-origem').value = origemArquivo ? 'arquivo' : 'youtube';
    $('#midia-tipo').value = item.tipo === 'live' ? 'live' : 'video';
    $('#midia-com-som').checked = item.comSom === true;
    $('#midia-com-legenda').checked = item.comLegenda === true;
    $('#midia-inicio').value = item.inicio || '';
    $('#midia-fim').value = item.fim || '';
    $('#midia-ordem').value = item.ordem || 0;
    $('#midia-cor-principal').value = (item.corPrincipal || '#004A8F').toLowerCase();
    $('#midia-cor-secundaria').value = (item.corSecundaria || '#0077C8').toLowerCase();
    $('#midia-form-titulo').textContent = 'Editar vídeo ou live';
    $('#midia-salvar-botao').textContent = 'Salvar alterações';
    $('#midia-cancelar-botao').classList.remove('oculto');
    atualizarCamposOrigemMidia();
    atualizarPreviewMidia();
    midiaForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function alternarMidia(id) {
    const agora = new Date().toISOString();
    const novaLista = estado.midiasYoutube.map(item =>
        item.id === id
            ? { ...item, ativo: item.ativo === false, atualizadoEm: agora }
            : item
    );

    try {
        await salvarListaMidias(novaLista);
        mostrarMensagem($('#midia-mensagem'), 'Situação da mídia atualizada.', 'sucesso');
    } catch (erro) {
        mostrarMensagem($('#midia-mensagem'), `Não foi possível atualizar: ${erro.message}`);
    }
}

async function excluirMidia(id) {
    const item = estado.midiasYoutube.find(midia => midia.id === id);
    if (!item || !window.confirm(`Excluir definitivamente “${item.titulo}”?`)) return;

    try {
        await salvarListaMidias(estado.midiasYoutube.filter(midia => midia.id !== id));

        if (item.videoDatoId) {
            try {
                await excluirArquivoDato(item.videoDatoId);
            } catch (erroExclusao) {
                console.warn('O vídeo saiu do mural, mas o arquivo não pôde ser removido do DatoCMS:', erroExclusao);
            }
        }

        if (item.videoR2Chave) {
            try {
                await excluirVideoR2(item.videoR2Chave);
            } catch (erroExclusao) {
                console.warn('O vídeo saiu do mural, mas o arquivo não pôde ser removido do R2:', erroExclusao);
            }
        }

        if ($('#midia-id').value === id) limparFormularioMidia();
        mostrarMensagem($('#midia-mensagem'), 'Mídia excluída com sucesso.', 'sucesso');
    } catch (erro) {
        mostrarMensagem($('#midia-mensagem'), `Não foi possível excluir: ${erro.message}`);
    }
}

function vincularVideos() {
    midiaForm.addEventListener('submit', async evento => {
        evento.preventDefault();
        esconderMensagem($('#midia-mensagem'));

        const idAtual = $('#midia-id').value;
        const itemAtual = estado.midiasYoutube.find(item => item.id === idAtual && item.tipo !== 'musica');
        const titulo = $('#midia-titulo').value.trim();
        const origemArquivo = $('#midia-origem').value === 'arquivo';
        const url = $('#midia-url').value.trim();
        const youtubeId = origemArquivo ? '' : extrairIdYoutube(url);
        const arquivoVideo = $('#midia-video-arquivo').files[0];
        const inicio = $('#midia-inicio').value;
        const fim = $('#midia-fim').value;
        const erroVideo = validarArquivoVideo(arquivoVideo);

        if (!titulo) {
            mostrarMensagem($('#midia-mensagem'), 'Informe o título do vídeo ou da live.');
            return;
        }

        if (!origemArquivo && !youtubeId) {
            mostrarMensagem($('#midia-mensagem'), 'Informe um link válido de vídeo ou live do YouTube.');
            return;
        }

        if (origemArquivo && !itemAtual?.videoUrl && !arquivoVideo) {
            mostrarMensagem($('#midia-mensagem'), 'Escolha o arquivo do vídeo.');
            return;
        }

        if (erroVideo) {
            mostrarMensagem($('#midia-mensagem'), erroVideo);
            return;
        }

        if (inicio && fim && inicio > fim) {
            mostrarMensagem($('#midia-mensagem'), 'O início da exibição não pode ser posterior ao encerramento.');
            return;
        }

        const botao = $('#midia-salvar-botao');
        const agora = new Date().toISOString();
        const id = itemAtual ? itemAtual.id : criarIdMidia();
        const videoDatoAnteriorId = itemAtual?.videoDatoId || '';
        const videoR2AnteriorChave = itemAtual?.videoR2Chave || '';
        let videoUrl = origemArquivo ? itemAtual?.videoUrl || '' : '';
        let videoR2Chave = origemArquivo ? videoR2AnteriorChave : '';
        let videoDatoId = origemArquivo ? videoDatoAnteriorId : '';
        let videoDatoPath = origemArquivo ? itemAtual?.videoDatoPath || '' : '';
        let provedorVideo = origemArquivo
            ? itemAtual?.provedorVideo || (videoR2Chave ? 'r2' : 'datocms')
            : 'youtube';
        let novoVideoR2 = null;

        botao.disabled = true;
        botao.textContent = arquivoVideo ? 'Enviando vídeo...' : 'Salvando...';

        try {
            if (origemArquivo && arquivoVideo) {
                novoVideoR2 = await enviarVideoParaR2(arquivoVideo);
                videoUrl = novoVideoR2.url;
                videoR2Chave = novoVideoR2.chave;
                videoDatoId = '';
                videoDatoPath = '';
                provedorVideo = 'r2';
            }

            const novoItem = {
                id,
                titulo,
                origem: origemArquivo ? 'arquivo' : 'youtube',
                url: origemArquivo ? '' : url,
                youtubeId,
                videoUrl,
                videoR2Chave,
                videoDatoId,
                videoDatoPath,
                provedorVideo,
                tipo: origemArquivo ? 'video' : ($('#midia-tipo').value === 'live' ? 'live' : 'video'),
                comSom: $('#midia-com-som').checked,
                comLegenda: origemArquivo ? false : $('#midia-com-legenda').checked,
                ativo: $('#midia-ativa').checked,
                inicio,
                fim,
                ordem: Math.max(0, Number($('#midia-ordem').value) || 0),
                corPrincipal: $('#midia-cor-principal').value.toUpperCase(),
                corSecundaria: $('#midia-cor-secundaria').value.toUpperCase(),
                criadoEm: itemAtual?.criadoEm || agora,
                atualizadoEm: agora
            };

            const novaLista = itemAtual
                ? estado.midiasYoutube.map(item => item.id === id ? novoItem : item)
                : [...estado.midiasYoutube, novoItem];

            botao.textContent = 'Salvando...';
            await salvarListaMidias(novaLista);

            if (
                videoDatoAnteriorId &&
                (!origemArquivo || novoVideoR2)
            ) {
                try {
                    await excluirArquivoDato(videoDatoAnteriorId);
                } catch (erroExclusao) {
                    console.warn('O vídeo antigo não pôde ser removido do DatoCMS:', erroExclusao);
                }
            }

            if (
                videoR2AnteriorChave &&
                videoR2AnteriorChave !== videoR2Chave
            ) {
                try {
                    await excluirVideoR2(videoR2AnteriorChave);
                } catch (erroExclusao) {
                    console.warn('O vídeo antigo não pôde ser removido do R2:', erroExclusao);
                }
            }

            limparFormularioMidia();
            mostrarMensagem(
                $('#midia-mensagem'),
                itemAtual ? 'Mídia atualizada com sucesso.' : 'Mídia salva com sucesso.',
                'sucesso'
            );
        } catch (erro) {
            if (novoVideoR2?.chave) {
                try {
                    await excluirVideoR2(novoVideoR2.chave);
                } catch (erroLimpeza) {
                    console.warn('Não foi possível limpar o envio incompleto do R2:', erroLimpeza);
                }
            }

            mostrarMensagem($('#midia-mensagem'), `Não foi possível salvar: ${erro.message}`);
        } finally {
            botao.disabled = false;
            botao.textContent = $('#midia-id').value ? 'Salvar alterações' : 'Salvar mídia';
        }
    });

    $('#lista-midias').addEventListener('click', evento => {
        const botao = evento.target.closest('button[data-acao-midia]');
        if (!botao) return;
        if (botao.dataset.acaoMidia === 'editar') editarMidia(botao.dataset.id);
        if (botao.dataset.acaoMidia === 'alternar') alternarMidia(botao.dataset.id);
        if (botao.dataset.acaoMidia === 'excluir') excluirMidia(botao.dataset.id);
    });

    $('#midia-cancelar-botao').addEventListener('click', limparFormularioMidia);

    midiaForm.addEventListener('input', atualizarPreviewMidia);

    midiaForm.addEventListener('change', atualizarPreviewMidia);

    $('#midia-origem').addEventListener('change', () => {
        atualizarCamposOrigemMidia();
        atualizarPreviewMidia();
    });
}

export { limparFormularioMidia, renderizarMidiasYoutube, vincularVideos };
