import { previewMuralIframe, previewSomBotao } from "./interface.mjs";

let previewSomAtivo = false;

function aplicarSomNaPrevia() {
    try {
        previewMuralIframe.contentWindow?.postMessage(
            {
                tipo: 'mural-preview-audio',
                ativo: previewSomAtivo
            },
            window.location.origin
        );
    } catch {
        // A prévia ainda pode estar terminando de carregar.
    }
}

function atualizarBotaoSomPreview() {
    previewSomBotao.textContent = previewSomAtivo ? 'Mutar áudio' : 'Ativar som';
    previewSomBotao.setAttribute('aria-pressed', String(previewSomAtivo));
    aplicarSomNaPrevia();
}

function vincularPrevia() {
    previewSomBotao.addEventListener('click', () => {
        previewSomAtivo = !previewSomAtivo;
        atualizarBotaoSomPreview();
    });

    previewMuralIframe.addEventListener('load', () => {
        previewSomAtivo = false;
        atualizarBotaoSomPreview();
        window.setTimeout(aplicarSomNaPrevia, 800);
    });
}

export { vincularPrevia };
