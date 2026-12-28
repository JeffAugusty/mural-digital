import { auth } from "./firebase.mjs";

async function chamarApiUsuarios(dados) {
    if (!auth.currentUser) {
        throw new Error('Sua sessão expirou. Entre novamente.');
    }

    const token = await auth.currentUser.getIdToken();
    const resposta = await fetch('/api/usuarios', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(dados)
    });
    const retorno = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {
        const erro = new Error(retorno.erro || `Falha no servidor (${resposta.status}).`);
        erro.status = resposta.status;
        throw erro;
    }

    return retorno;
}

export { chamarApiUsuarios };
