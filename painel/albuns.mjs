import { enviarImagemParaR2, excluirArquivoDaImagem, otimizarImagemParaTv } from "./armazenamento.mjs";
import { validarArquivoImagem } from "./arquivos.mjs";
import { ID_CONFIGURACAO_IMAGENS } from "./documentos.mjs";
import { db, doc, runTransaction, serverTimestamp } from "./firebase.mjs";
import { $ } from "./interface.mjs";
import { temPermissao } from "./permissoes.mjs";

const editorAlbuns = criarEditorAlbuns({
    raiz: $('#albuns-admin'),
    podeEditar: () => temPermissao('imagens'),
    enviar: enviarImagemParaR2,
    otimizar: otimizarImagemParaTv,
    validar: validarArquivoImagem,
    excluirArquivo: excluirArquivoDaImagem,
    salvar: async (id, item) => {
        if (!temPermissao('imagens')) throw new Error('Sem permissão para alterar álbuns.');
        const referencia = doc(db, 'eventos', ID_CONFIGURACAO_IMAGENS);
        await runTransaction(db, async transacao => {
            const snapshot = await transacao.get(referencia);
            const atuais = snapshot.exists() && Array.isArray(snapshot.data().albuns) ? snapshot.data().albuns : [];
            const novaLista = atuais.filter(album => album.id !== id);
            if (item) novaLista.push(item);
            transacao.set(referencia, {tipo:'configuracao-imagens', albuns:novaLista, atualizadoEm:serverTimestamp()}, {merge:true});
        });
    }
});

function abrirAreaImagens(album) {
    $('#imagens-card').classList.toggle('oculto', album);
    $('#albuns-admin').classList.toggle('oculto', !album);
    $('#aba-imagens').setAttribute('aria-pressed', String(!album));
    $('#aba-albuns').setAttribute('aria-pressed', String(album));
}

function vincularAbasDeImagens() {
    $('#aba-imagens').addEventListener('click', () => abrirAreaImagens(false));

    $('#aba-albuns').addEventListener('click', () => abrirAreaImagens(true));
}

export { editorAlbuns, vincularAbasDeImagens };
