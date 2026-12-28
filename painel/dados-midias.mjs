import { ID_CONFIGURACAO_MIDIAS_YOUTUBE } from "./documentos.mjs";
import { db, doc, serverTimestamp, setDoc } from "./firebase.mjs";

async function salvarListaMidias(novaLista) {
    await setDoc(
        doc(db, 'eventos', ID_CONFIGURACAO_MIDIAS_YOUTUBE),
        {
            tipo: 'configuracao-videos',
            midias: novaLista,
            atualizadoEm: serverTimestamp()
        },
        { merge: true }
    );
}

export { salvarListaMidias };
