// Neonfall: estado da ficha e persistência local.

const CHAVE_ARMAZENAMENTO = 'neonfall-personagem-v1';
const CHAVES_ANTIGAS = [
    'everwinter-personagem-v5',
    'everwinter-character-v5'
];

const NOMES_ATRIBUTOS = {
    FIS: 'Físico',
    AGI: 'Agilidade',
    INT: 'Intelecto',
    PRE: 'Presença'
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

const PERICIAS_COMBATE = [
    ['Luta', 'FIS/AGI'],
    ['Pontaria', 'AGI'],
    ['Tecnologia', 'INT/PRE']
];

const SALVAGUARDAS = [
    ['Física', 'FIS'],
    ['Reflexos', 'AGI'],
    ['Tecnológica', 'INT'],
    ['Social', 'PRE']
];

const DADOS = [
    'd4',
    'd6',
    'd8',
    'd10',
    'd12',
    'd12+d4',
    'd12+d6',
    'd12+d8',
    'd12+d10',
    'd12+d12'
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
        periciasCombate: {},

        salvaguardasTreinadas: {
            Física: false,
            Reflexos: false,
            Tecnológica: false,
            Social: false
        },

        pvAtuais: 0,
        pvMaximos: 0,
        pdAtuais: 0,
        pdMaximos: 0,
        defesa: 0,
        reducaoDano: 0,
        creditos: 0,

        equipamentos: '',
        inventario: '',

        habilidades: {
            '0': '',
            '1': '',
            '2': '',
            '3': '',
            '4': ''
        },

        anotacoes: ''
    };
}

// Converte fichas antigas para os nomes atuais dos campos.
function migrarChavesAntigas(dados) {
    const mapa = {
        name: 'nome',
        class: 'especializacao',
        classe: 'especializacao',
        linha: 'origem',
        race: 'origem',
        raca: 'origem',
        origens: 'origem',
        currentHp: 'pvAtuais',
        maxHp: 'pvMaximos',
        currentMp: 'pdAtuais',
        maxMp: 'pdMaximos',
        pmAtuais: 'pdAtuais',
        pmMaximos: 'pdMaximos',
        defense: 'defesa',
        damageReduction: 'reducaoDano',
        money: 'creditos',
        reis: 'creditos',
        equipment: 'equipamentos',
        inventory: 'inventario',
        spells: 'habilidades',
        magias: 'habilidades',
        notes: 'anotacoes',
        skills: 'pericias',
        attributes: 'atributos',
        trainedSaves: 'salvaguardasTreinadas'
    };

    const migrados = { ...dados };

    Object.entries(mapa).forEach(([antiga, nova]) => {
        if (!(nova in migrados) && antiga in migrados) {
            migrados[nova] = migrados[antiga];
        }
    });

    // A salvaguarda "Mental" passou a se chamar "Tecnológica".
    if (
        migrados.salvaguardasTreinadas &&
        'Mental' in migrados.salvaguardasTreinadas
    ) {
        const treinadas = {
            ...migrados.salvaguardasTreinadas,
            Tecnológica:
                migrados.salvaguardasTreinadas.Tecnológica ??
                migrados.salvaguardasTreinadas.Mental
        };

        delete treinadas.Mental;

        migrados.salvaguardasTreinadas = treinadas;
    }

    return migrados;
}

// Normaliza fichas importadas e preenche campos ausentes.
function normalizarPersonagem(dados) {
    dados = migrarChavesAntigas(dados);
    const base = personagemPadrao();

    // Migra XP antigo para nível manual (1-10).
    if (dados.nivel === undefined && dados.xp !== undefined) {
        const tabela = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200];
        let nivel = 1;
        tabela.forEach((limite, indice) => {
            if (Number(dados.xp) >= limite) {
                nivel = indice + 1;
            }
        });
        dados.nivel = Math.min(10, nivel);
    }

    const personagemNormalizado = {
        ...base,
        ...dados,

        atributos: {
            ...base.atributos,
            ...(dados.atributos || {})
        },

        pericias: {
            ...base.pericias,
            ...(dados.pericias || {})
        },

        periciasCombate: {
            ...base.periciasCombate,
            ...(dados.periciasCombate || {})
        },

        salvaguardasTreinadas: {
            ...base.salvaguardasTreinadas,
            ...(dados.salvaguardasTreinadas || {})
        },

        habilidades: Object.fromEntries(
            Object.keys(base.habilidades).map(chave => [
                chave,
                (dados.habilidades && dados.habilidades[chave]) ?? base.habilidades[chave]
            ])
        )
    };

    personagemNormalizado.nivel = Math.max(
        1,
        Math.min(10, Number(personagemNormalizado.nivel) || 1)
    );

    const limite = limitePontosPorNivel(personagemNormalizado.nivel);

    Object.keys(personagemNormalizado.atributos).forEach(chave => {
        personagemNormalizado.atributos[chave] = Math.max(
            0,
            Math.min(limite, Number(personagemNormalizado.atributos[chave]) || 0)
        );
    });

    Object.keys(personagemNormalizado.pericias).forEach(nome => {
        personagemNormalizado.pericias[nome] = Math.max(
            0,
            Math.min(limite, Number(personagemNormalizado.pericias[nome]) || 0)
        );
    });

    Object.keys(personagemNormalizado.periciasCombate).forEach(nome => {
        personagemNormalizado.periciasCombate[nome] = Math.max(
            0,
            Math.min(limite, Number(personagemNormalizado.periciasCombate[nome]) || 0)
        );
    });

    return personagemNormalizado;
}

// Limite de pontos para atributos e perícias por nível.
// Começa em 4 e aumenta em 1 nos níveis 3, 6 e 9.
function limitePontosPorNivel(nivel = personagem.nivel) {
    const nivelNormalizado = Math.max(
        1,
        Math.min(10, Number(nivel) || 1)
    );

    return 4 + Math.floor(nivelNormalizado / 3);
}

function aplicarLimiteDePontos() {
    const limite = limitePontosPorNivel();

    Object.keys(personagem.atributos).forEach(chave => {
        personagem.atributos[chave] = Math.max(
            0,
            Math.min(limite, Number(personagem.atributos[chave]) || 0)
        );
    });

    Object.keys(personagem.pericias).forEach(nome => {
        personagem.pericias[nome] = Math.max(
            0,
            Math.min(limite, Number(personagem.pericias[nome]) || 0)
        );
    });

    Object.keys(personagem.periciasCombate).forEach(nome => {
        personagem.periciasCombate[nome] = Math.max(
            0,
            Math.min(limite, Number(personagem.periciasCombate[nome]) || 0)
        );
    });
}

function atualizarLimitesNosCampos() {
    const limite = limitePontosPorNivel();

    document.querySelectorAll('[data-atributo], [data-pontos-pericia]').forEach(elemento => {
        elemento.max = String(limite);

        const valor = Math.max(0, Math.min(limite, Number(elemento.value) || 0));
        if (Number(elemento.value) !== valor) {
            elemento.value = valor;
        }
    });
}

// Converte pontos em dados seguindo a tabela.
function dadoPorPontos(pontos) {
    const indice = Math.max(
        0,
        Math.min(DADOS.length - 1, Number(pontos) || 0)
    );

    return DADOS[indice];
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

        const textoDado = personagem.salvaguardasTreinadas[nome]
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
        caixaSelecao.checked = Boolean(personagem.salvaguardasTreinadas[nome]);

        etiqueta.append(caixaSelecao);

        cartao.append(info, etiqueta);
        raiz.append(cartao);
    });
}

// Atualiza a interface.
function renderizar() {
    renderizarAtributos();

    renderizarPericias(PERICIAS, '#pericias', 'pericias');
    renderizarPericias(PERICIAS_COMBATE, '#periciasCombate', 'periciasCombate');

    renderizarSalvaguardas();

    preencherCampos();
    preencherHabilidades();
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

function preencherHabilidades() {
    document.querySelectorAll('[data-habilidade]').forEach(elemento => {
        elemento.value = personagem.habilidades[elemento.dataset.habilidade] ?? '';
    });
}

// Lê os campos antes de salvar ou exportar.
function lerCampos() {
    document.querySelectorAll('[data-campo]').forEach(elemento => {
        const chave = elemento.dataset.campo;

        if (elemento.type === 'number') {
            const minimo = elemento.min === '' ? -Infinity : Number(elemento.min);
            const maximo = elemento.max === '' ? Infinity : Number(elemento.max);
            const valor = Number(elemento.value) || 0;
            personagem[chave] = Math.max(minimo, Math.min(maximo, valor));
        } else {
            personagem[chave] = elemento.value;
        }
    });

    document.querySelectorAll('[data-habilidade]').forEach(elemento => {
        personagem.habilidades[elemento.dataset.habilidade] = elemento.value;
    });
}

// Salva a ficha no navegador.
function salvarLocal() {
    lerCampos();

    personagem.nivel = Math.max(
        1,
        Math.min(10, Number(personagem.nivel) || 1)
    );

    localStorage.setItem(
        CHAVE_ARMAZENAMENTO,
        JSON.stringify(personagem)
    );
}

// Carrega a ficha armazenada.
function carregarLocal() {
    try {
        let salvo = localStorage.getItem(CHAVE_ARMAZENAMENTO);

        if (!salvo) {
            for (const chave of CHAVES_ANTIGAS) {
                salvo = localStorage.getItem(chave);
                if (salvo) {
                    break;
                }
            }
        }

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


// Exporta a ficha em JSON.
function exportarJSON() {
    lerCampos();

    personagem.nivel = Math.max(
        1,
        Math.min(10, Number(personagem.nivel) || 1)
    );

    const arquivoBlob = new Blob(
        [JSON.stringify(personagem, null, 4)],
        { type: 'application/json' }
    );

    const endereco = URL.createObjectURL(arquivoBlob);

    const elementoLink = document.createElement('a');

    elementoLink.href = endereco;

    elementoLink.download = `neonfall-${(
        personagem.nome || 'personagem'
    ).toLowerCase().replace(/[^a-z0-9-]+/g, '-')}.json`;

    elementoLink.click();

    URL.revokeObjectURL(endereco);
}

// Importa uma ficha JSON.
function importarJSON(arquivo) {
    if (!arquivo) {
        return;
    }

    const leitor = new FileReader();

    leitor.onload = () => {
        try {
            personagem = normalizarPersonagem(
                JSON.parse(leitor.result)
            );

            renderizar();
            salvarLocal();

            alert('Ficha importada e salva localmente.');
        } catch (erro) {
            alert('Arquivo JSON inválido ou incompatível.');

            console.error(erro);
        }
    };

    leitor.readAsText(arquivo);
}


// Caixa de seleção de treinamento atualiza apenas o dado exibido.
document.addEventListener('change', evento => {
    const caixaSelecao = evento.target.closest('[data-salvaguarda-treinada]');

    if (!caixaSelecao) {
        return;
    }

    personagem.salvaguardasTreinadas[
        caixaSelecao.dataset.salvaguardaTreinada
    ] = caixaSelecao.checked;

    salvarLocal();

    const cartao = caixaSelecao.closest('.cartaoSalvaguarda');

    const info = cartao.querySelector('[data-salvaguarda]');

    const nome = info.dataset.salvaguarda;
    const chave = info.dataset.atributo;

    info.querySelector('strong').textContent =
        personagem.salvaguardasTreinadas[nome]
            ? `${dadoAtributo(chave)} / ${dadoAtributo(chave)}`
            : dadoAtributo(chave);
});

// Campos de pontos e texto salvam automaticamente.
document.addEventListener('input', evento => {
    if (evento.target.matches('[data-atributo]')) {
        const chave = evento.target.dataset.atributo;
        const limite = limitePontosPorNivel();

        personagem.atributos[chave] = Math.max(
            0,
            Math.min(limite, Number(evento.target.value) || 0)
        );
        evento.target.value = personagem.atributos[chave];

        // Atualiza o dado do atributo sem recriar o campo.
        const cartao = evento.target.closest('.cartaoAtributo');

        cartao.querySelector('.etiquetaDado').textContent =
            dadoAtributo(chave);

        // Atualiza os dados exibidos nas salvaguardas.
        atualizarDadosSalvaguardas();
        atualizarTotais();

        salvarLocal();

    } else if (evento.target.matches('[data-pontos-pericia]')) {
        const nome = evento.target.dataset.pontosPericia;
        const tipo = evento.target.dataset.tipoPericia || 'pericias';
        const limite = limitePontosPorNivel();

        if (!personagem[tipo]) {
            personagem[tipo] = {};
        }

        personagem[tipo][nome] = Math.max(
            0,
            Math.min(limite, Number(evento.target.value) || 0)
        );
        evento.target.value = personagem[tipo][nome];

        // Atualiza o dado exibido sem recriar os campos.
        atualizarDadoPericia(nome, tipo);
        atualizarTotais();

        salvarLocal();

    } else if (evento.target.matches('[data-campo]')) {
        if (evento.target.dataset.campo === 'nivel') {
            const nivel = Math.max(
                1,
                Math.min(10, Number(evento.target.value) || 1)
            );
            personagem.nivel = nivel;
            evento.target.value = nivel;
            aplicarLimiteDePontos();
            atualizarLimitesNosCampos();
            renderizarAtributos();
            renderizarPericias(PERICIAS, '#pericias', 'pericias');
            renderizarPericias(PERICIAS_COMBATE, '#periciasCombate', 'periciasCombate');
            renderizarSalvaguardas();
            atualizarTotais();
        } else {
            if (evento.target.type === 'number') {
                const minimo = evento.target.min === '' ? -Infinity : Number(evento.target.min);
                const maximo = evento.target.max === '' ? Infinity : Number(evento.target.max);
                personagem[evento.target.dataset.campo] = Math.max(
                    minimo,
                    Math.min(maximo, Number(evento.target.value) || 0)
                );
            } else {
                personagem[evento.target.dataset.campo] = evento.target.value;
            }
        }

        salvarLocal();

    } else if (evento.target.matches('[data-habilidade]')) {
        personagem.habilidades[
            evento.target.dataset.habilidade
        ] = evento.target.value;

        salvarLocal();
    }
});

// Botões de mais e menos ajustam os pontos em todas as plataformas.
document.addEventListener('click', evento => {
    const botao = evento.target.closest('[data-ajuste]');

    if (!botao) {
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
            personagem.salvaguardasTreinadas[nome]
                ? `${dadoAtributo(chave)} / ${dadoAtributo(chave)}`
                : dadoAtributo(chave);
    });
}

function totalAtributos() {
    return Object.values(personagem.atributos).reduce(
        (soma, valor) => soma + (Number(valor) || 0),
        0
    );
}

function totalPericiasLista(lista, tipo = 'pericias') {
    return lista.reduce(
        (soma, [nome]) => soma + pontosPericia(nome, tipo),
        0
    );
}

function atualizarTotais() {
    const atributos = document.querySelector('#totalAtributos');
    const pericias = document.querySelector('#totalPericias');
    const combate = document.querySelector('#totalCombate');

    if (atributos) {
        atributos.textContent = `${totalAtributos()} pts`;
    }

    if (pericias) {
        pericias.textContent = `${totalPericiasLista(PERICIAS, 'pericias')} pts`;
    }

    if (combate) {
        combate.textContent = `${totalPericiasLista(PERICIAS_COMBATE, 'periciasCombate')} pts`;
    }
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

// Exportação.
document.querySelector('#botaoExportar').addEventListener(
    'click',
    exportarJSON
);

// Importação.
document.querySelector('#arquivoImportar').addEventListener(
    'change',
    evento => {
        importarJSON(evento.target.files[0]);

        evento.target.value = '';
    }
);


// Cria uma nova ficha.
document.querySelector('#botaoNovo').addEventListener(
    'click',
    () => {
        if (
            !confirm(
                'Criar uma ficha nova? Isso substituirá a ficha salva neste navegador.'
            )
        ) {
            return;
        }

        personagem = personagemPadrao();

        renderizar();
        salvarLocal();
    }
);

// Inicialização.
carregarLocal();
renderizar();
