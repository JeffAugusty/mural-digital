import { ID_CONFIGURACAO_PROGRAMACAO } from "./documentos.mjs";
import { estado } from "./estado.mjs";
import { db, doc, onSnapshot, serverTimestamp, setDoc } from "./firebase.mjs";
import { escaparHTML, formatarData } from "./formatacao.mjs";
import { $ } from "./interface.mjs";
import { extrairIdYoutube, midiaUsaArquivo, miniaturaYoutube } from "./midias.mjs";

let programacaoOrdem = [];

let filaSalvamentoProgramacao = Promise.resolve();

let arrasteProgramacao = null;

function itensDisponiveisProgramacao() {
    const itensEventos = estado.eventos
        .filter(item => item.ativo !== false)
        .map(item => ({
            chave: `evento:${item.id}`,
            tipo: 'evento',
            titulo: item.titulo || 'Evento sem título',
            detalhe: `${formatarData(item.data)} às ${item.hora || '--'} • ${item.local || 'Local não informado'}`,
            ordem: Number(item.ordem || 0),
            miniatura: ''
        }));

    const itensImagens = estado.imagens
        .filter(item => item.ativo !== false)
        .map(item => ({
            chave: `imagem:${item.id}`,
            tipo: 'imagem',
            titulo: item.nome || 'Imagem sem nome',
            detalhe: `${Math.max(5, Number(item.duracao || 15))} segundos na TV`,
            ordem: Number(item.ordem || 0),
            miniatura: item.url || ''
        }));

    const itensMidias = estado.midiasYoutube
        .filter(item => item.tipo !== 'musica' && item.ativo !== false)
        .map(item => ({
            chave: `midia:${item.id}`,
            tipo: 'midia',
            titulo: item.titulo || (item.tipo === 'live' ? 'Transmissão ao vivo' : 'Vídeo sem título'),
            detalhe: item.tipo === 'live'
                ? 'Live • fica fixa enquanto estiver ativa'
                : `${midiaUsaArquivo(item) ? 'Arquivo enviado' : 'YouTube'} • toca até o final`,
            ordem: Number(item.ordem || 0),
            miniatura: midiaUsaArquivo(item) ? '' : miniaturaYoutube(item.url || item.link)
        }));

    const itensAlbuns = estado.albuns.filter(item => item.ativo !== false).map(item => ({
        chave: `album:${item.id}`, tipo:'imagem', titulo:item.nome || 'Álbum',
        detalhe:`Álbum · ${item.fotos?.length || 0} fotos`, ordem:Number(item.ordem || 0), miniatura:item.fotos?.[0]?.url || ''
    }));
    return [...itensEventos, ...itensImagens, ...itensAlbuns, ...itensMidias];
}

function intercalarItensProgramacao(itens) {
    const grupos = ['evento', 'imagem', 'midia'].map(tipo =>
        itens
            .filter(item => item.tipo === tipo)
            .sort((a, b) =>
                (a.ordem - b.ordem) ||
                a.titulo.localeCompare(b.titulo, 'pt-BR')
            )
    );
    const resultado = [];
    let indice = 0;

    while (grupos.some(grupo => indice < grupo.length)) {
        grupos.forEach(grupo => {
            if (grupo[indice]) resultado.push(grupo[indice]);
        });
        indice += 1;
    }

    return resultado;
}

function ordenarItensProgramacao(itens) {
    const mapa = new Map(itens.map(item => [item.chave, item]));
    const resultado = [];

    programacaoOrdem.forEach(chave => {
        const item = mapa.get(chave);
        if (!item) return;
        resultado.push(item);
        mapa.delete(chave);
    });

    return [
        ...resultado,
        ...intercalarItensProgramacao(Array.from(mapa.values()))
    ];
}

function iconeItemProgramacao(item) {
    if (item.miniatura) {
        return `<img src="${escaparHTML(item.miniatura)}" alt="" loading="lazy">`;
    }

    if (item.tipo === 'evento') {
        return '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M7 3v4m10-4v4M3 10h18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    }

    if (item.tipo === 'imagem') {
        return '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="m4 17 5-5 4 4 2-2 5 5" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    }

    return '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="m10 9 5 3-5 3V9Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
}

function atualizarNumeracaoProgramacao() {
    const itens = Array.from(document.querySelectorAll('#lista-programacao-conteudos .programacao-item[data-chave]'));

    itens.forEach((item, indice) => {
        item.querySelector('.programacao-posicao').textContent = String(indice + 2);
        const subir = item.querySelector('[data-mover-programacao="-1"]');
        const descer = item.querySelector('[data-mover-programacao="1"]');
        if (subir) subir.disabled = indice === 0;
        if (descer) descer.disabled = indice === itens.length - 1;
    });

    $('#programacao-posicao-musica').textContent = String(itens.length + 2);
}

function renderizarProgramacao() {
    const lista = $('#lista-programacao-conteudos');
    if (!lista || arrasteProgramacao) return;

    const itens = ordenarItensProgramacao(itensDisponiveisProgramacao());
    const musicasAtivas = estado.midiasYoutube.filter(item =>
        item.tipo === 'musica' &&
        item.ativo !== false &&
        (extrairIdYoutube(item.url || item.link) || item.audioUrl) &&
        item.capaUrl
    ).length;

    $('#programacao-musica-resumo').textContent = musicasAtivas
        ? `${musicasAtivas} música${musicasAtivas === 1 ? '' : 's'} disponível${musicasAtivas === 1 ? '' : 'is'}`
        : 'Nenhuma música ativa';

    if (!itens.length) {
        lista.innerHTML = '<div class="programacao-vazia">Nenhum evento, imagem ou vídeo ativo. Ative um conteúdo para incluí-lo na programação.</div>';
        atualizarNumeracaoProgramacao();
        return;
    }

    lista.innerHTML = itens.map((item, indice) => `
        <article class="programacao-item" data-chave="${escaparHTML(item.chave)}">
            <span class="programacao-posicao">${indice + 2}</span>
            <span class="programacao-icone programacao-icone-${item.tipo}" aria-hidden="true">${iconeItemProgramacao(item)}</span>
            <span class="programacao-dados">
                <strong>${escaparHTML(item.titulo)}</strong>
                <span>${escaparHTML(item.detalhe)}</span>
            </span>
            <span class="programacao-controles">
                <button class="programacao-mover" type="button" data-mover-programacao="-1" title="Mover para cima" aria-label="Mover ${escaparHTML(item.titulo)} para cima">
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 14 5-5 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </button>
                <button class="programacao-mover" type="button" data-mover-programacao="1" title="Mover para baixo" aria-label="Mover ${escaparHTML(item.titulo)} para baixo">
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m7 10 5 5 5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </button>
                <button class="programacao-alca" type="button" title="Arraste para reorganizar" aria-label="Arrastar ${escaparHTML(item.titulo)}">
                    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="8" cy="6" r="1.5"/><circle cx="16" cy="6" r="1.5"/><circle cx="8" cy="12" r="1.5"/><circle cx="16" cy="12" r="1.5"/><circle cx="8" cy="18" r="1.5"/><circle cx="16" cy="18" r="1.5"/></svg>
                </button>
            </span>
        </article>
    `).join('');

    atualizarNumeracaoProgramacao();
}

function chavesProgramacaoNoPainel() {
    return Array.from(document.querySelectorAll('#lista-programacao-conteudos .programacao-item[data-chave]'))
        .map(item => item.dataset.chave)
        .filter(Boolean);
}

let revisaoSalvamentoProgramacao = 0;

function informarEstadoProgramacao(texto, classe) {
    const estado = $('#programacao-salvamento');
    estado.textContent = texto;
    estado.className = `programacao-salvamento ${classe}`;
}

function salvarOrdemProgramacao() {
    const novaOrdem = chavesProgramacaoNoPainel();
    programacaoOrdem = [...novaOrdem];
    const revisao = ++revisaoSalvamentoProgramacao;
    informarEstadoProgramacao('Salvando ordem...', 'salvando');

    filaSalvamentoProgramacao = filaSalvamentoProgramacao
        .catch(() => {})
        .then(() => setDoc(
            doc(db, 'eventos', ID_CONFIGURACAO_PROGRAMACAO),
            {
                tipo: 'configuracao-programacao',
                ordem: novaOrdem,
                atualizadoEm: serverTimestamp()
            },
            { merge: true }
        ));

    filaSalvamentoProgramacao.then(() => {
        if (revisao === revisaoSalvamentoProgramacao) {
            informarEstadoProgramacao('Ordem salva', 'salvo');
        }
    }).catch(erro => {
        console.error('Erro ao salvar a programação:', erro);
        if (revisao === revisaoSalvamentoProgramacao) {
            informarEstadoProgramacao('Erro ao salvar', 'erro');
        }
    });
}

function moverItemProgramacao(item, direcao) {
    const lista = $('#lista-programacao-conteudos');
    const itens = Array.from(lista.querySelectorAll('.programacao-item[data-chave]'));
    const indice = itens.indexOf(item);
    const destino = indice + direcao;

    if (indice < 0 || destino < 0 || destino >= itens.length) return;

    if (direcao < 0) {
        lista.insertBefore(item, itens[destino]);
    } else {
        lista.insertBefore(itens[destino], item);
    }

    atualizarNumeracaoProgramacao();
    item.querySelector('.programacao-alca')?.focus();
    salvarOrdemProgramacao();
}

function finalizarArrasteProgramacao() {
    if (!arrasteProgramacao) return;

    const { item, ordemInicial } = arrasteProgramacao;
    item.classList.remove('arrastando');
    arrasteProgramacao = null;
    atualizarNumeracaoProgramacao();

    if (ordemInicial !== chavesProgramacaoNoPainel().join('|')) {
        salvarOrdemProgramacao();
    }
}

function iniciarEscutaProgramacao() {
    if (estado.pararEscutaProgramacao) estado.pararEscutaProgramacao();

    estado.pararEscutaProgramacao = onSnapshot(
        doc(db, 'eventos', ID_CONFIGURACAO_PROGRAMACAO),
        documento => {
            const dados = documento.exists() ? documento.data() : {};
            programacaoOrdem = Array.isArray(dados.ordem)
                ? dados.ordem.filter(chave => typeof chave === 'string')
                : [];
            renderizarProgramacao();
            informarEstadoProgramacao('Ordem sincronizada', 'salvo');
        },
        erro => {
            console.error('Erro ao carregar a programação:', erro);
            informarEstadoProgramacao('Erro de sincronização', 'erro');
        }
    );
}

const listaProgramacao = $('#lista-programacao-conteudos');

function vincularProgramacao() {
    listaProgramacao.addEventListener('click', evento => {
        const botao = evento.target.closest('[data-mover-programacao]');
        if (!botao) return;

        const item = botao.closest('.programacao-item[data-chave]');
        if (!item) return;

        moverItemProgramacao(item, Number(botao.dataset.moverProgramacao));
    });

    listaProgramacao.addEventListener('keydown', evento => {
        const alca = evento.target.closest('.programacao-alca');
        if (!alca || !['ArrowUp', 'ArrowDown'].includes(evento.key)) return;

        evento.preventDefault();
        const item = alca.closest('.programacao-item[data-chave]');
        moverItemProgramacao(item, evento.key === 'ArrowUp' ? -1 : 1);
    });

    listaProgramacao.addEventListener('pointerdown', evento => {
        const alca = evento.target.closest('.programacao-alca');
        if (!alca || (evento.pointerType === 'mouse' && evento.button !== 0)) return;

        const item = alca.closest('.programacao-item[data-chave]');
        if (!item) return;

        evento.preventDefault();
        arrasteProgramacao = {
            item,
            ordemInicial: chavesProgramacaoNoPainel().join('|')
        };
        item.classList.add('arrastando');

        try {
            alca.setPointerCapture(evento.pointerId);
        } catch {
            // O arraste continua funcionando mesmo sem captura explícita.
        }
    });

    window.addEventListener('pointermove', evento => {
        if (!arrasteProgramacao) return;

        evento.preventDefault();
        const elementoNoPonto = document.elementFromPoint(evento.clientX, evento.clientY);
        const alvo = elementoNoPonto?.closest('#lista-programacao-conteudos .programacao-item[data-chave]');
        const item = arrasteProgramacao.item;

        if (!alvo || alvo === item) return;

        const caixa = alvo.getBoundingClientRect();
        const depois = evento.clientY > caixa.top + (caixa.height / 2);
        listaProgramacao.insertBefore(item, depois ? alvo.nextSibling : alvo);
        atualizarNumeracaoProgramacao();
    }, { passive: false });

    window.addEventListener('pointerup', finalizarArrasteProgramacao);

    window.addEventListener('pointercancel', finalizarArrasteProgramacao);
}

export { iniciarEscutaProgramacao, renderizarProgramacao, vincularProgramacao };
