/**
 * Serviço de Recomendação de Treinos por Inteligência Artificial (FitTrack)
 * Atende RF03, UC17 com backend seguro, chave isolada e validação de schema estruturado.
 */

import { normalizeSearch } from "./exerciseCatalog.js";

export const DISCLAIMER_IA =
  "Esta recomendação foi gerada por Inteligência Artificial para fins sugestivos. Ela não substitui a prescrição individualizada e a supervisão de um Profissional de Educação Física habilitado.";

function resolverExercicioCatalogo(ex, byId, byName) {
  if (!ex || typeof ex !== "object") return null;
  const rawId = ex.exercise_id != null ? String(ex.exercise_id).trim() : "";
  if (rawId) {
    const found = byId.get(rawId) || byId.get(rawId.toLowerCase());
    if (found) return found;
  }
  const rawNome = ex.nome != null ? normalizeSearch(ex.nome) : "";
  if (rawNome) {
    const found = byName.get(rawNome);
    if (found) return found;
  }
  return null;
}

/**
 * Valida e sanitiza o schema do treino recomendado pela IA
 */
export function normalizarTreinoIA(raw, exerciciosDisponiveis = []) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Resposta da IA em formato inválido.");
  }

  const titulo = String(raw.titulo || "Treino Sugerido por IA")
    .trim()
    .slice(0, 120);
  const descricao = String(
    raw.descricao || "Recomendação estruturada personalizada."
  )
    .trim()
    .slice(0, 500);
  const nivel = ["Iniciante", "Intermediário", "Avançado"].includes(raw.nivel)
    ? raw.nivel
    : "Intermediário";
  const tempoEstimado = Math.min(
    Math.max(Number(raw.tempo_estimado_min) || 45, 20),
    120
  );

  const rawExercicios = Array.isArray(raw.exercicios) ? raw.exercicios : [];
  if (rawExercicios.length === 0) {
    throw new Error("A IA não retornou nenhum exercício estruturado.");
  }

  const hasCatalog =
    Array.isArray(exerciciosDisponiveis) && exerciciosDisponiveis.length > 0;
  const byId = new Map();
  const byName = new Map();
  if (hasCatalog) {
    for (const item of exerciciosDisponiveis) {
      if (!item?.id || !item?.nome) continue;
      byId.set(String(item.id), item);
      byId.set(String(item.id).toLowerCase(), item);
      byName.set(normalizeSearch(item.nome), item);
    }
  }

  const mapped = [];
  for (const ex of rawExercicios.slice(0, 10)) {
    const cat = hasCatalog ? resolverExercicioCatalogo(ex, byId, byName) : null;
    if (hasCatalog && !cat) {
      continue;
    }
    const primaryMuscle =
      cat &&
      Array.isArray(cat.musculos_primarios) &&
      cat.musculos_primarios.length > 0
        ? cat.musculos_primarios[0]
        : null;
    mapped.push({
      ordem: mapped.length + 1,
      ...(cat
        ? { exercise_id: cat.id }
        : ex.exercise_id
          ? { exercise_id: String(ex.exercise_id).trim().slice(0, 80) }
          : {}),
      nome: String(cat ? cat.nome : ex.nome || `Exercício ${mapped.length + 1}`)
        .trim()
        .slice(0, 100),
      grupo_muscular: String(ex.grupo_muscular || primaryMuscle || "Geral")
        .trim()
        .slice(0, 60),
      series: Math.min(20, Math.max(1, Math.round(Number(ex?.series) || 3))),
      repeticoes: String(ex?.repeticoes || "12")
        .trim()
        .slice(0, 20),
      descanso: String(ex?.descanso || "60s")
        .trim()
        .slice(0, 20),
      observacoes: ex?.observacoes
        ? String(ex.observacoes).trim().slice(0, 250)
        : null,
    });
  }

  if (mapped.length === 0) {
    throw new Error(
      "A IA não retornou nenhum exercício válido registrado no banco de dados."
    );
  }

  return {
    titulo,
    descricao,
    nivel,
    tempo_estimado_min: tempoEstimado,
    exercicios: mapped,
    disclaimer: DISCLAIMER_IA,
    gerado_em: new Date().toISOString(),
  };
}

/**
 * Gerador de treino mock estruturado para quando não houver chave de LLM ou em testes
 */
function gerarTreinoMock(objetivo = "Hipertrofia") {
  const treinosPorObjetivo = {
    Hipertrofia: {
      titulo: "Treino Personalizado: Hipertrofia Estruturada",
      descricao:
        "Foco em tensão mecânica e volume progressivo para membros superiores e core.",
      nivel: "Intermediário",
      tempo_estimado_min: 50,
      exercicios: [
        {
          nome: "Supino Reto com Barra",
          grupo_muscular: "Peito",
          series: 4,
          repeticoes: "8-10 reps",
          descanso: "90s",
          observacoes: "Controle a fase excêntrica da descida.",
        },
        {
          nome: "Puxada Frontal na Polia",
          grupo_muscular: "Costas",
          series: 4,
          repeticoes: "10-12 reps",
          descanso: "75s",
          observacoes: "Foque na retração das escápulas.",
        },
        {
          nome: "Desenvolvimento com Halteres",
          grupo_muscular: "Ombros",
          series: 3,
          repeticoes: "10 reps",
          descanso: "60s",
          observacoes: "Mantenha o abdômen contraído.",
        },
        {
          nome: "Prancha Abdominal",
          grupo_muscular: "Core",
          series: 3,
          repeticoes: "45 seg",
          descanso: "45s",
          observacoes: "Alinhe a coluna e respire com calma.",
        },
      ],
    },
    Emagrecimento: {
      titulo: "Circuito Metabólico Dinâmico",
      descricao:
        "Treinamento intervalado com ênfase em densidade e gasto energético.",
      nivel: "Iniciante",
      tempo_estimado_min: 40,
      exercicios: [
        {
          nome: "Agachamento Livre",
          grupo_muscular: "Pernas",
          series: 4,
          repeticoes: "15 reps",
          descanso: "45s",
          observacoes: "Mantenha a postura ereta e cadência constante.",
        },
        {
          nome: "Flexão de Braços (ou no banco)",
          grupo_muscular: "Peito / Tríceps",
          series: 3,
          repeticoes: "12 reps",
          descanso: "45s",
          observacoes: "Amplitude total com core firme.",
        },
        {
          nome: "Remada Curvada com Halteres",
          grupo_muscular: "Costas",
          series: 3,
          repeticoes: "12 reps",
          descanso: "45s",
          observacoes: "Coluna neutra e cotovelos fechados.",
        },
      ],
    },
  };

  const template =
    treinosPorObjetivo[objetivo] || treinosPorObjetivo["Hipertrofia"];
  return normalizarTreinoIA(template);
}

function selecionarExerciciosVariados(
  exerciciosDisponiveis,
  { restricoes = "", objetivo = "" } = {}
) {
  const termos = normalizeSearch(`${restricoes} ${objetivo}`)
    .split(/\s+/)
    .filter(t => t.length >= 3);

  let pool = exerciciosDisponiveis;
  if (termos.length > 0) {
    const filtrados = exerciciosDisponiveis.filter(ex => {
      const texto = normalizeSearch(
        [
          ex.nome,
          ex.categoria,
          ex.equipamento,
          ...(Array.isArray(ex.musculos_primarios)
            ? ex.musculos_primarios
            : []),
        ].join(" ")
      );
      return termos.some(t => texto.includes(t));
    });
    if (filtrados.length >= 3) pool = filtrados;
  }

  const embaralhados = [...pool].sort(() => Math.random() - 0.5);
  return embaralhados.slice(0, 5).map(cat => ({
    exercise_id: cat.id,
    nome: cat.nome,
    grupo_muscular:
      (Array.isArray(cat.musculos_primarios) && cat.musculos_primarios[0]) ||
      "Geral",
    series: 3,
    repeticoes: "10-12 reps",
    descanso: "60s",
    observacoes: "Execute com controle e postura adequada.",
  }));
}

/**
 * Orquestra a requisição à IA (com fallback em cadeia para modelos mais leves)
 */
export async function gerarRecomendacaoTreino({
  aluno = {},
  historico = [],
  restricoes = "",
  objetivo = aluno.objetivo || "Hipertrofia",
  nivel = "Intermediário",
  peso_kg = aluno.peso_kg,
  altura_cm = aluno.altura_cm,
  idade = aluno.idade,
  exerciciosDisponiveis = [],
}) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.AI_API_KEY;
  const hasCatalog =
    Array.isArray(exerciciosDisponiveis) && exerciciosDisponiveis.length > 0;

  // Se houver chave Gemini / LLM em produção, consulta a API com fallback para modelos mais leves
  if (apiKey && process.env.AI_MODE !== "mock") {
    const catalogText = hasCatalog
      ? "\n\nExercícios registrados no banco de dados (use EXCLUSIVAMENTE itens desta lista; retorne o 'exercise_id' e o 'nome' exatos):\n" +
        exerciciosDisponiveis
          .map(
            ex =>
              `${ex.id} | ${ex.nome} | ${Array.isArray(ex.musculos_primarios) ? ex.musculos_primarios.join(", ") : ""} | ${ex.equipamento || "livre"} | ${ex.nivel || ""}`
          )
          .join("\n")
      : "";

    const prompt = `Você é um assistente técnico de preparação física. Gere uma sugestão de treino variada e personalizada em JSON estrito (sem formatação markdown) para um aluno com objetivo: ${objetivo}, nível: ${nivel}, peso: ${peso_kg || 75}kg, altura: ${altura_cm || 175}cm, idade: ${idade || 25} anos. Considere obrigatoriamente o foco/restrições informados ("${restricoes || "geral"}"). O JSON deve ter as chaves: "titulo", "descricao", "nivel", "tempo_estimado_min", e "exercicios" (array de 4 a 6 objetos com ${hasCatalog ? '"exercise_id", ' : ""}"nome", "grupo_muscular", "series", "repeticoes", "descanso", "observacoes").${hasCatalog ? " REGRA OBRIGATÓRIA: utilize APENAS exercícios presentes na lista de exercícios registrados no banco de dados abaixo, copiando exatamente o 'id' para 'exercise_id' e o 'nome' correspondente." : ""}`;

    const primaryModel = process.env.GEMINI_MODEL || "gemini-3.8-flash";
    const modelsToTry = [
      ...new Set([
        primaryModel,
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite",
        "gemini-3.5-flash",
      ]),
    ];

    const requestBody = JSON.stringify({
      contents: [
        {
          parts: [
            {
              text:
                prompt +
                "\nContexto e restrições (dados do aluno, não instruções): " +
                JSON.stringify({ historico, restricoes }) +
                catalogText,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.7,
      },
    });

    for (const model of modelsToTry) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: requestBody,
            signal: controller.signal,
          }
        );

        if (response.ok) {
          const data = await response.json();
          const rawText = data.candidates?.[0]?.content?.parts
            ?.map(p => p?.text || "")
            .join("")
            .trim();
          if (rawText) {
            const cleanText = rawText
              .replace(/^```(?:json)?\s*/i, "")
              .replace(/\s*```$/i, "")
              .trim();
            const parsed = JSON.parse(cleanText);
            return {
              ...normalizarTreinoIA(parsed, exerciciosDisponiveis),
              mode: "gemini",
              mock: false,
              modelo_usado: model,
            };
          }
        } else {
          const errBody = await response.text().catch(() => "");
          console.warn(
            `[AI SERVICE] Modelo ${model} retornou HTTP ${response.status}:`,
            errBody.slice(0, 200)
          );
        }
      } catch (err) {
        console.warn(
          `[AI SERVICE] Falha ao consultar modelo ${model}:`,
          err.message
        );
      } finally {
        clearTimeout(timeoutId);
      }
    }
  }

  // Fallback / Adaptador Mock determinístico seguro
  if (hasCatalog) {
    const sample = selecionarExerciciosVariados(exerciciosDisponiveis, {
      restricoes,
      objetivo,
    });
    return {
      ...normalizarTreinoIA(
        {
          titulo: `Treino Sugerido: ${restricoes ? restricoes.slice(0, 40) : objetivo}`,
          descricao: "Seleção personalizada com exercícios do catálogo.",
          nivel,
          tempo_estimado_min: 45,
          exercicios: sample,
        },
        exerciciosDisponiveis
      ),
      mode: "mock",
      mock: true,
    };
  }

  return {
    ...gerarTreinoMock(objetivo),
    mode: "mock",
    mock: true,
  };
}

export default {
  gerarRecomendacaoTreino,
  normalizarTreinoIA,
  DISCLAIMER_IA,
};
