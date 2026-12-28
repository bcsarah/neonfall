// Neonfall: estado da ficha de inimigo e persistência local.

const CHAVE_ARMAZENAMENTO = 'neonfall-inimigo-v1';

// Avisos na página, no lugar de diálogos nativos.
const aviso = document.querySelector('#aviso');
const avisoTexto = document.querySelector('#avisoTexto');
let temporizadorAviso = null;

function ocultarAviso() {
    aviso.hidden = true;
    clearTimeout(temporizadorAviso);
}

function mostrarAviso(mensagem, erro = false) {
    avisoTexto.textContent = mensagem;
    aviso.classList.toggle('erro', erro);
    aviso.hidden = false;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(ocultarAviso, 4500);
}

document.querySelector('#botaoFecharAviso').addEventListener('click', ocultarAviso);
const LIMITE_PONTOS = 9;

const NOMES_ATRIBUTOS = {
    FIS: 'Físico',
    AGI: 'Agilidade',
    INT: 'Intelecto',
    PRE: 'Presença'
};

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

const OPCOES_SALVAGUARDA = [
    ...SALVAGUARDAS.map(([nome]) => nome),
    'Nenhuma'
];

const TIPOS_HABILIDADE = [
    'Ofensiva',
    'Defensiva',
    'Controle',
    'Suporte',
    'Passiva'
];

const ACES_HABILIDADE = [
    'Padrão',
    'Bônus',
    'Reação',
    'Livre'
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

let inimigo = inimigoPadrao();

function novoId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function escaparHtml(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, (caractere) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[caractere]));
}

function opcoesSelect(opcoes, selecionada) {
    return opcoes.map((opcao) =>
        `<option value="${escaparHtml(opcao)}"${opcao === selecionada ? ' selected' : ''}>${escaparHtml(opcao)}</option>`
    ).join('');
}

function opcoesAtributo(selecionada) {
    return Object.entries(NOMES_ATRIBUTOS).map(([chave, nome]) =>
        `<option value="${escaparHtml(chave)}"${chave === selecionada ? ' selected' : ''}>${escaparHtml(nome)}</option>`
    ).join('');
}

// Define a estrutura padrão da ficha.
function inimigoPadrao() {
    return {
        nome: '',
        nivel: 1,

        atributos: {
            FIS: 0,
            AGI: 0,
            INT: 0,
            PRE: 0
        },

        periciasCombate: {},

        salvaguardasTreinadas: {
            Física: false,
            Reflexos: false,
            Tecnológica: false,
            Social: false
        },

        pvAtuais: 0,
        pvMaximos: 0,
        defesa: 0,
        reducaoDano: 0,

        ataques: [],
        habilidades: [],
        notas: ''
    };
}

function ataquePadrao() {
    return {
        id: novoId(),
        nome: '',
        pericia: 'Luta',
        atributo: 'FIS',
        bonus: 0,
        dano: '',
        alcance: ''
    };
}

function habilidadePadrao() {
    return {
        id: novoId(),
        nome: '',
        tipo: 'Ofensiva',
        acao: 'Padrão',
        alcance: '',
        duracao: '',
        efeito: '',
        salvaguarda: 'Nenhuma',
        usosAtuais: 0,
        usosMaximos: 0
    };
}

const objeto = (valor) => (
    valor && typeof valor === 'object' && !Array.isArray(valor) ? valor : {}
);
const texto = (valor, padrao = '') => (
    typeof valor === 'string' ? valor : (valor == null ? padrao : String(valor))
);
const numeroMin = (valor, minimo = 0) => Math.max(minimo, Number(valor) || 0);
const ponto = (valor) => Math.max(
    0,
    Math.min(LIMITE_PONTOS, Math.round(Number(valor) || 0))
);

function normalizarAtaque(dados) {
    const fonte = objeto(dados);
    const pericia = PERICIAS_COMBATE.some(([nome]) => nome === fonte.pericia)
        ? fonte.pericia
        : 'Luta';
    const atributo = Object.prototype.hasOwnProperty.call(NOMES_ATRIBUTOS, fonte.atributo)
        ? fonte.atributo
        : 'FIS';

    return {
        id: novoId(),
        nome: texto(fonte.nome),
        pericia,
        atributo,
        bonus: Number.isFinite(Number(fonte.bonus)) ? Math.round(Number(fonte.bonus)) : 0,
        dano: texto(fonte.dano),
        alcance: texto(fonte.alcance)
    };
}

function normalizarHabilidade(dados) {
    const fonte = objeto(dados);
    const usosMaximos = numeroMin(fonte.usosMaximos);

    return {
        id: novoId(),
        nome: texto(fonte.nome),
        tipo: TIPOS_HABILIDADE.includes(fonte.tipo) ? fonte.tipo : 'Ofensiva',
        acao: ACES_HABILIDADE.includes(fonte.acao) ? fonte.acao : 'Padrão',
        alcance: texto(fonte.alcance),
        duracao: texto(fonte.duracao),
        efeito: texto(fonte.efeito),
        salvaguarda: OPCOES_SALVAGUARDA.includes(fonte.salvaguarda)
            ? fonte.salvaguarda
            : 'Nenhuma',
        usosMaximos,
        usosAtuais: Math.min(usosMaximos, numeroMin(fonte.usosAtuais))
    };
}

// Normaliza fichas importadas e preenche campos ausentes.
function normalizarInimigo(dados) {
    const fonte = objeto(dados);
    const base = inimigoPadrao();
    const atributosFonte = objeto(fonte.atributos);
    const periciasFonte = objeto(fonte.periciasCombate);
    const salvaguardasFonte = objeto(fonte.salvaguardasTreinadas);

    const atributos = {};
    Object.keys(NOMES_ATRIBUTOS).forEach((chave) => {
        const valor = ponto(atributosFonte[chave]);
        if (valor !== 0) {
            atributos[chave] = valor;
        }
    });

    const periciasCombate = {};
    PERICIAS_COMBATE.forEach(([nome]) => {
        const valor = ponto(periciasFonte[nome]);
        if (valor !== 0) {
            periciasCombate[nome] = valor;
        }
    });

    const salvaguardasTreinadas = Object.fromEntries(
        SALVAGUARDAS.map(([nome]) => [nome, Boolean(salvaguardasFonte[nome])])
    );

    return {
        ...base,
        nome: texto(fonte.nome),
        nivel: Math.max(1, Math.min(10, Math.round(Number(fonte.nivel) || 1))),
        atributos,
        periciasCombate,
        salvaguardasTreinadas,
        pvAtuais: numeroMin(fonte.pvAtuais),
        pvMaximos: numeroMin(fonte.pvMaximos),
        defesa: numeroMin(fonte.defesa),
        reducaoDano: numeroMin(fonte.reducaoDano),
        ataques: Array.isArray(fonte.ataques)
            ? fonte.ataques.slice(0, 50).map(normalizarAtaque)
            : [],
        habilidades: Array.isArray(fonte.habilidades)
            ? fonte.habilidades.slice(0, 50).map(normalizarHabilidade)
            : [],
        notas: texto(fonte.notas)
    };
}

// Converte pontos em dados seguindo a tabela (0 a 9).
function dadoPorPontos(pontos) {
    const indice = Math.max(
        0,
        Math.min(DADOS.length - 1, Math.round(Number(pontos) || 0))
    );

    return DADOS[indice];
}

function pontosAtributo(chave) {
    return Number(inimigo.atributos[chave]) || 0;
}

function dadoAtributo(chave) {
    return dadoPorPontos(pontosAtributo(chave));
}

function pontosPericia(nome) {
    return Number(inimigo.periciasCombate[nome]) || 0;
}

function dadoPericia(nome) {
    return dadoPorPontos(pontosPericia(nome));
}

function textoSalvaguarda(nome) {
    const chave = SALVAGUARDAS.find(([item]) => item === nome)?.[1];
    const dado = dadoAtributo(chave);
    return inimigo.salvaguardasTreinadas[nome] ? `${dado} / ${dado}` : dado;
}

function textoAcerto(ataque) {
    return `${dadoAtributo(ataque.atributo)} / ${dadoPericia(ataque.pericia)}`;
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
                    max="${LIMITE_PONTOS}"
                    value="${pontosAtributo(chave)}"
                >
                <button type="button" class="botaoPonto" data-ajuste="1" aria-label="Aumentar pontos de ${nome}">+</button>
            </div>
        `;

        raiz.append(cartao);
    });
}

// Monta as perícias de combate.
function renderizarPericias() {
    const raiz = document.querySelector('#periciasCombate');

    raiz.innerHTML = '';

    PERICIAS_COMBATE.forEach(([nome, atributo]) => {
        const cartao = document.createElement('div');

        cartao.className = 'cartaoPericia';

        cartao.innerHTML = `
            <div class="botaoRolagem">
                <span class="nomeRolagem">
                    ${nome} <small>(${atributo})</small>
                </span>
                <strong>${dadoPericia(nome)}</strong>
            </div>

            <div class="pontosPericia">
                <button type="button" class="botaoPonto" data-ajuste="-1" aria-label="Diminuir pontos em ${nome}">&minus;</button>
                <input
                    data-pontos-pericia="${nome}"
                    aria-label="Pontos em ${nome}"
                    type="number"
                    min="0"
                    max="${LIMITE_PONTOS}"
                    value="${pontosPericia(nome)}"
                >
                <button type="button" class="botaoPonto" data-ajuste="1" aria-label="Aumentar pontos em ${nome}">+</button>
            </div>
        `;

        raiz.append(cartao);
    });
}

// Monta salvaguardas com caixa de treinamento.
function renderizarSalvaguardas() {
    const raiz = document.querySelector('#salvaguardas');

    raiz.innerHTML = '';

    SALVAGUARDAS.forEach(([nome, chave]) => {
        const cartao = document.createElement('div');

        cartao.className = 'cartaoSalvaguarda';

        cartao.innerHTML = `
            <div class="botaoRolagem botaoSalvaguarda" data-salvaguarda="${nome}" data-atributo="${chave}">
                <span class="nomeRolagem">
                    ${nome} <small>(${chave})</small>
                </span>
                <strong>${textoSalvaguarda(nome)}</strong>
            </div>

            <label class="treinamento" title="Treinada: rola dois dados e fica com o maior">
                <input
                    type="checkbox"
                    data-salvaguarda-treinada="${nome}"
                    ${inimigo.salvaguardasTreinadas[nome] ? 'checked' : ''}
                    aria-label="Salvaguarda ${nome} treinada"
                >
            </label>
        `;

        raiz.append(cartao);
    });
}

function renderizarAtaques() {
    const raiz = document.querySelector('#ataques');

    raiz.innerHTML = inimigo.ataques.map((ataque) => `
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
                    Perícia
                    <select data-ataque-campo="pericia">
                        ${opcoesSelect(PERICIAS_COMBATE.map(([nome]) => nome), ataque.pericia)}
                    </select>
                </label>

                <label>
                    Atributo
                    <select data-ataque-campo="atributo">
                        ${opcoesAtributo(ataque.atributo)}
                    </select>
                </label>

                <label>
                    Bônus
                    <input data-ataque-campo="bonus" type="number" value="${ataque.bonus}">
                </label>

                <label>
                    Dano
                    <input data-ataque-campo="dano" value="${escaparHtml(ataque.dano)}">
                </label>

                <label>
                    Alcance
                    <input data-ataque-campo="alcance" value="${escaparHtml(ataque.alcance)}">
                </label>
            </div>
        </article>
    `).join('');

    document.querySelector('#vazioAtaques').hidden = inimigo.ataques.length > 0;
}

function atualizarControleUsos(cartao, usosMaximos) {
    const desativado = usosMaximos === 0;

    cartao.querySelectorAll(
        '.controleUsos .controlePontos button, [data-habilidade-campo="usosAtuais"]'
    ).forEach((elemento) => {
        elemento.disabled = desativado;
    });
}

function renderizarHabilidades() {
    const raiz = document.querySelector('#habilidades');

    raiz.innerHTML = inimigo.habilidades.map((habilidade) => `
        <article class="cartaoHabilidade" data-habilidade-id="${escaparHtml(habilidade.id)}">
            <div class="cartaoCabecalho">
                <label class="campoNomeHabilidade">
                    Habilidade
                    <input data-habilidade-campo="nome" value="${escaparHtml(habilidade.nome)}" autocomplete="off">
                </label>

                <div class="blocoUsos">
                    <span class="rotuloCampo">Usos</span>
                    <div class="controleUsos">
                        <div class="controlePontos">
                            <button type="button" class="botaoPonto" data-ajuste="-1" aria-label="Diminuir usos restantes">&minus;</button>
                            <input
                                data-habilidade-campo="usosAtuais"
                                type="number"
                                min="0"
                                max="${habilidade.usosMaximos}"
                                value="${habilidade.usosAtuais}"
                                aria-label="Usos restantes"
                            >
                            <button type="button" class="botaoPonto" data-ajuste="1" aria-label="Aumentar usos restantes">+</button>
                        </div>
                        <span class="separadorRecurso">/</span>
                        <input
                            data-habilidade-campo="usosMaximos"
                            type="number"
                            min="0"
                            class="entradaMaximo"
                            value="${habilidade.usosMaximos}"
                            aria-label="Usos máximos"
                        >
                    </div>
                </div>

                <button type="button" class="botaoRemover" data-remover-habilidade="${escaparHtml(habilidade.id)}" aria-label="Remover habilidade">&times;</button>
            </div>

            <div class="gradeCamposHabilidade">
                <label>
                    Tipo
                    <select data-habilidade-campo="tipo">
                        ${opcoesSelect(TIPOS_HABILIDADE, habilidade.tipo)}
                    </select>
                </label>

                <label>
                    Ação
                    <select data-habilidade-campo="acao">
                        ${opcoesSelect(ACES_HABILIDADE, habilidade.acao)}
                    </select>
                </label>

                <label>
                    Alcance
                    <input data-habilidade-campo="alcance" value="${escaparHtml(habilidade.alcance)}">
                </label>

                <label>
                    Duração
                    <input data-habilidade-campo="duracao" value="${escaparHtml(habilidade.duracao)}">
                </label>

                <label>
                    Salvaguarda
                    <select data-habilidade-campo="salvaguarda">
                        ${opcoesSelect(OPCOES_SALVAGUARDA, habilidade.salvaguarda)}
                    </select>
                </label>

                <label class="campoEfeito">
                    Efeito
                    <textarea data-habilidade-campo="efeito" rows="3">${escaparHtml(habilidade.efeito)}</textarea>
                </label>
            </div>
        </article>
    `).join('');

    document.querySelector('#vazioHabilidades').hidden = inimigo.habilidades.length > 0;

    raiz.querySelectorAll('[data-habilidade-id]').forEach((cartao) => {
        const habilidade = inimigo.habilidades.find(
            (item) => item.id === cartao.dataset.habilidadeId
        );
        if (habilidade) {
            atualizarControleUsos(cartao, habilidade.usosMaximos);
        }
    });
}

// Atualiza a interface.
function renderizar() {
    renderizarAtributos();
    renderizarPericias();
    renderizarSalvaguardas();
    renderizarAtaques();
    renderizarHabilidades();
    preencherCampos();
}

function preencherCampos() {
    document.querySelectorAll('[data-campo]').forEach((elemento) => {
        const chave = elemento.dataset.campo;

        if (chave in inimigo) {
            elemento.value = inimigo[chave] ?? '';
        }
    });
}

// Lê os campos antes de salvar ou exportar.
function lerCampos() {
    document.querySelectorAll('[data-campo]').forEach((elemento) => {
        const chave = elemento.dataset.campo;

        if (!(chave in inimigo)) {
            return;
        }

        if (elemento.type === 'number') {
            const minimo = elemento.min === '' ? 0 : Number(elemento.min);
            const maximo = elemento.max === '' ? Infinity : Number(elemento.max);
            const valor = Math.max(
                minimo,
                Math.min(maximo, Math.round(Number(elemento.value) || minimo))
            );

            inimigo[chave] = valor;
            elemento.value = valor;
        } else {
            inimigo[chave] = elemento.value;
        }
    });
}

function salvarLocal() {
    lerCampos();
    localStorage.setItem(CHAVE_ARMAZENAMENTO, JSON.stringify(inimigo));
}

function carregarLocal() {
    try {
        const salvo = localStorage.getItem(CHAVE_ARMAZENAMENTO);

        if (salvo) {
            inimigo = normalizarInimigo(JSON.parse(salvo));
        }
    } catch (erro) {
        console.warn(
            'Não foi possível carregar a ficha local:',
            erro
        );
    }
}

function obterJSONInimigo() {
    lerCampos();
    return JSON.stringify(inimigo, null, 4);
}

function nomeArquivoInimigo() {
    return (inimigo.nome || 'inimigo')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'inimigo';
}

function salvarArquivoJSON() {
    const json = obterJSONInimigo();
    const arquivoBlob = new Blob([json], { type: 'application/json' });
    const endereco = URL.createObjectURL(arquivoBlob);
    const elementoLink = document.createElement('a');

    elementoLink.href = endereco;
    elementoLink.download = `neonfall-inimigo-${nomeArquivoInimigo()}.json`;
    elementoLink.click();

    URL.revokeObjectURL(endereco);
}

async function copiarJSONInimigo() {
    const json = obterJSONInimigo();

    if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
            await navigator.clipboard.writeText(json);
            return;
        } catch (_) {
            // tenta fallback abaixo
        }
    }

    const area = document.createElement('textarea');
    area.value = json;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.append(area);
    area.select();
    area.setSelectionRange(0, json.length);
    const copiou = document.execCommand('copy');
    area.remove();

    if (!copiou) {
        throw new Error('Não foi possível copiar o JSON.');
    }
}

function aplicarInimigoImportado(dados) {
    inimigo = normalizarInimigo(dados);
    renderizar();
    salvarLocal();
}

function importarJSONTexto(texto) {
    const dados = JSON.parse(texto);
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
        throw new Error('JSON da ficha deve ser um objeto.');
    }
    aplicarInimigoImportado(dados);
    mostrarAviso('Ficha de inimigo importada e salva localmente.');
}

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

function atualizarDadosSalvaguardas() {
    document.querySelectorAll('[data-salvaguarda]').forEach((info) => {
        info.querySelector('strong').textContent = textoSalvaguarda(info.dataset.salvaguarda);
    });
}

function atualizarAcertos() {
    document.querySelectorAll('[data-ataque-id]').forEach((cartao) => {
        const ataque = inimigo.ataques.find((item) => item.id === cartao.dataset.ataqueId);
        if (ataque) {
            cartao.querySelector('.etiquetaAcerto').textContent = textoAcerto(ataque);
        }
    });
}

function atualizarAtaque(elemento) {
    const cartao = elemento.closest('[data-ataque-id]');
    const ataque = inimigo.ataques.find((item) => item.id === cartao?.dataset.ataqueId);

    if (!ataque) {
        return;
    }

    const campo = elemento.dataset.ataqueCampo;

    if (campo === 'bonus') {
        const valor = Number.isFinite(Number(elemento.value))
            ? Math.round(Number(elemento.value))
            : 0;
        ataque.bonus = valor;
        elemento.value = valor;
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
    const habilidade = inimigo.habilidades.find(
        (item) => item.id === cartao?.dataset.habilidadeId
    );

    if (!habilidade) {
        return;
    }

    const campo = elemento.dataset.habilidadeCampo;

    if (campo === 'usosMaximos' || campo === 'usosAtuais') {
        const valor = Math.max(0, Math.round(Number(elemento.value) || 0));

        if (campo === 'usosMaximos') {
            habilidade.usosMaximos = valor;
            habilidade.usosAtuais = Math.min(habilidade.usosAtuais, valor);
            elemento.value = valor;

            const entradaAtual = cartao.querySelector('[data-habilidade-campo="usosAtuais"]');
            entradaAtual.max = valor;
            entradaAtual.value = habilidade.usosAtuais;
            atualizarControleUsos(cartao, valor);
        } else {
            habilidade.usosAtuais = Math.min(valor, habilidade.usosMaximos);
            elemento.value = habilidade.usosAtuais;
        }
    } else {
        habilidade[campo] = elemento.value;
    }

    salvarLocal();
}

// Caixa de seleção de treinamento atualiza apenas o dado exibido.
document.addEventListener('change', (evento) => {
    const caixaSelecao = evento.target.closest('[data-salvaguarda-treinada]');

    if (!caixaSelecao) {
        return;
    }

    const nome = caixaSelecao.dataset.salvaguardaTreinada;
    inimigo.salvaguardasTreinadas[nome] = caixaSelecao.checked;

    const info = caixaSelecao.closest('.cartaoSalvaguarda').querySelector('[data-salvaguarda]');
    info.querySelector('strong').textContent = textoSalvaguarda(nome);

    salvarLocal();
});

// Campos de pontos, texto e listas salvam automaticamente.
document.addEventListener('input', (evento) => {
    const alvo = evento.target;

    if (alvo.matches('[data-ataque-campo]')) {
        atualizarAtaque(alvo);
        return;
    }

    if (alvo.matches('[data-habilidade-campo]')) {
        atualizarHabilidade(alvo);
        return;
    }

    if (alvo.matches('[data-atributo]')) {
        const chave = alvo.dataset.atributo;
        const valor = ponto(alvo.value);

        if (valor === 0) {
            delete inimigo.atributos[chave];
        } else {
            inimigo.atributos[chave] = valor;
        }
        alvo.value = valor;

        alvo.closest('.cartaoAtributo').querySelector('.etiquetaDado').textContent =
            dadoAtributo(chave);

        atualizarDadosSalvaguardas();
        atualizarAcertos();
        salvarLocal();

    } else if (alvo.matches('[data-pontos-pericia]')) {
        const nome = alvo.dataset.pontosPericia;
        const valor = ponto(alvo.value);

        if (valor === 0) {
            delete inimigo.periciasCombate[nome];
        } else {
            inimigo.periciasCombate[nome] = valor;
        }
        alvo.value = valor;

        alvo.closest('.cartaoPericia').querySelector('.botaoRolagem strong').textContent =
            dadoPericia(nome);

        atualizarAcertos();
        salvarLocal();

    } else if (alvo.matches('[data-campo]')) {
        const chave = alvo.dataset.campo;

        if (!(chave in inimigo)) {
            return;
        }

        if (alvo.type === 'number') {
            const minimo = alvo.min === '' ? 0 : Number(alvo.min);
            const maximo = alvo.max === '' ? Infinity : Number(alvo.max);
            const valor = Math.max(
                minimo,
                Math.min(maximo, Math.round(Number(alvo.value) || minimo))
            );
            inimigo[chave] = valor;
            alvo.value = valor;
        } else {
            inimigo[chave] = alvo.value;
        }

        salvarLocal();
    }
});

// Botões de mais e menos ajustam os valores em todas as plataformas.
document.addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-ajuste]');

    if (botao) {
        const entrada = botao.parentElement.querySelector('input');

        if (!entrada || entrada.disabled) {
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
        return;
    }

    const removerAtaque = evento.target.closest('[data-remover-ataque]');

    if (removerAtaque) {
        inimigo.ataques = inimigo.ataques.filter(
            (item) => item.id !== removerAtaque.dataset.removerAtaque
        );
        renderizarAtaques();
        salvarLocal();
        return;
    }

    const removerHabilidade = evento.target.closest('[data-remover-habilidade]');

    if (removerHabilidade) {
        inimigo.habilidades = inimigo.habilidades.filter(
            (item) => item.id !== removerHabilidade.dataset.removerHabilidade
        );
        renderizarHabilidades();
        salvarLocal();
    }
});

document.querySelector('#botaoAdicionarAtaque').addEventListener('click', () => {
    inimigo.ataques.push(ataquePadrao());
    renderizarAtaques();
    salvarLocal();
    document.querySelector('#ataques').lastElementChild
        ?.querySelector('[data-ataque-campo="nome"]')
        ?.focus();
});

document.querySelector('#botaoAdicionarHabilidade').addEventListener('click', () => {
    inimigo.habilidades.push(habilidadePadrao());
    renderizarHabilidades();
    salvarLocal();
    document.querySelector('#habilidades').lastElementChild
        ?.querySelector('[data-habilidade-campo="nome"]')
        ?.focus();
});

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
        await copiarJSONInimigo();
        fecharModalExportar();
        mostrarAviso('JSON copiado para a área de transferência.');
    } catch (erro) {
        mostrarAviso('Não foi possível copiar o JSON.', true);
        console.error(erro);
    }
});

// Importação.
document.querySelector('#arquivoImportar').addEventListener('change', (evento) => {
    importarJSON(evento.target.files[0]);
    evento.target.value = '';
});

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

// Modal de confirmação para criar um novo inimigo.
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

// Cria uma nova ficha de inimigo.
document.querySelector('#botaoNovo').addEventListener('click', () => {
    abrirConfirmacao(
        'Novo inimigo',
        'Criar uma ficha de inimigo nova? Isso substituirá a ficha salva neste navegador.',
        () => {
            inimigo = inimigoPadrao();
            renderizar();
            salvarLocal();
            mostrarAviso('Nova ficha de inimigo criada.');
        }
    );
});

// Inicialização.
carregarLocal();
renderizar();
