export function criarCadastroDeImagem({
    $, estado, esconderMensagem, mostrarMensagem, validarArquivoImagem, criarIdImagem,
    otimizarImagemParaTv, enviarImagemParaR2, salvarListaImagens, excluirArquivoDaImagem,
    excluirImagemR2, limparFormularioImagem
}) {
    return async evento => {
        evento.preventDefault();
        esconderMensagem($('#imagem-mensagem'));

        const idAtual = $('#imagem-id').value;
        const itemAtual = estado.imagens.find(item => item.id === idAtual);
        const arquivo = $('#imagem-arquivo').files[0];
        const nome = $('#imagem-nome').value.trim();
        const exibirDesde = $('#imagem-exibir-desde').value;
        const exibirAte = $('#imagem-exibir-ate').value;
        const erroArquivo = validarArquivoImagem(arquivo);

        if (!nome) {
            mostrarMensagem($('#imagem-mensagem'), 'Informe um nome para identificar a imagem.');
            return;
        }
        if (!itemAtual && !arquivo) {
            mostrarMensagem($('#imagem-mensagem'), 'Escolha uma imagem para enviar.');
            return;
        }
        if (erroArquivo) {
            mostrarMensagem($('#imagem-mensagem'), erroArquivo);
            return;
        }
        if (exibirDesde && exibirAte && exibirDesde > exibirAte) {
            mostrarMensagem($('#imagem-mensagem'), 'A data “Exibir desde” não pode ser posterior a “Exibir até”.');
            return;
        }

        const botao = $('#imagem-salvar-botao');
        const id = itemAtual ? itemAtual.id : criarIdImagem();
        let datoId = itemAtual?.datoId || '';
        let imagemR2Chave = itemAtual?.imagemR2Chave || '';
        let datoPath = itemAtual ? itemAtual.datoPath || '' : '';
        let url = itemAtual ? itemAtual.url || '' : '';
        let novoArquivoR2 = null;
        let imagemSalva = false;

        botao.disabled = true;
        botao.textContent = arquivo ? 'Otimizando...' : 'Salvando...';

        try {
            if (arquivo) {
                const arquivoOtimizado = await otimizarImagemParaTv(arquivo);
                botao.textContent = 'Enviando...';
                novoArquivoR2 = await enviarImagemParaR2(arquivoOtimizado);
                botao.textContent = 'Salvando...';
                datoId = '';
                datoPath = '';
                imagemR2Chave = novoArquivoR2.chave;
                url = novoArquivoR2.url;
            }

            const agora = new Date().toISOString();
            const novoItem = {
                id,
                nome,
                url,
                provedor: imagemR2Chave ? 'r2' : (datoId ? 'datocms' : (itemAtual?.provedor || 'legado')),
                imagemR2Chave,
                datoId,
                datoPath,
                ativo: $('#imagem-ativa').checked,
                exibirDesde,
                exibirAte,
                duracao: Math.max(5, Number($('#imagem-duracao').value) || 15),
                ordem: Math.max(0, Number($('#imagem-ordem').value) || 0),
                criadoEm: itemAtual && itemAtual.criadoEm ? itemAtual.criadoEm : agora,
                atualizadoEm: agora
            };

            const novaLista = itemAtual
                ? estado.imagens.map(item => item.id === id ? novoItem : item)
                : [...estado.imagens, novoItem];

            await salvarListaImagens(novaLista);
            imagemSalva = true;

            if (novoArquivoR2 && itemAtual) {
                try {
                    await excluirArquivoDaImagem(itemAtual);
                } catch (erroExclusao) {
                    console.warn('A imagem antiga não pôde ser removida do armazenamento:', erroExclusao);
                }
            }

            limparFormularioImagem();
            mostrarMensagem(
                $('#imagem-mensagem'),
                itemAtual ? 'Imagem atualizada com sucesso.' : 'Imagem enviada com sucesso.',
                'sucesso'
            );
        } catch (erro) {
            if (novoArquivoR2?.chave && !imagemSalva) {
                try {
                    await excluirImagemR2(novoArquivoR2.chave);
                } catch (erroLimpeza) {
                    console.warn('Não foi possível limpar o envio incompleto:', erroLimpeza);
                }
            }

            mostrarMensagem(
                $('#imagem-mensagem'),
                `Não foi possível salvar a imagem: ${erro.message}`
            );
        } finally {
            botao.disabled = false;
            botao.textContent = $('#imagem-id').value ? 'Salvar alterações' : 'Enviar imagem';
        }
    };
}
