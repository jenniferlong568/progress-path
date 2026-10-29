/**
 * Fictional demo caseload. Students are identified by initials only.
 *
 * Each objective is given the status it should show in the current reporting period, and its
 * evidence is generated to produce that status under the real rules in stats.ts, so the
 * demo always shows On track, Slightly below, Critically below, Needs more data and Goal met.
 */
import type { Entry, Goal, Method, Objective, Report, ReportingPeriod, Role, Source, Student } from "./types";
import { DEFAULT_UNITS } from "./types";
import { addDaysISO, defaultPeriods, periodForDate, todayISO } from "./dates";
import { checkObjective, type Status } from "./stats";
import { parseISO } from "date-fns";

interface ObjSpec {
  description: string;
  method: Method;
  unit?: string;
  baseline: number;
  target: number;
  /** The status this objective should show in the current reporting period. */
  shows: Status;
  family: string;
  familyEs?: string;
  unitEs?: string;
  evidence: string[];
  source: Source;
}
interface GoalSpec {
  area: string;
  description: string;
  family: string;
  familyEs?: string;
  objectives: ObjSpec[];
}

const STUDENTS: { initials: string; grade: number; shared: Role[]; goals: GoalSpec[] }[] = [
  {
    initials: "JM", grade: 3, shared: ["gen_ed", "service_provider"],
    goals: [
      {
        area: "Reading", description: "Will read grade-level text fluently and answer comprehension questions.",
        family: "Reading smoothly and understanding what was read.",
        familyEs: "Leer con fluidez y entender lo que lee.",
        objectives: [
          { description: "Will read a grade-level passage at 70 words correct per minute.", method: "wpm", unit: "words correct per minute", baseline: 52, target: 70, shows: "on_track", family: "Reading out loud smoothly — about 70 correct words in one minute.", familyEs: "Leer en voz alta con fluidez, unas 70 palabras correctas en un minuto", unitEs: "palabras correctas por minuto", evidence: ["1-minute timed reading, grade-level passage", "Cold read fluency probe", "Repeated reading check"], source: "Curriculum-based measure" },
          { description: "Will answer literal comprehension questions correctly.", method: "trials", baseline: 50, target: 80, shows: "on_track", family: "Answering questions about a story, getting 8 out of 10 right.", familyEs: "Contestar preguntas sobre un cuento, con 8 de cada 10 respuestas correctas.", evidence: ["10 questions after guided reading", "Comprehension worksheet", "Exit ticket"], source: "Work sample" },
        ],
      },
      {
        area: "Math", description: "Will solve two-step word problems with 80% accuracy.",
        family: "Solving math story problems that take two steps.",
        familyEs: "Resolver problemas de matemáticas de dos pasos.",
        objectives: [
          { description: "Will identify the operations needed in a word problem.", method: "trials", baseline: 40, target: 80, shows: "met", family: "Figuring out whether to add, subtract, multiply or divide.", familyEs: "Decidir si hay que sumar, restar, multiplicar o dividir.", evidence: ["Word problem sort", "Unit quiz section A", "Math journal page"], source: "Classroom assessment" },
          { description: "Will show work using a visual model.", method: "accuracy", unit: "% of problems with a model", baseline: 20, target: 80, shows: "on_track", family: "Drawing a picture or model to show thinking.", familyEs: "Hacer un dibujo o modelo para mostrar cómo pensó.", unitEs: "% de problemas con un modelo", evidence: ["Work sample with bar model", "Whiteboard check", "Math journal page"], source: "Work sample" },
        ],
      },
    ],
  },
  {
    initials: "AK", grade: 5, shared: ["gen_ed"],
    goals: [
      {
        area: "Math", description: "Will solve multi-step math problems accurately.",
        family: "Solving math problems with more than one step.", familyEs: "Resolver problemas de matemáticas de varios pasos.",
        objectives: [
          { description: "Will set up equations for word problems correctly.", method: "trials", baseline: 30, target: 80, shows: "on_track", family: "Writing the right number sentence for a story problem.", familyEs: "Escribir la operación correcta para un problema verbal.", evidence: ["10-problem practice set", "Small-group check"], source: "Work sample" },
          { description: "Will compute multi-digit multiplication accurately.", method: "accuracy", baseline: 45, target: 90, shows: "slightly_below", family: "Getting big multiplication problems right.", familyEs: "Resolver bien multiplicaciones con números grandes.", evidence: ["Timed fact practice", "Unit quiz section B"], source: "Classroom assessment" },
          { description: "Will check answers using estimation.", method: "trials", baseline: 20, target: 80, shows: "on_track", family: "Checking whether an answer makes sense.", familyEs: "Comprobar si una respuesta tiene sentido.", evidence: ["Math journal page", "Exit ticket"], source: "Teacher observation" },
        ],
      },
      {
        area: "Behavior", description: "Will remain on task during independent work.",
        family: "Staying focused on work when working alone.", familyEs: "Mantenerse concentrado(a) al trabajar sin ayuda.",
        objectives: [
          { description: "Will stay on task during independent work for 15 minutes.", method: "duration", baseline: 4, target: 15, shows: "on_track", family: "Working on their own for 15 minutes.", familyEs: "Trabajar sin ayuda durante 15 minutos.", evidence: ["Timed independent work block", "Interval check during seatwork"], source: "Teacher observation" },
          { description: "Will need 2 or fewer adult prompts during a 30-minute work block.", method: "frequency", unit: "prompts per 30-minute block", unitEs: "recordatorios por bloque de 30 minutos", baseline: 8, target: 2, shows: "on_track", family: "Needing fewer reminders from adults.", familyEs: "Necesitar menos recordatorios de los adultos.", evidence: ["Tally sheet during work block", "Aide prompt log"], source: "Related service provider" },
        ],
      },
    ],
  },
  {
    initials: "DT", grade: 2, shared: ["service_provider"],
    goals: [
      {
        area: "Reading", description: "Will read and spell grade-level words.",
        family: "Reading and spelling words for second grade.", familyEs: "Leer y escribir palabras de segundo grado.",
        objectives: [
          { description: "Will read a grade-level passage at 50 words correct per minute.", method: "wpm", unit: "words correct per minute", unitEs: "palabras correctas por minuto", baseline: 12, target: 50, shows: "critically_below", family: "Reading out loud — about 50 correct words in one minute.", familyEs: "Leer en voz alta, unas 50 palabras correctas en un minuto.", evidence: ["1-minute timed reading", "Fluency probe"], source: "Curriculum-based measure" },
          { description: "Will spell high-frequency words with 85% accuracy.", method: "accuracy", baseline: 40, target: 85, shows: "slightly_below", family: "Spelling common words correctly.", familyEs: "Escribir correctamente palabras comunes.", evidence: ["Weekly spelling check", "Dictation sentences"], source: "Classroom assessment" },
        ],
      },
      {
        area: "Communication", description: "Will initiate interactions with peers during unstructured time.",
        family: "Starting conversations and games with classmates.", familyEs: "Empezar conversaciones y juegos con sus compañeros.",
        objectives: [
          { description: "Will start a peer interaction during recess.", method: "frequency", unit: "interactions per week", unitEs: "interacciones por semana", baseline: 2, target: 10, shows: "on_track", family: "Starting a game or talk with a classmate at recess.", familyEs: "Empezar un juego o una conversación con un compañero en el recreo.", evidence: ["Recess observation", "Lunch observation"], source: "Related service provider" },
          { description: "Will join a group activity when invited.", method: "frequency", unit: "times joined per week", unitEs: "veces que se unió por semana", baseline: 1, target: 5, shows: "on_track", family: "Joining in when friends invite them.", familyEs: "Unirse cuando sus amigos lo invitan.", evidence: ["Recess observation", "Free-choice time"], source: "Teacher observation" },
        ],
      },
    ],
  },
  {
    initials: "PS", grade: 7, shared: ["gen_ed"],
    goals: [
      {
        area: "Social-emotional skills", description: "Will use a coping strategy when frustrated.",
        family: "Using a calm-down strategy when upset.", familyEs: "Usar una estrategia para calmarse cuando está molesto(a).",
        objectives: [
          { description: "Will use a named coping strategy when frustrated.", method: "number", unit: "times strategy used per week", unitEs: "veces por semana que usó la estrategia", baseline: 1, target: 5, shows: "on_track", family: "Using deep breaths or a break card when upset.", familyEs: "Respirar profundo o usar una tarjeta de descanso cuando está molesto(a).", evidence: ["Weekly check-in chart", "Counselor log"], source: "Related service provider" },
          { description: "Will return to the task within 5 minutes after calming.", method: "rubric", baseline: 1, target: 3, shows: "needs_data", family: "Getting back to work after calming down.", familyEs: "Volver al trabajo después de calmarse.", evidence: ["Classroom observation", "Break log"], source: "Teacher observation" },
        ],
      },
      {
        area: "Behavior", description: "Will complete assignments independently.",
        family: "Finishing class work on their own.", familyEs: "Terminar el trabajo de clase sin ayuda.",
        objectives: [
          { description: "Will work independently for 20 minutes.", method: "duration", baseline: 6, target: 20, shows: "slightly_below", family: "Working alone for 20 minutes.", familyEs: "Trabajar sin ayuda durante 20 minutos.", evidence: ["Timed work block", "Study hall check"], source: "Teacher observation" },
          { description: "Will need 3 or fewer prompts per class period.", method: "frequency", unit: "prompts per class period", unitEs: "recordatorios por clase", baseline: 9, target: 3, shows: "on_track", family: "Needing fewer reminders in class.", familyEs: "Necesitar menos recordatorios en clase.", evidence: ["Prompt tally", "Aide log"], source: "Related service provider" },
        ],
      },
    ],
  },
  {
    initials: "EW", grade: 4, shared: [],
    goals: [
      {
        area: "Writing", description: "Will write a paragraph with a topic sentence and 3 supporting details.",
        family: "Writing a paragraph with a main idea and three details.", familyEs: "Escribir un párrafo con una idea principal y tres detalles.",
        objectives: [
          { description: "Will write a clear topic sentence.", method: "rubric", baseline: 1, target: 4, shows: "met", family: "Starting with a sentence that tells the main idea.", familyEs: "Empezar con una oración que diga la idea principal.", evidence: ["Journal entry", "Paragraph writing prompt"], source: "Work sample" },
          { description: "Will include supporting details in a paragraph.", method: "number", unit: "supporting details per paragraph", unitEs: "detalles de apoyo por párrafo", baseline: 1, target: 3, shows: "met", family: "Adding details that back up the main idea.", familyEs: "Agregar detalles que apoyen la idea principal.", evidence: ["Paragraph writing prompt", "Science response"], source: "Work sample" },
        ],
      },
      {
        area: "Math", description: "Will add and subtract fractions accurately.",
        family: "Adding and taking away fractions.", familyEs: "Sumar y restar fracciones.",
        objectives: [
          { description: "Will add fractions with like denominators.", method: "accuracy", baseline: 35, target: 85, shows: "on_track", family: "Adding fractions with the same bottom number.", familyEs: "Sumar fracciones con el mismo denominador.", evidence: ["Fraction quiz", "Exit ticket"], source: "Classroom assessment" },
          { description: "Will solve fraction word problems correctly.", method: "trials", baseline: 30, target: 80, shows: "on_track", family: "Solving story problems with fractions.", familyEs: "Resolver problemas verbales con fracciones.", evidence: ["Word problem set", "Partner task"], source: "Work sample" },
        ],
      },
    ],
  },
  {
    initials: "RL", grade: 8, shared: ["service_provider"],
    goals: [
      {
        area: "Communication", description: "Will use complete sentences to ask for help.",
        family: "Asking for help using full sentences.", familyEs: "Pedir ayuda usando oraciones completas.",
        objectives: [
          { description: "Will ask for help using a complete sentence.", method: "frequency", unit: "requests per class period", unitEs: "pedidos de ayuda por clase", baseline: 1, target: 4, shows: "needs_data", family: "Asking for help in a full sentence.", familyEs: "Pedir ayuda con una oración completa.", evidence: ["Speech session", "Classroom observation"], source: "Related service provider" },
          { description: "Will answer questions with relevant details.", method: "accuracy", baseline: 40, target: 80, shows: "needs_data", family: "Answering questions with details that fit.", familyEs: "Contestar preguntas con detalles que correspondan.", evidence: ["Speech session probe", "Class discussion"], source: "Related service provider" },
        ],
      },
      {
        area: "Independence", description: "Will follow a visual schedule to manage transitions.",
        family: "Using a picture schedule to move between activities.", familyEs: "Usar un horario con imágenes para pasar de una actividad a otra.",
        objectives: [
          { description: "Will transition between classes within 5 minutes.", method: "duration", unit: "minutes to transition", unitEs: "minutos para cambiar de clase", baseline: 12, target: 5, shows: "on_track", family: "Getting to the next class quickly.", familyEs: "Llegar rápido a la siguiente clase.", evidence: ["Hallway timing", "Aide log"], source: "Teacher observation" },
          { description: "Will check the visual schedule without a prompt.", method: "accuracy", unit: "% of transitions", unitEs: "% de los cambios de actividad", baseline: 20, target: 80, shows: "on_track", family: "Looking at the schedule without a reminder.", familyEs: "Mirar el horario sin que se lo recuerden.", evidence: ["Transition checklist", "Aide log"], source: "Teacher observation" },
        ],
      },
    ],
  },
];

const STORED = [
  "Google Drive > Reading folder",
  "https://drive.google.com/drive/folders/example-work-samples",
  "Paper folder in classroom, Unit 3 binder",
  "Data binder, tab 2",
  "Student portfolio (blue folder)",
];

const FACTORS: Partial<Record<Status, number[]>> = {
  on_track: [1.05, 1, 1.1, 0.97, 1.15, 1.2, 1.3, 1.5],
  slightly_below: [0.8, 0.84, 0.76, 0.82, 0.78, 0.87, 0.73],
  critically_below: [0.65, 0.6, 0.55, 0.5, 0.45, 0.4, 0.3],
};

/** Rounds a value the way the method records it. */
function record(method: Method, v: number): Pick<Entry, "value" | "correct" | "total"> {
  switch (method) {
    case "trials": {
      const correct = Math.min(20, Math.max(0, Math.round(v / 5)));
      return { value: correct * 5, correct, total: 20 };
    }
    case "accuracy": return { value: Math.min(100, Math.max(0, Math.round(v))) };
    case "rubric": return { value: Math.min(4, Math.max(1, Math.round(v))) };
    default: return { value: Math.max(0, Math.round(v)) };
  }
}

export interface SeedData {
  students: Student[];
  goals: Goal[];
  objectives: Objective[];
  entries: Entry[];
  reports: Report[];
  periods: ReportingPeriod[];
}

/** The period the demo is set to: the current quarter, or the previous one in its first 3 weeks. */
export function demoPeriod(periods: ReportingPeriod[], today: string): ReportingPeriod {
  const p = periodForDate(periods, today) ?? periods[0];
  const i = periods.indexOf(p);
  const days = (parseISO(today).getTime() - parseISO(p.start).getTime()) / 86400000;
  return days < 21 && i > 0 ? periods[i - 1] : p;
}

export function buildSeed(today = todayISO()): SeedData & { currentPeriodId: string } {
  const periods = defaultPeriods(new Date(today + "T12:00:00"));
  const period = demoPeriod(periods, today);
  const asOf = today < period.end ? today : period.end;
  const yearStart = addDaysISO(periods[0].start, -1);
  const yearEnd = periods[periods.length - 1].end;
  const students: Student[] = [], goals: Goal[] = [], objectives: Objective[] = [], entries: Entry[] = [];

  STUDENTS.forEach((s, si) => {
    const sid = `s${si + 1}`;
    students.push({ id: sid, initials: s.initials, grade: s.grade, iepStart: yearStart, iepReview: addDaysISO(yearStart, 365), caseManager: "Ms. Rivera", sharedWith: s.shared });
    s.goals.forEach((g, gi) => {
      const gid = `${sid}g${gi + 1}`;
      goals.push({ id: gid, studentId: sid, area: g.area, description: g.description, familyLanguage: g.family, familyLanguageEs: g.familyEs });
      g.objectives.forEach((spec, oi) => {
        const oid = `${gid}o${oi + 1}`;
        const o: Objective = {
          id: oid, goalId: gid, description: spec.description, method: spec.method, unit: spec.unit ?? DEFAULT_UNITS[spec.method],
          baseline: spec.baseline, baselineDate: yearStart, target: spec.target, targetDate: yearEnd, familyLanguage: spec.family,
          familyLanguageEs: spec.familyEs, unitEs: spec.unitEs,
        };
        objectives.push(o);
        entries.push(...makeEntries(o, spec, si + gi + oi, period, asOf, yearStart));
      });
    });
  });
  return { students, goals, objectives, entries, reports: [], periods, currentPeriodId: period.id };
}

/** Evidence dates: about weekly from the start of the year, plus spacing inside the current period. */
function datesFor(spec: ObjSpec, period: ReportingPeriod, asOf: string, yearStart: string, offset: number): string[] {
  const span = (parseISO(asOf).getTime() - parseISO(period.start).getTime()) / 86400000;
  const inPeriod = spec.shows === "needs_data" ? 2 : Math.max(4, Math.min(8, Math.floor(span / 7)));
  const dates: string[] = [];
  for (let k = 0; k < inPeriod; k++) {
    const day = Math.round(((k + 1) * span) / (inPeriod + 0.5)) - (offset % 3);
    dates.push(addDaysISO(period.start, Math.max(1, day)));
  }
  // A few earlier results (from previous quarters) so graphs show the whole year.
  for (let d = addDaysISO(yearStart, 10 + (offset % 4)); d < period.start; d = addDaysISO(d, 21)) dates.unshift(d);
  return [...new Set(dates)].sort();
}

function makeEntries(o: Objective, spec: ObjSpec, offset: number, period: ReportingPeriod, asOf: string, yearStart: string): Entry[] {
  const dates = datesFor(spec, period, asOf, yearStart, offset);
  const t0 = parseISO(o.baselineDate).getTime(), t1 = parseISO(o.targetDate).getTime();
  const expectedAt = (d: string) => o.baseline + (o.target - o.baseline) * Math.min(1, Math.max(0, (parseISO(d).getTime() - t0) / (t1 - t0)));
  const lower = o.target < o.baseline;
  const build = (valueAt: (d: string, k: number) => number): Entry[] =>
    dates.map((date, k) => ({
      id: `${o.id}e${k + 1}`, objectiveId: o.id, date, ...record(o.method, valueAt(date, k)), source: k % 3 === 2 ? "Teacher observation" : spec.source,
      description: spec.evidence[k % spec.evidence.length], storedAt: STORED[(offset + k) % STORED.length],
      notes: k === dates.length - 1 ? "Used visual support." : "", private: k === 1 && offset % 2 === 0 ? true : undefined,
    }));

  if (spec.shows === "met") {
    // Rises from the baseline and reaches the target at the most recent result.
    return build((_d, k) => o.baseline + (o.target - o.baseline) * Math.pow(k / (dates.length - 1), 0.8));
  }
  const factors = FACTORS[spec.shows] ?? [1];
  // Keep the most recent result one recorded step short of the target, so these objectives don't show Goal met.
  const step = o.method === "trials" ? 5 : 1;
  const short = (v: number) => (lower ? Math.max(v, o.target + step) : Math.min(v, o.target - step));
  let best: Entry[] = [];
  for (const f of factors) {
    const wiggle = (k: number) => 1 + 0.04 * ((k % 3) - 1);
    // Critically below: results stay flat, so the demo also shows "Not making progress".
    const at = (d: string) => (spec.shows === "critically_below" ? expectedAt(asOf) : expectedAt(d));
    const list = build((d, k) => {
      const v = (lower ? at(d) / f : at(d) * f) * wiggle(k);
      return k === dates.length - 1 ? short(v) : v;
    });
    if (!best.length) best = list;
    if (checkObjective(o, list, period, asOf).status === spec.shows) return list;
  }
  return best;
}

/** Statuses the demo is designed to show, for tests. */
export const DEMO_EXPECTED = STUDENTS.map((s) => s.goals.map((g) => g.objectives.map((o) => o.shows)));
