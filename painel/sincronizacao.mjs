import { ID_CONFIGURACAO_MIDIAS_YOUTUBE } from "./documentos.mjs";
import { estado } from "./estado.mjs";
import { db, doc, onSnapshot } from "./firebase.mjs";
import { escaparHTML } from "./formatacao.mjs";
import { $ } from "./interface.mjs";
import {
    atualizarBotaoMusicasTV, normalizarConfiguracaoInteracaoMusica,
    preencherConfiguracaoInteracaoMusica, renderizarMusicasYoutube,
} from "./musicas.mjs";
import { renderizarProgramacao } from "./programacao.mjs";
import { renderizarMidiasYoutube } from "./videos.mjs";

function iniciarEscutaMidias() {
    if (estado.pararEscutaMidias) estado.pararEscutaMidias();

    estado.pararEscutaMidias = onSnapshot(
        doc(db, 'eventos', ID_CONFIGURACAO_MIDIAS_YOUTUBE),
        documento => {
            const dados = documento.exists() ? documento.data() : {};
            estado.musicasHabilitadas = dados.musicasHabilitadas !== false;
            atualizarBotaoMusicasTV();
            estado.midiasYoutube = Array.isArray(dados.midias) ? dados.midias : [];
            estado.configuracaoInteracaoMusica =
                normalizarConfiguracaoInteracaoMusica(
                    dados.interacaoMusica || {}
                );
            preencherConfiguracaoInteracaoMusica();
            renderizarMidiasYoutube();
            renderizarMusicasYoutube();
            renderizarProgramacao();
        },
        erro => {
            $('#lista-midias').innerHTML = `<div class="mensagem mensagem-erro">Erro ao carregar vídeos e lives: ${escaparHTML(erro.message)}</div>`;
            $('#lista-musicas').innerHTML = `<div class="mensagem mensagem-erro">Erro ao carregar músicas: ${escaparHTML(erro.message)}</div>`;
        }
    );
}

export { iniciarEscutaMidias };
