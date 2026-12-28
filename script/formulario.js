// Neonfall: valida e copia o formulário de admissão preenchido.

const form = document.querySelector('#formularioAdmissao');
const aviso = document.querySelector('#aviso');
const diaAssinatura = document.querySelector('#diaAssinatura');

function diaValido() {
    const valor = Number(diaAssinatura.value);
    return Number.isInteger(valor) && valor >= 1 && valor <= 31;
}

function validarFormulario() {
    const campos = [...form.querySelectorAll('[data-resposta]')];
    const vazios = campos.filter((campo) => !campo.value.trim());
    const dataInvalida = !vazios.includes(diaAssinatura) && !diaValido();

    campos.forEach((campo) => {
        const invalido = !campo.value.trim() || (campo === diaAssinatura && dataInvalida);
        campo.closest('.campoFormulario').classList.toggle('invalido', invalido);
        campo.setAttribute('aria-invalid', String(invalido));
    });

    if (vazios.length) {
        vazios[0].focus();
        mostrarAviso(
            `Preencha todos os campos antes de enviar (${vazios.length} ${vazios.length === 1 ? 'campo pendente' : 'campos pendentes'}).`,
            true
        );
        return false;
    }

    if (dataInvalida) {
        diaAssinatura.focus();
        mostrarAviso('Informe um dia válido entre 1 e 31.', true);
        return false;
    }

    ocultarAviso();
    return true;
}

function montarTexto() {
    const limpar = (texto) => texto.trim().replace(/\s+/g, ' ');
    const linhas = [];

    document.querySelectorAll('.cabecalhoFormulario > *').forEach((elemento) => {
        linhas.push(limpar(elemento.textContent));
    });
    linhas.push('');

    document.querySelectorAll('.painelFormulario').forEach((painel) => {
        linhas.push(limpar(painel.querySelector('.tituloSecao').textContent));

        painel.querySelectorAll('.campoFormulario').forEach((campo) => {
            const enunciado = limpar(campo.querySelector('.enunciado').textContent);
            const resposta = limpar(campo.querySelector('[data-resposta]').value);
            const prefixo = campo.classList.contains('campoDiscursivo') ? '- ' : '';
            linhas.push(`${prefixo}${enunciado} ${resposta}`);
        });

        linhas.push('');
    });

    linhas.push('DECLARAÇÃO DE ADMISSÃO', '');
    document.querySelectorAll('.declaracaoFormulario > p').forEach((paragrafo) => {
        linhas.push(limpar(paragrafo.textContent));
    });
    linhas.push(
        '',
        `Assinatura: ${document.querySelector('#assinatura').value.trim()}`,
        `Data: ${diaAssinatura.value.trim()} / 04 / 2077`
    );

    return linhas.join('\n');
}

form.addEventListener('input', (evento) => {
    const campo = evento.target.closest('[data-resposta]');

    if (campo && campo.value.trim()) {
        campo.closest('.campoFormulario').classList.remove('invalido');
        campo.removeAttribute('aria-invalid');
    }

    if (!form.querySelector('.campoFormulario.invalido') && !aviso.hidden) {
        ocultarAviso();
    }
});

form.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    if (!validarFormulario()) {
        return;
    }

    try {
        await copiarTexto(montarTexto());
        mostrarAviso('Formulário copiado para a área de transferência.');
    } catch (erro) {
        console.error(erro);
        mostrarAviso('Não foi possível copiar o formulário.', true);
    }
});
