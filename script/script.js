// Neonfall: estado da ficha e persistência local.

const CHAVE_ARMAZENAMENTO = 'neonfall-personagem-v1';

// Custos das antigas habilidades fixas, usados apenas ao migrar fichas salvas.
const CUSTO_PD_HISTORICO = {
    1: 2,
    2: 5,
    3: 8,
    4: 12,
    5: 20
};

const PERICIAS = [
    ['Atletismo', 'FIS'],
    ['Acrobacia', 'AGI'],
    ['Furtividade', 'AGI'],
    ['Prestidigitação', 'AGI'],
    ['Pilotagem', 'AGI'],
    ['Tecnologia', 'INT'],
    ['Hacking', 'INT'],
    ['Engenharia', 'INT'],
    ['Investigação', 'INT'],
    ['Medicina', 'INT'],
    ['Sobrevivência', 'INT'],
    ['Percepção', 'PRE'],
    ['Persuasão', 'PRE'],
    ['Intimidação', 'PRE'],
    ['Enganação', 'PRE'],
    ['Intuição', 'PRE']
];

let personagem = personagemPadrao();

// Define a estrutura padrão da ficha.
function personagemPadrao() {
    return {
        nome: '',
        especializacao: '',
        origem: '',
        nivel: 1,

        atributos: {
            FIS: 0,
            AGI: 0,
            INT: 0,
            PRE: 0
        },

        pericias: {},
        combate: {},

        salvaguardas: {
            Física: false,
            Reflexos: false,
            Tecnológica: false,
            Social: false
        },

        pv: 0,
        pvMax: 0,
        pd: 0,
        pdMax: 0,
        def: 0,
        rd: 0,
        creditos: 0,

        equipamentos: '',
        inventario: '',

        ataques: [],
        habilidades: [],

        notas: ''
    };
}

// Normaliza fichas importadas e preenche campos ausentes.
function normalizarPersonagem(dados) {
    const base = personagemPadrao();
    const fonte = objeto(dados);
    const numeroMin = (valor, minimo = 0) => Math.max(minimo, Number(valor) || 0);

    // Nomes antigos ainda presentes em fichas salvas ou exportadas.
    const valorOuAntigo = (chave, antiga) => fonte[chave] ?? fonte[antiga];
    const combateFonte = {
        ...objeto(fonte.periciasCombate),
        ...objeto(fonte.combate)
    };
    const salvaguardasFonte = {
        ...objeto(fonte.salvaguardasTreinadas),
        ...objeto(fonte.salvaguardas)
    };

    const personagemNormalizado = {
        ...base,
        nome: texto(fonte.nome, base.nome),
        especializacao: texto(fonte.especializacao, base.especializacao),
        origem: texto(fonte.origem, base.origem),
        atributos: { ...objeto(fonte.atributos) },
        pericias: { ...objeto(fonte.pericias) },
        combate: { ...combateFonte },
        salvaguardas: Object.fromEntries(
            Object.keys(base.salvaguardas).map((chave) => [
                chave,
                Boolean(salvaguardasFonte[chave])
            ])
        ),
        pv: numeroMin(valorOuAntigo('pv', 'pvAtuais')),
        pvMax: numeroMin(valorOuAntigo('pvMax', 'pvMaximos')),
        pd: numeroMin(valorOuAntigo('pd', 'pdAtuais')),
        pdMax: numeroMin(valorOuAntigo('pdMax', 'pdMaximos')),
        def: numeroMin(valorOuAntigo('def', 'defesa')),
        rd: numeroMin(valorOuAntigo('rd', 'reducaoDano')),
        creditos: numeroMin(fonte.creditos),
        equipamentos: texto(fonte.equipamentos, base.equipamentos),
        inventario: texto(fonte.inventario, base.inventario),
        ataques: Array.isArray(fonte.ataques)
            ? fonte.ataques.slice(0, 50).map(normalizarAtaque)
            : [],
        habilidades: normalizarHabilidadesPersonagem(fonte.habilidades),
        // Fichas salvas antes da renomeação guardavam as notas em "anotacoes".
        notas: texto(fonte.notas, texto(fonte.anotacoes, base.notas))
    };

    personagemNormalizado.nivel = Math.max(
        1,
        Math.min(10, Number(fonte.nivel) || 1)
    );

    const limite = limitePontosPorNivel(personagemNormalizado.nivel);

    personagemNormalizado.atributos = limparMapaPontos(
        personagemNormalizado.atributos,
        Object.keys(NOMES_ATRIBUTOS),
        limite
    );
    personagemNormalizado.pericias = limparMapaPontos(
        personagemNormalizado.pericias,
        PERICIAS.map(([nome]) => nome),
        limite
    );
    personagemNormalizado.combate = limparMapaPontos(
        personagemNormalizado.combate,
        PERICIAS_COMBATE.map(([nome]) => nome),
        limite
    );

    return personagemNormalizado;
}

function habilidadePadraoPersonagem() {
    return normalizarHabilidadePersonagem({});
}

function normalizarHabilidadePersonagem(dados) {
    const fonte = objeto(dados);
    const numeroOu = (valor, padrao) => (
        valor == null || valor === '' ? padrao : (Number.isFinite(Number(valor)) ? Number(valor) : padrao)
    );

    return {
        ...normalizarCamposHabilidade(dados),
        custoPD: Math.max(0, Math.round(numeroOu(fonte.custoPD, 2))),
        nivel: Math.max(0, Math.min(5, Math.round(numeroOu(fonte.nivel, 1))))
    };
}

// Aceita tanto a lista atual quanto o formato antigo de 5 textareas por nível.
function normalizarHabilidadesPersonagem(dados) {
    if (Array.isArray(dados)) {
        return dados.slice(0, 50).map(normalizarHabilidadePersonagem);
    }

    const antigo = objeto(dados);

    return Object.keys(CUSTO_PD_HISTORICO)
        .filter((chave) => texto(antigo[chave]).trim() !== '')
        .map((chave) => normalizarHabilidadePersonagem({
            nivel: Number(chave),
            custoPD: CUSTO_PD_HISTORICO[chave],
            efeito: texto(antigo[chave])
        }));
}

// Limite de pontos para atributos e perícias por nível.
// Começa em 4 e aumenta em 1 nos níveis 3, 6 e 9.
function limitePontosPorNivel(nivel = personagem.nivel) {
    const n = Math.max(1, Math.min(10, Number(nivel) || 1));

    return 4 + Math.floor(n / 3);
}

function pontoPorNivel(valor) {
    return Math.max(
        0,
        Math.min(limitePontosPorNivel(), Math.round(Number(valor) || 0))
    );
}

function limparMapaPontos(mapa, chavesPermitidas, limite) {
    const fonte = objeto(mapa);
    const chaves = chavesPermitidas || Object.keys(fonte);
    const limpo = {};

    chaves.forEach((chave) => {
        const numero = Math.max(
            0,
            Math.min(limite, Math.round(Number(fonte[chave]) || 0))
        );

        if (numero !== 0) {
            limpo[chave] = numero;
        }
    });

    return limpo;
}

function aplicarLimiteDePontos() {
    const limite = limitePontosPorNivel();

    personagem.atributos = limparMapaPontos(personagem.atributos, Object.keys(NOMES_ATRIBUTOS), limite);
    personagem.pericias = limparMapaPontos(personagem.pericias, PERICIAS.map(([nome]) => nome), limite);
    personagem.combate = limparMapaPontos(personagem.combate, PERICIAS_COMBATE.map(([nome]) => nome), limite);
}

function atualizarNivel(nivel) {
    personagem.nivel = Math.max(1, Math.min(10, Number(nivel) || 1));
    aplicarLimiteDePontos();
    renderizarAtributos();
    renderizarPericias(PERICIAS, '#pericias', 'pericias');
    renderizarPericias(PERICIAS_COMBATE, '#combate', 'combate');
    renderizarSalvaguardas();
    renderizarAtaques();
    atualizarTotais();
}

function pontosAtributo(chave) {
    return Number(personagem.atributos[chave]) || 0;
}

function dadoAtributo(chave) {
    return dadoPorPontos(pontosAtributo(chave));
}

function pontosPericia(nome, tipo = 'pericias') {
    return Number((personagem[tipo] || {})[nome]) || 0;
}

function dadoPericia(nome, tipo = 'pericias') {
    return dadoPorPontos(pontosPericia(nome, tipo));
}

function textoAcerto(ataque) {
    return `${dadoAtributo(ataque.atributo)} / ${dadoPericia(ataque.pericia, 'combate')}`;
}


// Cria os atributos com dado exibido e pontos centralizados.
function renderizarAtributos() {
    const raiz = document.querySelector('#atributos');

    raiz.innerHTML = '';

    Object.entries(NOMES_ATRIBUTOS).forEach(([chave, nome]) => {
        const cartao = document.createElement('div');

        cartao.className = 'cartaoAtributo';

        cartao.innerHTML = `
            <div class="botaoAtributo">
                <span class="nomeAtributo">
                    ${nome} (${chave})
                </span>

                <span class="etiquetaDado">
                    ${dadoAtributo(chave)}
                </span>
            </div>

            <div class="controlePontos">
                <button type="button" class="botaoPonto" data-ajuste="-1" aria-label="Diminuir pontos de ${nome}">&minus;</button>
                <input
                    data-atributo="${chave}"
                    aria-label="Pontos de ${nome}"
                    type="number"
                    min="0"
                    max="${limitePontosPorNivel()}"
                    value="${pontosAtributo(chave)}"
                >
                <button type="button" class="botaoPonto" data-ajuste="1" aria-label="Aumentar pontos de ${nome}">+</button>
            </div>
        `;

        raiz.append(cartao);
    });
}

// Monta perícias comuns e de combate.
function renderizarPericias(lista, idRaiz, tipo = 'pericias') {
    const raiz = document.querySelector(idRaiz);

    raiz.innerHTML = '';

    lista.forEach(([nome, atributo]) => {
        const cartao = document.createElement('div');

        cartao.className = 'cartaoPericia';

        const info = document.createElement('div');

        info.className = 'botaoRolagem';
        info.dataset.pericia = nome;
        info.dataset.tipoPericia = tipo;
        info.dataset.atributo = atributo;

        info.innerHTML = `
            <span class="nomeRolagem">
                ${nome} <small>(${atributo})</small>
            </span>
            <strong>${dadoPericia(nome, tipo)}</strong>
        `;

        const controle = document.createElement('div');

        controle.className = 'pontosPericia';

        controle.innerHTML = `
            <button type="button" class="botaoPonto" data-ajuste="-1" aria-label="Diminuir pontos em ${nome}">&minus;</button>
            <input
                data-pontos-pericia="${nome}"
                data-tipo-pericia="${tipo}"
                aria-label="Pontos em ${nome}"
                type="number"
                min="0"
                max="${limitePontosPorNivel()}"
                value="${pontosPericia(nome, tipo)}"
            >
            <button type="button" class="botaoPonto" data-ajuste="1" aria-label="Aumentar pontos em ${nome}">+</button>
        `;

        cartao.append(info, controle);
        raiz.append(cartao);
    });
}

// Monta salvaguardas com caixa de seleção centralizada.
function renderizarSalvaguardas() {
    const raiz = document.querySelector('#salvaguardas');

    raiz.innerHTML = '';

    SALVAGUARDAS.forEach(([nome, chave]) => {
        const cartao = document.createElement('div');

        cartao.className = 'cartaoSalvaguarda';

        const info = document.createElement('div');

        info.className = 'botaoRolagem botaoSalvaguarda';
        info.dataset.salvaguarda = nome;
        info.dataset.atributo = chave;

        const textoDado = personagem.salvaguardas[nome]
            ? `${dadoAtributo(chave)} / ${dadoAtributo(chave)}`
            : dadoAtributo(chave);

        info.innerHTML = `
            <span class="nomeRolagem">
                ${nome} <small>(${chave})</small>
            </span>
            <strong>${textoDado}</strong>
        `;

        const etiqueta = document.createElement('label');

        etiqueta.className = 'treinamento';

        const caixaSelecao = document.createElement('input');

        caixaSelecao.type = 'checkbox';
        caixaSelecao.dataset.salvaguardaTreinada = nome;
        caixaSelecao.checked = Boolean(personagem.salvaguardas[nome]);

        etiqueta.append(caixaSelecao);

        cartao.append(info, etiqueta);
        raiz.append(cartao);
    });
}

// Monta os ataques do personagem a partir de seus atributos e perícias de combate.
function renderizarAtaques() {
    const raiz = document.querySelector('#ataques');

    raiz.innerHTML = personagem.ataques.map((ataque) => `
        <article class="cartaoAtaque" data-ataque-id="${escaparHtml(ataque.id)}">
            <div class="cartaoCabecalho">
                <label class="campoNomeAtaque">
                    Ataque
                    <input data-ataque-campo="nome" value="${escaparHtml(ataque.nome)}" autocomplete="off">
                </label>

                <div class="blocoAcerto">
                    <span class="rotuloCampo">Acerto</span>
                    <strong class="etiquetaAcerto">${textoAcerto(ataque)}</strong>
                </div>

                <button type="button" class="botaoRemover" data-remover-ataque="${escaparHtml(ataque.id)}" aria-label="Remover ataque">&times;</button>
            </div>

            <div class="gradeCamposAtaque">
                <label>
                    Atributo
                    <select data-ataque-campo="atributo">
                        ${opcoesAtributo(ataque.atributo)}
                    </select>
                </label>

                <label>
                    Perícia
                    <select data-ataque-campo="pericia">
                        ${opcoesSelect(PERICIAS_COMBATE.map(([nome]) => nome), ataque.pericia)}
                    </select>
                </label>

                <label>
                    Dano
                    <input data-ataque-campo="dano" value="${escaparHtml(ataque.dano)}">
                </label>

                <label>
                    Bônus
                    <input data-ataque-campo="bonus" type="number" value="${ataque.bonus}">
                </label>

                <label>
                    Alcance
                    <input data-ataque-campo="alcance" value="${escaparHtml(ataque.alcance)}">
                </label>
            </div>
        </article>
    `).join('');

    document.querySelector('#vazioAtaques').hidden = personagem.ataques.length > 0;
}

function renderizarHabilidades() {
    const raiz = document.querySelector('#habilidades');

    raiz.innerHTML = personagem.habilidades.map((habilidade) => htmlCartaoHabilidade(habilidade, `
                <div class="camposNumericosHabilidade">
                    <label class="blocoCustoPD">
                        <span class="rotuloCampo">PD</span>
                        <input
                            class="entradaNumero"
                            data-habilidade-campo="custoPD"
                            type="number"
                            min="0"
                            value="${habilidade.custoPD}"
                            aria-label="PD da habilidade"
                        >
                    </label>

                    <label class="blocoNivel">
                        <span class="rotuloCampo">Nível</span>
                        <input
                            class="entradaNumero"
                            data-habilidade-campo="nivel"
                            type="number"
                            min="0"
                            max="5"
                            value="${habilidade.nivel}"
                            aria-label="Nível da habilidade"
                        >
                    </label>
                </div>
    `)).join('');

    document.querySelector('#vazioHabilidades').hidden = personagem.habilidades.length > 0;
}

// Atualiza a interface.
function renderizar() {
    renderizarAtributos();

    renderizarPericias(PERICIAS, '#pericias', 'pericias');
    renderizarPericias(PERICIAS_COMBATE, '#combate', 'combate');

    renderizarSalvaguardas();

    preencherCampos();
    renderizarAtaques();
    renderizarHabilidades();
    atualizarTotais();
}

// Preenche os campos da ficha.
function preencherCampos() {
    document.querySelectorAll('[data-campo]').forEach(elemento => {
        const chave = elemento.dataset.campo;

        if (chave in personagem) {
            elemento.value = personagem[chave] ?? '';
        }
    });
}

// Lê os campos antes de salvar ou exportar.
function lerCampos() {
    document.querySelectorAll('[data-campo]').forEach((elemento) => {
        const chave = elemento.dataset.campo;

        if (elemento.type === 'number') {
            const minimo = elemento.min === '' ? -Infinity : Number(elemento.min);
            const maximo = elemento.max === '' ? Infinity : Number(elemento.max);
            personagem[chave] = Math.max(minimo, Math.min(maximo, Number(elemento.value) || 0));
        } else {
            personagem[chave] = elemento.value;
        }
    });
}

function prepararParaSalvar() {
    lerCampos();
    aplicarLimiteDePontos();
}

// Salva a ficha no navegador.
function salvarLocal() {
    prepararParaSalvar();
    localStorage.setItem(CHAVE_ARMAZENAMENTO, JSON.stringify(personagem));
}

// Carrega a ficha armazenada.
function carregarLocal() {
    try {
        const salvo = localStorage.getItem(CHAVE_ARMAZENAMENTO);

        if (salvo) {
            personagem = normalizarPersonagem(JSON.parse(salvo));
        }
    } catch (erro) {
        console.warn(
            'Não foi possível carregar a ficha local:',
            erro
        );
    }
}


// Prepara e retorna o JSON formatado da ficha.
function obterJSONPersonagem() {
    prepararParaSalvar();
    return JSON.stringify(personagem, null, 4);
}

function nomeArquivoPersonagem() {
    return primeiroNome(personagem.nome, 'personagem');
}

// Salva a ficha como arquivo JSON.
function salvarArquivoJSON() {
    baixarJSON(obterJSONPersonagem(), `${nomeArquivoPersonagem()}.json`);
}

// Copia o JSON da ficha para a área de transferência.
function copiarJSONPersonagem() {
    return copiarTexto(obterJSONPersonagem());
}

// Aplica dados importados à ficha atual.
function aplicarPersonagemImportado(dados) {
    personagem = normalizarPersonagem(dados);
    renderizar();
    salvarLocal();
}

// Importa uma ficha JSON a partir de texto.
function importarJSONTexto(texto) {
    const dados = JSON.parse(texto);
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
        throw new Error('JSON da ficha deve ser um objeto.');
    }
    aplicarPersonagemImportado(dados);
    mostrarAviso('Ficha importada e salva localmente.');
}

// Importa uma ficha JSON a partir de arquivo.
function importarJSON(arquivo) {
    if (!arquivo) {
        return;
    }

    const leitor = new FileReader();

    leitor.onload = () => {
        try {
            const texto = typeof leitor.result === 'string' ? leitor.result : '';
            importarJSONTexto(texto);
        } catch (erro) {
            mostrarAviso('Arquivo JSON inválido ou incompatível.', true);
            console.error(erro);
        }
    };

    leitor.onerror = () => {
        mostrarAviso('Não foi possível ler o arquivo selecionado.', true);
        console.error(leitor.error);
    };

    leitor.readAsText(arquivo);
}


// Caixa de seleção de treinamento atualiza apenas o dado exibido.
document.addEventListener('change', (evento) => {
    const entradaBonus = evento.target.closest('[data-ataque-campo="bonus"]');

    if (entradaBonus) {
        const cartao = entradaBonus.closest('[data-ataque-id]');
        const ataque = personagem.ataques.find(
            (item) => item.id === cartao?.dataset.ataqueId
        );

        if (ataque) {
            entradaBonus.value = ataque.bonus;
        }
        return;
    }

    const entradaNumero = evento.target.closest('[data-habilidade-campo="custoPD"], [data-habilidade-campo="nivel"]');

    if (entradaNumero) {
        const cartao = entradaNumero.closest('[data-habilidade-id]');
        const habilidade = personagem.habilidades.find(
            (item) => item.id === cartao?.dataset.habilidadeId
        );

        if (habilidade) {
            entradaNumero.value = habilidade[entradaNumero.dataset.habilidadeCampo];
        }
        return;
    }

    const caixaSelecao = evento.target.closest('[data-salvaguarda-treinada]');

    if (caixaSelecao) {
        const nome = caixaSelecao.dataset.salvaguardaTreinada;
        personagem.salvaguardas[nome] = caixaSelecao.checked;
        salvarLocal();

        const cartao = caixaSelecao.closest('.cartaoSalvaguarda');
        const info = cartao.querySelector('[data-salvaguarda]');
        info.querySelector('strong').textContent =
            personagem.salvaguardas[nome]
                ? `${dadoAtributo(info.dataset.atributo)} / ${dadoAtributo(info.dataset.atributo)}`
                : dadoAtributo(info.dataset.atributo);
        return;
    }

    if (evento.target.matches('[data-campo="nivel"]')) {
        const nivel = Math.max(1, Math.min(10, Number(evento.target.value) || 1));
        evento.target.value = nivel;
        if (personagem.nivel !== nivel) atualizarNivel(nivel);
        salvarLocal();
    }
});

// Campos de pontos e texto salvam automaticamente.
document.addEventListener('input', evento => {
    if (evento.target.matches('[data-ataque-campo]')) {
        atualizarAtaque(evento.target);
        return;
    }

    if (evento.target.matches('[data-habilidade-campo]')) {
        atualizarHabilidade(evento.target);
        return;
    }

    if (evento.target.matches('[data-atributo]')) {
        const chave = evento.target.dataset.atributo;
        const valor = pontoPorNivel(evento.target.value);

        if (valor === 0) {
            delete personagem.atributos[chave];
        } else {
            personagem.atributos[chave] = valor;
        }
        evento.target.value = valor;

        // Atualiza o dado do atributo sem recriar o campo.
        const cartao = evento.target.closest('.cartaoAtributo');

        cartao.querySelector('.etiquetaDado').textContent =
            dadoAtributo(chave);

        // Atualiza os dados exibidos nas salvaguardas e nos ataques.
        atualizarDadosSalvaguardas();
        atualizarAcertos();
        atualizarTotais();

        salvarLocal();

    } else if (evento.target.matches('[data-pontos-pericia]')) {
        const nome = evento.target.dataset.pontosPericia;
        const tipo = evento.target.dataset.tipoPericia || 'pericias';

        if (!personagem[tipo]) {
            personagem[tipo] = {};
        }

        const valor = pontoPorNivel(evento.target.value);

        if (valor === 0) {
            delete personagem[tipo][nome];
        } else {
            personagem[tipo][nome] = valor;
        }
        evento.target.value = valor;

        // Atualiza o dado exibido sem recriar os campos.
        atualizarDadoPericia(nome, tipo);
        if (tipo === 'combate') {
            atualizarAcertos();
        }
        atualizarTotais();

        salvarLocal();

    } else if (evento.target.matches('[data-campo]')) {
        if (evento.target.dataset.campo === 'nivel') {
            if (evento.target.value === '') return;
            const nivel = Math.max(1, Math.min(10, Number(evento.target.value) || 1));
            if (String(nivel) !== evento.target.value) evento.target.value = nivel;
            atualizarNivel(nivel);
        } else {
            if (evento.target.type === 'number') {
                const minimo = evento.target.min === '' ? -Infinity : Number(evento.target.min);
                const maximo = evento.target.max === '' ? Infinity : Number(evento.target.max);
                const valor = Math.max(minimo, Math.min(maximo, Number(evento.target.value) || 0));
                personagem[evento.target.dataset.campo] = valor;
                evento.target.value = valor;
            } else {
                personagem[evento.target.dataset.campo] = evento.target.value;
            }
        }

        salvarLocal();
    }
});

function atualizarAcertos() {
    document.querySelectorAll('[data-ataque-id]').forEach((cartao) => {
        const ataque = personagem.ataques.find(
            (item) => item.id === cartao.dataset.ataqueId
        );

        if (ataque) {
            cartao.querySelector('.etiquetaAcerto').textContent = textoAcerto(ataque);
        }
    });
}

function atualizarAtaque(elemento) {
    const cartao = elemento.closest('[data-ataque-id]');
    const ataque = personagem.ataques.find(
        (item) => item.id === cartao?.dataset.ataqueId
    );

    if (!ataque) {
        return;
    }

    const campo = elemento.dataset.ataqueCampo;

    if (campo === 'bonus') {
        ataque.bonus = Number.isFinite(Number(elemento.value))
            ? Math.round(Number(elemento.value))
            : 0;
    } else {
        ataque[campo] = elemento.value;
    }

    if (campo === 'pericia' || campo === 'atributo') {
        cartao.querySelector('.etiquetaAcerto').textContent = textoAcerto(ataque);
    }

    salvarLocal();
}

function atualizarHabilidade(elemento) {
    const cartao = elemento.closest('[data-habilidade-id]');
    const habilidade = personagem.habilidades.find(
        (item) => item.id === cartao?.dataset.habilidadeId
    );

    if (!habilidade) {
        return;
    }

    const campo = elemento.dataset.habilidadeCampo;

    if (campo === 'custoPD' || campo === 'nivel') {
        const valor = Number.isFinite(Number(elemento.value))
            ? Math.round(Number(elemento.value))
            : 0;
        habilidade[campo] = campo === 'nivel'
            ? Math.max(0, Math.min(5, valor))
            : Math.max(0, valor);
    } else {
        habilidade[campo] = elemento.value;
    }

    salvarLocal();
}

// Botões de mais e menos ajustam os pontos em todas as plataformas.
document.addEventListener('click', evento => {
    const removerAtaque = evento.target.closest('[data-remover-ataque]');

    if (removerAtaque) {
        personagem.ataques = personagem.ataques.filter(
            (item) => item.id !== removerAtaque.dataset.removerAtaque
        );
        renderizarAtaques();
        salvarLocal();
        return;
    }

    const removerHabilidade = evento.target.closest('[data-remover-habilidade]');

    if (removerHabilidade) {
        personagem.habilidades = personagem.habilidades.filter(
            (item) => item.id !== removerHabilidade.dataset.removerHabilidade
        );
        renderizarHabilidades();
        salvarLocal();
        return;
    }

    const botao = evento.target.closest('[data-ajuste]');

    if (!botao || botao.hasAttribute('data-ajuste-creditos')) {
        return;
    }

    const entrada = botao.parentElement.querySelector('input');

    if (!entrada) {
        return;
    }

    const minimo = entrada.min === '' ? -Infinity : Number(entrada.min);
    const limite = entrada.max === '' ? Infinity : Number(entrada.max);
    const atual = Number(entrada.value) || 0;
    const proximo = Math.max(
        minimo,
        Math.min(limite, atual + Number(botao.dataset.ajuste))
    );

    entrada.value = proximo;
    entrada.dispatchEvent(new Event('input', { bubbles: true }));
});

// Atualiza os dados exibidos nas salvaguardas.
function atualizarDadosSalvaguardas() {
    document.querySelectorAll('[data-salvaguarda]').forEach(info => {
        const nome = info.dataset.salvaguarda;
        const chave = info.dataset.atributo;

        info.querySelector('strong').textContent =
            personagem.salvaguardas[nome]
                ? `${dadoAtributo(chave)} / ${dadoAtributo(chave)}`
                : dadoAtributo(chave);
    });
}

function totalAtributos() {
    return Object.keys(NOMES_ATRIBUTOS).reduce(
        (soma, chave) => soma + (Number(personagem.atributos[chave]) || 0),
        0
    );
}

function totalPericiasLista(lista, tipo = 'pericias') {
    return lista.reduce(
        (soma, [nome]) => soma + pontosPericia(nome, tipo),
        0
    );
}

// Orçamento por nível, já incluindo +2 atributos e +4 perícias da Origem no nível 1.
function orcamentoPorNivel(nivel = personagem.nivel) {
    const n = Math.max(1, Math.min(10, Number(nivel) || 1));

    return {
        atributos: 10 + (n - 1),
        pericias: 20 + 2 * (n - 1),
        combate: 6 + (n - 1)
    };
}

function atualizarContadorPontos(elemento, gastos, limite) {
    if (!elemento) {
        return;
    }

    const restantes = limite - gastos;
    elemento.textContent = `${gastos} / ${limite} pts`;
    elemento.classList.toggle('excedido', restantes < 0);
    elemento.title = restantes >= 0
        ? `${restantes} ${restantes === 1 ? 'ponto restante' : 'pontos restantes'} (orçamento com +2 atributos e +4 perícias da Origem)`
        : `${Math.abs(restantes)} ${Math.abs(restantes) === 1 ? 'ponto acima' : 'pontos acima'} do orçamento com +2 atributos e +4 perícias da Origem (outros bônus podem compensar)`;
}

function atualizarTotais() {
    const orcamento = orcamentoPorNivel();

    atualizarContadorPontos(
        document.querySelector('#totalAtributos'),
        totalAtributos(),
        orcamento.atributos
    );

    atualizarContadorPontos(
        document.querySelector('#totalPericias'),
        totalPericiasLista(PERICIAS, 'pericias'),
        orcamento.pericias
    );

    atualizarContadorPontos(
        document.querySelector('#totalCombate'),
        totalPericiasLista(PERICIAS_COMBATE, 'combate'),
        orcamento.combate
    );
}

// Atualiza o dado de uma perícia específica.
function atualizarDadoPericia(nome, tipo = 'pericias') {
    document.querySelectorAll('[data-pericia]').forEach(info => {
        if (info.dataset.pericia !== nome) {
            return;
        }

        if ((info.dataset.tipoPericia || 'pericias') !== tipo) {
            return;
        }

        info.querySelector('strong').textContent = dadoPericia(nome, tipo);
    });
}

// Modal de exportação.
const modalExportar = document.querySelector('#modalExportar');

function abrirModalExportar() {
    modalExportar.hidden = false;
    document.querySelector('#botaoSalvarArquivoJson').focus();
}

function fecharModalExportar() {
    modalExportar.hidden = true;
    document.querySelector('#botaoExportar').focus();
}

document.querySelector('#botaoExportar').addEventListener('click', abrirModalExportar);
document.querySelector('#botaoFecharModalExportar').addEventListener('click', fecharModalExportar);

modalExportar.addEventListener('click', (evento) => {
    if (evento.target === modalExportar) {
        fecharModalExportar();
    }
});

document.querySelector('#botaoSalvarArquivoJson').addEventListener('click', () => {
    salvarArquivoJSON();
    fecharModalExportar();
});

document.querySelector('#botaoCopiarJson').addEventListener('click', async () => {
    try {
        await copiarJSONPersonagem();
        fecharModalExportar();
        mostrarAviso('JSON copiado para a área de transferência.');
    } catch (erro) {
        mostrarAviso('Não foi possível copiar o JSON.', true);
        console.error(erro);
    }
});

// Importação.
document.querySelector('#arquivoImportar').addEventListener(
    'change',
    evento => {
        importarJSON(evento.target.files[0]);

        evento.target.value = '';
    }
);

// Modal de importação.
const modalImportar = document.querySelector('#modalImportar');
const opcoesImportar = document.querySelector('#opcoesImportar');
const areaColarJson = document.querySelector('#areaColarJson');
const textoImportarJson = document.querySelector('#textoImportarJson');

function abrirModalImportar() {
    opcoesImportar.hidden = false;
    areaColarJson.hidden = true;
    textoImportarJson.value = '';
    modalImportar.hidden = false;
    document.querySelector('#botaoImportarArquivo').focus();
}

function fecharModalImportar() {
    modalImportar.hidden = true;
    document.querySelector('#botaoImportar').focus();
}

document.querySelector('#botaoImportar').addEventListener('click', abrirModalImportar);
document.querySelector('#botaoFecharModalImportar').addEventListener('click', fecharModalImportar);

modalImportar.addEventListener('click', (evento) => {
    if (evento.target === modalImportar) {
        fecharModalImportar();
    }
});

document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape') {
        return;
    }

    if (!modalConfirmar.hidden) {
        fecharConfirmacao();
    } else if (!modalImportar.hidden) {
        fecharModalImportar();
    } else if (!modalExportar.hidden) {
        fecharModalExportar();
    } else if (!modalCreditos.hidden) {
        fecharModalCreditos();
    }
});

document.querySelector('#botaoImportarArquivo').addEventListener('click', () => {
    fecharModalImportar();
    document.querySelector('#arquivoImportar').click();
});

document.querySelector('#botaoImportarColar').addEventListener('click', () => {
    opcoesImportar.hidden = true;
    areaColarJson.hidden = false;
    textoImportarJson.focus();
});

document.querySelector('#botaoVoltarImportar').addEventListener('click', () => {
    areaColarJson.hidden = true;
    opcoesImportar.hidden = false;
    textoImportarJson.value = '';
});

document.querySelector('#botaoConfirmarImportarJson').addEventListener('click', () => {
    const texto = textoImportarJson.value.trim();

    if (!texto) {
        mostrarAviso('Cole o JSON da ficha antes de importar.', true);
        textoImportarJson.focus();
        return;
    }

    try {
        importarJSONTexto(texto);
        fecharModalImportar();
    } catch (erro) {
        mostrarAviso('JSON inválido ou incompatível.', true);
        console.error(erro);
    }
});

// Modal de confirmação para criar uma nova ficha.
const modalConfirmar = document.querySelector('#modalConfirmar');
let acaoConfirmarNovo = null;

function abrirConfirmacao(titulo, mensagem, acao) {
    document.querySelector('#tituloModalConfirmar .tituloSecao').textContent = titulo;
    document.querySelector('#textoModalConfirmar').textContent = mensagem;
    acaoConfirmarNovo = acao;
    modalConfirmar.hidden = false;
    document.querySelector('#botaoCancelarNovo').focus();
}

function fecharConfirmacao() {
    modalConfirmar.hidden = true;
    acaoConfirmarNovo = null;
    document.querySelector('#botaoNovo').focus();
}

document.querySelector('#botaoFecharModalConfirmar').addEventListener('click', fecharConfirmacao);
document.querySelector('#botaoCancelarNovo').addEventListener('click', fecharConfirmacao);

modalConfirmar.addEventListener('click', (evento) => {
    if (evento.target === modalConfirmar) {
        fecharConfirmacao();
    }
});

document.querySelector('#botaoConfirmarNovo').addEventListener('click', () => {
    const acao = acaoConfirmarNovo;
    fecharConfirmacao();
    if (acao) {
        acao();
    }
});

// Ajuste de créditos pelo valor informado ao clicar em + ou -.
const modalCreditos = document.querySelector('#modalCreditos');
const valorCreditos = document.querySelector('#valorCreditos');
let sinalCreditos = 1;

function abrirModalCreditos(sinal) {
    sinalCreditos = sinal;
    valorCreditos.value = '';
    document.querySelector('#tituloModalCreditos .tituloSecao').textContent =
        sinal > 0 ? 'Adicionar créditos' : 'Remover créditos';
    valorCreditos.setAttribute(
        'aria-label',
        sinal > 0 ? 'Valor a adicionar aos créditos' : 'Valor a remover dos créditos'
    );
    modalCreditos.hidden = false;
    valorCreditos.focus();
}

function fecharModalCreditos() {
    modalCreditos.hidden = true;
    document.querySelector(sinalCreditos > 0 ? '#botaoAumentarCreditos' : '#botaoDiminuirCreditos').focus();
}

document.querySelector('#botaoAumentarCreditos').addEventListener('click', () => abrirModalCreditos(1));
document.querySelector('#botaoDiminuirCreditos').addEventListener('click', () => abrirModalCreditos(-1));
document.querySelector('#botaoFecharModalCreditos').addEventListener('click', fecharModalCreditos);
document.querySelector('#botaoCancelarCreditos').addEventListener('click', fecharModalCreditos);

modalCreditos.addEventListener('click', (evento) => {
    if (evento.target === modalCreditos) {
        fecharModalCreditos();
    }
});

document.querySelector('#formularioCreditos').addEventListener('submit', (evento) => {
    evento.preventDefault();

    const valor = Number(valorCreditos.value);

    if (valorCreditos.value.trim() === '' || !Number.isFinite(valor) || valor < 0) {
        valorCreditos.focus();
        mostrarAviso('Informe um valor numérico válido.', true);
        return;
    }

    const entrada = document.querySelector('[data-campo="creditos"]');
    const atual = Math.max(0, Number(entrada.value) || 0);
    entrada.value = Math.max(0, sinalCreditos > 0 ? atual + valor : atual - valor);
    entrada.dispatchEvent(new Event('input', { bubbles: true }));
    fecharModalCreditos();
});

document.querySelector('#botaoAdicionarAtaque').addEventListener('click', () => {
    personagem.ataques.push(ataquePadrao());
    renderizarAtaques();
    salvarLocal();
    document.querySelector('#ataques').lastElementChild
        ?.querySelector('[data-ataque-campo="nome"]')
        ?.focus();
});

document.querySelector('#botaoAdicionarHabilidade').addEventListener('click', () => {
    personagem.habilidades.push(habilidadePadraoPersonagem());
    renderizarHabilidades();
    salvarLocal();
    document.querySelector('#habilidades').lastElementChild
        ?.querySelector('[data-habilidade-campo="nome"]')
        ?.focus();
});

// Cria uma nova ficha.
document.querySelector('#botaoNovo').addEventListener('click', () => {
    abrirConfirmacao(
        'Nova ficha',
        'Criar uma ficha nova? Isso substituirá a ficha salva neste navegador.',
        () => {
            personagem = personagemPadrao();
            renderizar();
            salvarLocal();
            mostrarAviso('Nova ficha criada.');
        }
    );
});

// Inicialização.
carregarLocal();
renderizar();
