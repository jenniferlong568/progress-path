/**
 * Spanish text for progress statements and the printable progress report.
 * Same shape as en.ts. The generated text comes from these fixed templates (nothing is sent
 * to a translation service); it should still be reviewed by a qualified translator.
 */
import { format, isValid, parseISO } from "date-fns";
import { es as esLocale } from "date-fns/locale";
import type { Goal, Objective } from "@/lib/types";
import en, { type GoalFacts, type ObjectiveFacts, type Strings } from "./en";

const ratings: Strings["ratings"] = {
  met: "Meta alcanzada",
  sufficient: "Progreso suficiente para alcanzar la meta al final del IEP",
  some: "Hay progreso, pero es posible que no alcance la meta",
  none: "No muestra progreso",
  not_introduced: "Todavía no se ha introducido",
  not_enough_data: "Todavía no hay suficientes datos para evaluar el progreso",
};
const statuses: Strings["statuses"] = {
  on_track: "Va por buen camino",
  slightly_below: "Un poco por debajo",
  critically_below: "Muy por debajo",
  needs_data: "Necesita más datos",
  met: "Meta alcanzada",
};
const trends: Strings["trends"] = {
  improving: "mejorando",
  steady: "estable",
  declining: "bajando",
  unknown: "no hay suficientes resultados para ver una tendencia",
};
/** The built-in units (DEFAULT_UNITS) in Spanish. */
export const UNITS_ES: Record<string, string> = {
  "% accuracy": "% de aciertos",
  "% correct": "% correctas",
  "words per minute": "palabras por minuto",
  "minutes on task": "minutos concentrado(a) en la tarea",
  times: "veces",
  "rubric score (1–4)": "puntuación en la rúbrica (1–4)",
};

const AREAS: Record<string, string> = {
  Reading: "Lectura",
  Writing: "Escritura",
  Math: "Matemáticas",
  Behavior: "Conducta",
  Communication: "Comunicación",
  "Social-emotional skills": "Habilidades socioemocionales",
  "Motor skills": "Habilidades motoras",
  Independence: "Independencia",
};

const es: Strings = {
  lang: "es",
  translationNote: "Texto generado automáticamente en español a partir de plantillas. Recomendamos que un traductor calificado lo revise antes de compartirlo.",
  fallbackNote: "Algunas descripciones aparecen en inglés porque todavía no se agregó una versión en español.",
  periodName: (name) => (name === "Custom period" ? "Período personalizado" : name.replace(/^Quarter (\d+)$/i, "Período $1")),
  personName: (name) =>
    name.replace(/^(Mrs|Ms|Miss)\.?\s+/i, "Sra. ").replace(/^Mr\.?\s+/i, "Sr. ").replace(/^Mx\.?\s+/i, ""),
  spanishFields: {
    goal: "Texto en español para esta meta (se guarda en la meta)",
    objective: "Texto en español para este objetivo (se guarda en el objetivo)",
    unit: "Unidad en español",
  },
  ratings,
  statuses,
  trends,
  rubricValue: (v) => `${v} en la rúbrica de 1 a 4`,
  num: (n) => String(n).replace(".", ","),
  noObjectives: "Todavía no se han agregado objetivos a esta meta.",
  date: (iso) => {
    const d = parseISO(iso);
    return isValid(d) ? format(d, "d 'de' MMMM 'de' yyyy", { locale: esLocale }) : "—";
  },
  /** Spanish unit if the teacher added one, then the built-in units in Spanish, otherwise the English unit. */
  unitOf: (o: Objective) => o.unitEs || UNITS_ES[o.unit.toLowerCase()] || o.unit,
  objectiveName: (o: Objective, version) => o.familyLanguageEs || (version === "family" && o.familyLanguage ? o.familyLanguage : o.description),
  goalName: (g: Goal, version) => g.familyLanguageEs || (version === "family" && g.familyLanguage ? g.familyLanguage : g.description),

  explain: {
    needsData: (count, min, label) => `${count} ${count === 1 ? "resultado" : "resultados"} en este período del informe. Se necesitan al menos ${min} → ${label}.`,
    met: (latest, target, label) => `El resultado más reciente, ${latest}, alcanzó la meta de ${target} → ${label}.`,
    headline: (avg, expected, label) => `Promedio ${avg} frente a ${expected} esperado a la fecha → ${label}.`,
    share: (share, count, date) => `Es ${share ? `el ${share} del` : "mucho mejor que el"} progreso esperado (${count} resultados en este período; lo esperado corresponde al ${date}).`,
    line: (b, bDate, t, tDate) => `Lo esperado sigue una línea recta desde el punto de partida, ${b} el ${bDate}, hasta la meta, ${t} el ${tDate}.`,
    lowerIsBetter: "Aquí un número más bajo es mejor, así que se compara lo esperado ÷ el promedio.",
    thresholds: (on, slightly, onMinus) => `Va por buen camino con ${on} o más; un poco por debajo entre ${slightly} y ${onMinus}%; menos de ${slightly} es muy por debajo.`,
    goalRule: "Una meta toma el estado de su objetivo más bajo.",
    lowest: (n, name, label) => `El más bajo: Objetivo ${n} (${name}) → ${label}.`,
    noObjectives: "Esta meta todavía no tiene objetivos → Necesita más datos.",
    title: "¿Cómo se calcula?",
  },

  report: {
    title: "Informe de progreso del IEP",
    student: "Estudiante (iniciales)",
    grade: "Grado",
    schoolYear: "Año escolar",
    period: "Período del informe",
    reportDate: "Fecha del informe",
    caseManager: "Coordinador(a) del caso / maestro(a)",
    annualGoal: (n, area) => `Meta anual ${n}: ${area}`,
    inFamilyWords: "En palabras sencillas",
    measuredBy: "Se mide con",
    rating: "Calificación del progreso",
    objectives: "Objetivos",
    objective: "Objetivo",
    baseline: "Punto de partida",
    target: "Meta",
    current: "Desempeño actual",
    dataPoints: "Resultados registrados",
    status: "Estado",
    latestAndAverage: (latest, average) => `${latest} el más reciente; ${average} de promedio`,
    noData: "Sin datos en este período",
    statement: "Declaración de progreso",
    goalNotes: "Notas / próximos pasos para esta meta",
    notes: "Notas o próximos pasos",
    signature: "Firma del coordinador(a) del caso o maestro(a)",
    date: "Fecha",
    gradeValue: (g) => (g === 0 ? "Kínder" : String(g)),
    summary: "Resumen",
    goal: "Meta",
    suggested: "(sugerida según los datos)",
    regenerate: "Volver a generar esta declaración con los datos",
    confirmRegenerate: "¿Volver a escribir esta declaración con los datos? Se reemplazarán sus cambios.",
    track: {
      start: "Inicio",
      latest: "Más reciente",
      expected: "Esperado a la fecha",
      goal: "Meta",
      results: (n, avg) => `${n} ${n === 1 ? "resultado" : "resultados"} en este período · promedio ${avg}`,
      describe: (name, start, latest, expected, goal) =>
        `${name}: comenzó en ${start}, el más reciente es ${latest}, lo esperado a la fecha es ${expected} y la meta es ${goal}.`,
    },
  },
  methods: {
    accuracy: "Porcentaje de aciertos",
    trials: "Respuestas correctas del total de intentos",
    wpm: "Palabras por minuto",
    duration: "Minutos concentrado(a) en la tarea",
    frequency: "Número de veces",
    rubric: "Puntuación en la rúbrica (1–4)",
    number: "Cantidad",
  },
  area: (a) => AREAS[a] ?? a,

  family: {
    noData: (f: ObjectiveFacts) => `${f.name}: No se registraron resultados para este paso durante el ${f.periodName}.`,
    objective: (f: ObjectiveFacts) => {
      const change = f.change === "better" ? `, mejor que ${f.baseline} al inicio` : f.change === "worse" ? `, en comparación con ${f.baseline} al inicio` : ", igual que al inicio";
      const trend = { improving: "Los resultados están mejorando.", steady: "Los resultados se han mantenido más o menos iguales.", declining: "Los resultados han bajado últimamente.", unknown: "" }[f.trend];
      const status = {
        on_track: "Este paso va por buen camino.",
        slightly_below: "Este paso va un poco atrasado con respecto a lo esperado.",
        critically_below: "Este paso va muy atrasado con respecto a lo esperado.",
        needs_data: "Necesitamos más resultados para saber cómo va este paso.",
        met: "Se alcanzó este paso.",
      }[f.status];
      return [`${f.name}: Se evaluó a ${f.initials} ${f.count} ${f.count === 1 ? "vez" : "veces"} durante el ${f.periodName}.`,
        `El resultado más reciente fue ${f.latest}${change}. La meta es ${f.target}.`, trend, status].filter(Boolean).join(" ");
    },
    overall: (g: GoalFacts) => {
      const line = {
        met: `${g.initials} alcanzó esta meta.`,
        sufficient: `${g.initials} está progresando lo suficiente para alcanzar esta meta al final del IEP.`,
        some: `${g.initials} está progresando, pero es posible que no alcance esta meta al final del IEP si no se hacen cambios.`,
        none: `${g.initials} todavía no muestra progreso en esta meta.`,
        not_introduced: "Todavía no se ha empezado a trabajar en esta meta.",
        not_enough_data: `Todavía no hay suficiente información para saber cómo va ${g.initials} en esta meta.`,
      }[g.rating];
      const steps = g.total > 1 && g.met > 0 && g.rating !== "met" ? ` ${g.initials} ha alcanzado ${g.met} de ${g.total} pasos.` : "";
      return `En general: ${line}${steps}`;
    },
  },

  teacher: {
    noData: (f: ObjectiveFacts) => `Objetivo ${f.n} — ${f.name}: sin datos en el ${f.periodName}. Estado: Necesita más datos.`,
    objective: (f: ObjectiveFacts) =>
      `Objetivo ${f.n} — ${f.name}: ${f.count} ${f.count === 1 ? "resultado" : "resultados"} (${f.firstDate} – ${f.lastDate}); ` +
      `rango ${f.range}; promedio ${f.average}; más reciente ${f.latest} (punto de partida ${f.baseline}, meta ${f.target}). ` +
      `Tendencia: ${trends[f.trend]}. Estado: ${statuses[f.status]}${f.share ? ` (${f.share} del progreso esperado)` : ""}.`,
    overall: (g: GoalFacts) =>
      `Calificación del progreso: ${ratings[g.rating]}. Estado de la meta: ${statuses[g.status]} (la meta toma el estado de su objetivo más bajo). ` +
      `${g.met} de ${g.total} objetivos alcanzados; ${g.onTrack} por buen camino.`,
  },
};

export default es;

/** Strings for a language. */
export const STRINGS = { en, es } as const;
export type Lang = keyof typeof STRINGS;
