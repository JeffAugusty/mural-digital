export function criarClienteR2({ auth, excluirArquivoDato, requisitar = (...args) => globalThis.fetch(...args) }) {
    async function chamarApiR2(dados, tempoLimite = 30000, endpoint = '/api/r2-videos') {
        if (!auth.currentUser) {
            throw new Error('Sua sessão expirou. Entre novamente no painel.');
        }

        const controlador = new AbortController();
        const timer = globalThis.setTimeout(() => controlador.abort(), tempoLimite);

        try {
            const token = await auth.currentUser.getIdToken();
            const resposta = await requisitar(endpoint, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(dados),
                signal: controlador.signal
            });
            const retorno = await resposta.json().catch(() => ({}));

            if (!resposta.ok) {
                throw new Error(retorno.erro || `Falha no servidor (${resposta.status}).`);
            }

            return retorno;
        } catch (erro) {
            if (erro.name === 'AbortError') {
                throw new Error('A operação com o armazenamento demorou demais. Tente novamente.');
            }
            throw erro;
        } finally {
            globalThis.clearTimeout(timer);
        }
    }

    async function enviarVideoParaR2(arquivo) {
        const permissao = await chamarApiR2({
            acao: 'solicitar-upload',
            nomeArquivo: arquivo.name,
            tipo: arquivo.type,
            tamanho: arquivo.size
        });
        const controlador = new AbortController();
        const timer = globalThis.setTimeout(() => controlador.abort(), 20 * 60 * 1000);

        try {
            const resposta = await requisitar(permissao.urlUpload, {
                method: 'PUT',
                headers: { 'Content-Type': arquivo.type },
                body: arquivo,
                signal: controlador.signal
            });

            if (!resposta.ok) {
                throw new Error(`O Cloudflare R2 recusou o vídeo (${resposta.status}).`);
            }
        } catch (erro) {
            if (erro.name === 'AbortError') {
                throw new Error('O envio do vídeo demorou demais. Verifique a conexão e tente novamente.');
            }
            throw erro;
        } finally {
            globalThis.clearTimeout(timer);
        }

        try {
            return await chamarApiR2({
                acao: 'confirmar-upload',
                chave: permissao.chave
            });
        } catch (erro) {
            try {
                await excluirVideoR2(permissao.chave);
            } catch {
                // A limpeza poderá ser feita posteriormente pelo armazenamento.
            }
            throw erro;
        }
    }

    async function excluirVideoR2(chave) {
        if (!chave) return;
        await chamarApiR2({
            acao: 'excluir-upload',
            chave
        });
    }

    async function chamarApiImagensR2(dados) {
        return chamarApiR2(dados, 30000, '/api/r2-imagens');
    }

    async function excluirImagemR2(chave) {
        if (!chave) return;
        await chamarApiImagensR2({ acao: 'excluir-upload', chave });
    }

    async function enviarImagemParaR2(arquivo) {
        const permissao = await chamarApiImagensR2({
            acao: 'solicitar-upload',
            nomeArquivo: arquivo.name,
            tipo: arquivo.type,
            tamanho: arquivo.size
        });
        const controlador = new AbortController();
        const timer = globalThis.setTimeout(() => controlador.abort(), 300000);

        try {
            const resposta = await requisitar(permissao.urlUpload, {
                method: 'PUT',
                headers: { 'Content-Type': arquivo.type },
                body: arquivo,
                signal: controlador.signal
            });
            if (!resposta.ok) {
                throw new Error(`O armazenamento recusou a imagem (${resposta.status}).`);
            }
            return await chamarApiImagensR2({
                acao: 'confirmar-upload',
                chave: permissao.chave
            });
        } catch (erro) {
            try {
                await excluirImagemR2(permissao.chave);
            } catch (erroLimpeza) {
                console.warn('Não foi possível limpar o envio incompleto da imagem:', erroLimpeza);
            }
            if (erro.name === 'AbortError') {
                throw new Error('O envio da imagem demorou demais. Verifique a conexão e tente novamente.');
            }
            throw erro;
        } finally {
            globalThis.clearTimeout(timer);
        }
    }

    async function excluirArquivoDaImagem(item) {
        if (item?.imagemR2Chave) {
            await excluirImagemR2(item.imagemR2Chave);
        } else if (item?.datoId) {
            await excluirArquivoDato(item.datoId);
        }
    }

    return { chamarApiR2, enviarVideoParaR2, excluirVideoR2, enviarImagemParaR2, excluirImagemR2, excluirArquivoDaImagem };
}
