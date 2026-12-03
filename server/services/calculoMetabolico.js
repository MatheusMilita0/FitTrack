import { ageFromBirth } from "../utils/day.js";

export const DISCLAIMER_MEDICO =
  "Estimativa matemática baseada no método Mifflin-St Jeor para fins informativos. Não substitui avaliação médica ou prescrição dietética de um nutricionista.";

export const FATORES_OBJETIVO = {
  Hipertrofia: {
    caloriasDelta: 350,
    proteinaGPorKg: 2.0,
    gorduraPercentual: 0.25,
  },
  Emagrecimento: {
    caloriasDelta: -450,
    proteinaGPorKg: 2.0,
    gorduraPercentual: 0.25,
  },
  Condicionamento: {
    caloriasDelta: 0,
    proteinaGPorKg: 1.6,
    gorduraPercentual: 0.25,
  },
  Força: {
    caloriasDelta: 200,
    proteinaGPorKg: 2.0,
    gorduraPercentual: 0.25,
  },
};

// Calcula TMB (Mifflin-St Jeor), TDEE e metas diárias de macronutrientes.
export function calcularMetasNutricionais({
  peso_kg,
  altura_cm,
  idade,
  data_nascimento,
  sexo_metabolico,
  fator_atividade = 1.55,
  objetivo = "Hipertrofia",
}) {
  const peso = Number(peso_kg);
  const altura = Number(altura_cm);
  const anos = data_nascimento ? ageFromBirth(data_nascimento) : Number(idade);
  const fator = Number(fator_atividade);
  if (!(
    peso >= 20 &&
    peso <= 400 &&
    altura >= 100 &&
    altura <= 250 &&
    anos >= 1 &&
    anos <= 120 &&
    ["masculino", "feminino"].includes(sexo_metabolico) &&
    [1.2, 1.375, 1.45, 1.55, 1.725, 1.9].includes(fator)
  )) {
    return {
      meta_calorias_kcal: null,
      meta_proteinas_g: null,
      meta_carboidratos_g: null,
      meta_gorduras_g: null,
      meta_agua_ml:
        peso >= 20 && peso <= 400
          ? Math.max(Math.round(peso * 35), 2000)
          : null,
      metas_pendentes: true,
      disclaimer: DISCLAIMER_MEDICO,
    };
  }
  const obj = FATORES_OBJETIVO[objetivo] ? objetivo : "Hipertrofia";
  const fatores = FATORES_OBJETIVO[obj];

  const tmb =
    10 * peso +
    6.25 * altura -
    5 * anos +
    (sexo_metabolico === "masculino" ? 5 : -161);

  const fatorAtividade = fator;
  const tdee = Math.round(tmb * fatorAtividade);

  const metaCalorias = Math.max(Math.round(tdee + fatores.caloriasDelta), 1200);

  const metaProteinasG = Math.round(peso * fatores.proteinaGPorKg);
  const caloriasProteina = metaProteinasG * 4;

  const caloriasGordura = metaCalorias * fatores.gorduraPercentual;
  const metaGordurasG = Math.round(caloriasGordura / 9);

  const caloriasCarboidrato = Math.max(
    metaCalorias - (caloriasProteina + caloriasGordura),
    0
  );
  const metaCarboidratosG = Math.round(caloriasCarboidrato / 4);

  const metaAguaMl = Math.max(Math.round(peso * 35), 2000);

  return {
    meta_calorias_kcal: metaCalorias,
    meta_proteinas_g: metaProteinasG,
    meta_carboidratos_g: metaCarboidratosG,
    meta_gorduras_g: metaGordurasG,
    meta_agua_ml: metaAguaMl,
    objetivo: obj,
    metas_pendentes: false,
    disclaimer: DISCLAIMER_MEDICO,
  };
}

export default {
  calcularMetasNutricionais,
  DISCLAIMER_MEDICO,
  FATORES_OBJETIVO,
};
