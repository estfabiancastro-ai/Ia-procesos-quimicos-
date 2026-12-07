import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  Loader2,
  RotateCcw,
  Save,
  Thermometer,
  Activity,
} from "lucide-react";

// PEGA AQUÍ LA URL DE TU APLICACIÓN WEB DE GOOGLE APPS SCRIPT (/exec)
const GOOGLE_SCRIPT_URL = "";

type Step = 1 | 2 | 3;
type DeviceType = "Móvil" | "Escritorio";
type SaveStatus = "idle" | "saving" | "saved" | "error";

interface ScenarioOption {
  id: string;
  title: string;
  context: string;
  icon: "fermentation" | "dryer" | "pasteurization";
}

interface ModelOption {
  id: string;
  name: string;
  summary: string;
}

interface SocraticFeedback {
  supuestosCuestionados: string;
  riesgosTecnicos: string[];
  preguntaRetadora: string;
  Retroalimentacion_IA: string;
}

const SCENARIOS: ScenarioOption[] = [
  {
    id: "Predecir el rendimiento de una fermentación industrial.",
    title: "Predecir el rendimiento de una fermentación industrial.",
    context:
      "Bioproceso por lotes con cinética microbiana acoplada y variables medidas en laboratorio y en línea.",
    icon: "fermentation",
  },
  {
    id: "Pronóstico de temperatura en un secador rotatorio.",
    title: "Pronóstico de temperatura en un secador rotatorio.",
    context:
      "Operación continua sólido-gas con inercia térmica, tiempo muerto y perturbaciones de humedad.",
    icon: "dryer",
  },
  {
    id: "Control de calidad en línea durante pasteurización.",
    title: "Control de calidad en línea durante pasteurización.",
    context:
      "Monitoreo térmico continuo en intercambiador para asegurar inocuidad y evitar sobrecocción.",
    icon: "pasteurization",
  },
];

const MODELS: ModelOption[] = [
  {
    id: "Regresión lineal",
    name: "Regresión lineal",
    summary: "Combinación lineal de predictores con coeficientes interpretables.",
  },
  {
    id: "Red neuronal multicapa (MLP)",
    name: "Red neuronal multicapa (MLP)",
    summary: "Mapeo estático no lineal mediante capas densas ocultas.",
  },
  {
    id: "Red neuronal recurrente (LSTM)",
    name: "Red neuronal recurrente (LSTM)",
    summary: "Arquitectura secuencial con compuertas de memoria temporal.",
  },
];

const METRICS = ["RMSE", "MAE", "R²", "Accuracy / F1-Score"] as const;

const SELF_ASSESSMENT_LEVELS = [
  { value: 1, label: "Muy baja" },
  { value: 2, label: "Baja" },
  { value: 3, label: "Media" },
  { value: 4, label: "Alta" },
  { value: 5, label: "Muy alta" },
] as const;

function generateSessionId(): string {
  const timePart = Date.now().toString(36).toUpperCase().slice(-4);
  const randPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `MC-${timePart}-${randPart}`;
}

function detectDeviceType(): DeviceType {
  if (typeof window === "undefined") return "Escritorio";
  const ua = navigator.userAgent || "";
  const isMobileUa =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isNarrowViewport = window.innerWidth < 768;
  return isMobileUa || isNarrowViewport ? "Móvil" : "Escritorio";
}

function ScenarioIcon({ kind }: { kind: ScenarioOption["icon"] }) {
  if (kind === "fermentation") {
    return <FlaskConical className="w-5 h-5" aria-hidden="true" />;
  }
  if (kind === "dryer") {
    return <Thermometer className="w-5 h-5" aria-hidden="true" />;
  }
  return <Activity className="w-5 h-5" aria-hidden="true" />;
}

export default function App() {
  const [step, setStep] = useState<Step>(1);

  // Screen 1: Characterization & silent telemetry
  const [nombre, setNombre] = useState("");
  const [programa, setPrograma] = useState("");
  const [sessionId, setSessionId] = useState<string>(() => generateSessionId());
  const [deviceType, setDeviceType] = useState<DeviceType>(() =>
    detectDeviceType()
  );
  const sessionStartMsRef = useRef<number>(Date.now());

  // Screen 2: Technical decisions
  const [escenario, setEscenario] = useState("");
  const [modelo, setModelo] = useState("");
  const [variables, setVariables] = useState("");
  const [metrica, setMetrica] = useState("");
  const [justificacion, setJustificacion] = useState("");

  // Screen 3: Socratic feedback, self-assessment & persistence
  const [feedback, setFeedback] = useState<SocraticFeedback | null>(null);
  const [autoevaluacion, setAutoevaluacion] = useState<number | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Validation error states
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [step2Error, setStep2Error] = useState<string | null>(null);
  const [step3Error, setStep3Error] = useState<string | null>(null);

  useEffect(() => {
    const updateDevice = () => setDeviceType(detectDeviceType());
    window.addEventListener("resize", updateDevice);
    return () => window.removeEventListener("resize", updateDevice);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !programa.trim()) {
      setStep1Error(
        "Ingresa tu nombre completo y tu programa académico para comenzar."
      );
      return;
    }
    setStep1Error(null);
    setStep(2);
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep2Error(null);
    setEvaluationError(null);

    if (!escenario) {
      setStep2Error("Selecciona uno de los tres escenarios de proceso.");
      return;
    }
    if (!modelo) {
      setStep2Error("Selecciona el modelo que propones utilizar.");
      return;
    }
    if (variables.trim().length < 3) {
      setStep2Error(
        "Propón al menos las variables de entrada clave para tu modelo."
      );
      return;
    }
    if (!metrica) {
      setStep2Error("Elige la métrica principal de evaluación.");
      return;
    }
    if (justificacion.trim().length < 20) {
      setStep2Error(
        "Redacta una justificación técnica más completa (mínimo 20 caracteres) conectando el modelo con la física y los datos del proceso."
      );
      return;
    }

    setIsEvaluating(true);
    try {
      const response = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          Nombre: nombre.trim(),
          Programa: programa.trim(),
          Escenario: escenario,
          Modelo_Elegido: modelo,
          Variables_Propuestas: variables.trim(),
          Metrica_Elegida: metrica,
          Justificacion: justificacion.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error ||
            "No fue posible generar la retroalimentación socrática."
        );
      }

      setFeedback(data as SocraticFeedback);
      setAutoevaluacion(null);
      setSaveStatus("idle");
      setSaveMessage(null);
      setStep3Error(null);
      setStep(3);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error de conexión al evaluar tu respuesta.";
      setEvaluationError(msg);
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleSaveToSheets = async () => {
    setStep3Error(null);

    if (!feedback) {
      setStep3Error("No hay retroalimentación generada para guardar.");
      return;
    }

    if (autoevaluacion === null) {
      setStep3Error(
        "Selecciona tu nivel de autoevaluación de 1 a 5 antes de guardar."
      );
      return;
    }

    const scriptUrl = GOOGLE_SCRIPT_URL.trim();
    if (!scriptUrl || !scriptUrl.startsWith("https://script.google.com/")) {
      setSaveStatus("error");
      setSaveMessage(
        "Falta configurar la URL de tu Google Apps Script (/exec) en App.tsx para guardar los datos en Google Sheets."
      );
      return;
    }

    setSaveStatus("saving");
    setSaveMessage("Guardando resultados...");

    const durationSeconds = Math.max(
      1,
      Math.round((Date.now() - sessionStartMsRef.current) / 1000)
    );

    const payload = {
      ID_Sesion: sessionId,
      Nombre: nombre.trim(),
      Programa: programa.trim(),
      Escenario: escenario,
      Modelo_Elegido: modelo,
      Variables_Propuestas: variables.trim(),
      Metrica_Elegida: metrica,
      Justificacion: justificacion.trim(),
      Autoevaluacion_1a5: autoevaluacion,
      Retroalimentacion_IA: feedback.Retroalimentacion_IA,
      Duracion_Seg: durationSeconds,
      Dispositivo: deviceType,
    };

    try {
      const response = await fetch(scriptUrl, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`El servidor respondió con estado ${response.status}.`);
      }

      const text = await response.text();
      if (text) {
        try {
          const parsed = JSON.parse(text) as {
            status?: string;
            message?: string;
          };
          if (parsed.status === "error") {
            throw new Error(
              parsed.message || "Error al escribir la fila en Google Sheets."
            );
          }
        } catch (parseErr) {
          if (parseErr instanceof SyntaxError) {
            // If Apps Script returned non-JSON HTTP 200 HTML/text, still validate status
          } else {
            throw parseErr;
          }
        }
      }

      setSaveStatus("saved");
      setSaveMessage("¡Registro guardado exitosamente en Google Sheets!");
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo conectar con Google Apps Script.";
      setSaveStatus("error");
      setSaveMessage(`Error al guardar en Google Sheets: ${msg}`);
    }
  };

  const handleTryAnotherScenario = () => {
    setEscenario("");
    setModelo("");
    setVariables("");
    setMetrica("");
    setJustificacion("");
    setFeedback(null);
    setAutoevaluacion(null);
    setEvaluationError(null);
    setStep2Error(null);
    setStep3Error(null);
    setSaveStatus("idle");
    setSaveMessage(null);
    setSessionId(generateSessionId());
    sessionStartMsRef.current = Date.now();
    setStep(2);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Compact Sticky Top Bar (< 15% mobile viewport height) */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <span className="font-semibold text-base sm:text-lg tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            ModeloCheck
          </span>

          <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-600 font-mono tabular-nums whitespace-nowrap shrink-0">
            <span>Paso {step} de 3</span>
          </div>
        </div>
        {/* Progress hairline */}
        <div className="w-full h-0.5 bg-slate-100">
          <div
            className="h-full bg-teal-700 transition-transform duration-200 origin-left"
            style={{ transform: `scaleX(${step / 3})` }}
          />
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.section
              key="step-1"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start"
            >
              {/* Left Column: Brief & Context */}
              <div className="lg:col-span-5 space-y-5">
                <div className="space-y-3">
                  <p className="text-xs sm:text-sm font-medium text-teal-800">
                    IA aplicada a procesos químicos y de alimentos
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                    ModeloCheck: ¿Qué modelo usarías?
                  </h1>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    Elige un escenario industrial, define arquitectura,
                    variables y métrica, y pon a prueba tu justificación técnica
                    frente a una evaluación socrática.
                  </p>
                </div>

                <div className="border-t border-slate-200 pt-4 space-y-3">
                  <div className="flex items-baseline gap-3 text-sm text-slate-700">
                    <span className="font-mono text-xs text-teal-800 font-semibold tabular-nums">
                      01
                    </span>
                    <span>Registra tu nombre y programa académico.</span>
                  </div>
                  <div className="flex items-baseline gap-3 text-sm text-slate-700">
                    <span className="font-mono text-xs text-teal-800 font-semibold tabular-nums">
                      02
                    </span>
                    <span>
                      Selecciona un proceso y fundamenta tu decisión de modelado.
                    </span>
                  </div>
                  <div className="flex items-baseline gap-3 text-sm text-slate-700">
                    <span className="font-mono text-xs text-teal-800 font-semibold tabular-nums">
                      03
                    </span>
                    <span>
                      Analiza la crítica socrática, autoevalúate y guarda tu
                      registro.
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: Characterization Form */}
              <form
                onSubmit={handleStep1Submit}
                noValidate
                className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5"
              >
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Caracterización del estudiante
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Completa ambos campos obligatorios para iniciar la sesión.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="nombre"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      Nombre completo *
                    </label>
                    <input
                      id="nombre"
                      type="text"
                      required
                      autoComplete="name"
                      value={nombre}
                      onChange={(e) => {
                        setNombre(e.target.value);
                        if (step1Error) setStep1Error(null);
                      }}
                      placeholder="Ej. Laura Camila Gómez"
                      className="w-full min-h-[48px] px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="programa"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      Programa académico *
                    </label>
                    <input
                      id="programa"
                      type="text"
                      required
                      value={programa}
                      onChange={(e) => {
                        setPrograma(e.target.value);
                        if (step1Error) setStep1Error(null);
                      }}
                      placeholder="Ej. Maestría en Ingeniería Química"
                      className="w-full min-h-[48px] px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                    />
                  </div>
                </div>

                {step1Error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
                  >
                    <AlertTriangle
                      className="w-4 h-4 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{step1Error}</span>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white font-medium text-base transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-teal-700"
                  >
                    <span>Continuar al escenario</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </motion.section>
          )}

          {step === 2 && (
            <motion.section
              key="step-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              {/* Unboxed Student Context Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div className="text-sm text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium text-slate-900">{nombre}</span>
                  <span aria-hidden="true">·</span>
                  <span>{programa}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="min-h-[44px] px-2 text-sm font-medium text-teal-800 hover:text-teal-950 underline underline-offset-4 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Editar datos</span>
                </button>
              </div>

              <form
                onSubmit={handleEvaluate}
                noValidate
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
              >
                {/* Left Column: Scenario Selection */}
                <div className="lg:col-span-5 space-y-4">
                  <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                      1. Escenario del proceso
                    </h1>
                    <p className="text-sm text-slate-600 mt-1">
                      Elige el caso industrial que vas a modelar.
                    </p>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Escenario del proceso"
                    className="space-y-3"
                  >
                    {SCENARIOS.map((item) => {
                      const isSelected = escenario === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => {
                            setEscenario(item.id);
                            if (step2Error) setStep2Error(null);
                          }}
                          className={`w-full text-left p-4 rounded-2xl border transition-colors min-h-[48px] flex items-start gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                            isSelected
                              ? "bg-teal-50/70 border-teal-700 text-slate-900"
                              : "bg-white border-slate-200 hover:border-slate-300 text-slate-800"
                          }`}
                        >
                          <span
                            className={`mt-0.5 p-2 rounded-xl shrink-0 ${
                              isSelected
                                ? "bg-teal-700 text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            <ScenarioIcon kind={item.icon} />
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm sm:text-base font-semibold text-slate-900 leading-snug">
                              {item.title}
                            </span>
                            <span className="block text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                              {item.context}
                            </span>
                          </span>
                          {isSelected && (
                            <Check
                              className="w-5 h-5 text-teal-700 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Column: Technical Decisions */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6">
                  {/* Model Selection */}
                  <div className="space-y-2.5">
                    <label className="block text-base font-semibold text-slate-900">
                      2. Modelo propuesto
                    </label>
                    <p className="text-xs sm:text-sm text-slate-500">
                      Selecciona la arquitectura más coherente con los datos y la
                      dinámica del proceso.
                    </p>
                    <div
                      role="radiogroup"
                      aria-label="Modelo propuesto"
                      className="grid grid-cols-1 gap-2.5 pt-1"
                    >
                      {MODELS.map((m) => {
                        const isSelected = modelo === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => {
                              setModelo(m.id);
                              if (step2Error) setStep2Error(null);
                            }}
                            className={`w-full text-left px-4 py-3 rounded-xl border min-h-[48px] flex items-center justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                              isSelected
                                ? "bg-teal-50/70 border-teal-700"
                                : "bg-white border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold text-slate-900">
                                {m.name}
                              </span>
                              <span className="block text-xs text-slate-600 mt-0.5">
                                {m.summary}
                              </span>
                            </span>
                            <span
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? "border-teal-700 bg-teal-700 text-white"
                                  : "border-slate-300 bg-white"
                              }`}
                            >
                              {isSelected && (
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Variables */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="variables"
                      className="block text-base font-semibold text-slate-900"
                    >
                      3. Variables de entrada clave
                    </label>
                    <p className="text-xs sm:text-sm text-slate-500">
                      Enumera las variables físicas, químicas o de operación que
                      alimentarían el modelo.
                    </p>
                    <input
                      id="variables"
                      type="text"
                      value={variables}
                      onChange={(e) => {
                        setVariables(e.target.value);
                        if (step2Error) setStep2Error(null);
                      }}
                      placeholder="Ej. T, pH, OD, concentración inicial de sustrato, agitación..."
                      className="w-full min-h-[48px] px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                    />
                  </div>

                  {/* Primary Metric */}
                  <div className="space-y-2.5">
                    <label className="block text-base font-semibold text-slate-900">
                      4. Métrica de evaluación principal
                    </label>
                    <div
                      role="radiogroup"
                      aria-label="Métrica de evaluación principal"
                      className="grid grid-cols-2 gap-2.5"
                    >
                      {METRICS.map((metricOption) => {
                        const isSelected = metrica === metricOption;
                        return (
                          <button
                            key={metricOption}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => {
                              setMetrica(metricOption);
                              if (step2Error) setStep2Error(null);
                            }}
                            className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-sm font-mono font-medium transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                              isSelected
                                ? "bg-teal-700 border-teal-700 text-white"
                                : "bg-white border-slate-200 text-slate-800 hover:border-slate-300"
                            }`}
                          >
                            <span className="truncate">{metricOption}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Technical Justification */}
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <label
                        htmlFor="justificacion"
                        className="block text-base font-semibold text-slate-900"
                      >
                        5. Justificación técnica
                      </label>
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        {justificacion.trim().length} car.
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-500">
                      Explica por qué ese modelo, variables y métrica son
                      adecuados para los datos disponibles y la dinámica física
                      del proceso.
                    </p>
                    <textarea
                      id="justificacion"
                      rows={4}
                      value={justificacion}
                      onChange={(e) => {
                        setJustificacion(e.target.value);
                        if (step2Error) setStep2Error(null);
                      }}
                      placeholder="Describe los supuestos sobre linealidad, dependencia temporal, tamaño de muestra y criterio de error..."
                      className="w-full px-3.5 py-3 text-base bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 resize-y"
                    />
                  </div>

                  {step2Error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
                    >
                      <AlertTriangle
                        className="w-4 h-4 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{step2Error}</span>
                    </div>
                  )}

                  {evaluationError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
                    >
                      <AlertTriangle
                        className="w-4 h-4 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{evaluationError}</span>
                    </div>
                  )}

                  <div className="pt-2 flex flex-col-reverse sm:flex-row gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      disabled={isEvaluating}
                      className="sm:w-1/3 min-h-[48px] px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                      <span>Volver</span>
                    </button>
                    <button
                      type="submit"
                      disabled={isEvaluating}
                      className="sm:w-2/3 min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white font-medium text-base transition-colors flex items-center justify-center gap-2 disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-teal-700"
                    >
                      {isEvaluating ? (
                        <>
                          <Loader2
                            className="w-4 h-4 animate-spin"
                            aria-hidden="true"
                          />
                          <span>Analizando planteamiento...</span>
                        </>
                      ) : (
                        <>
                          <span>Enviar para evaluación socrática</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </motion.section>
          )}

          {step === 3 && feedback && (
            <motion.section
              key="step-3"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              {/* Summary Header */}
              <div className="pb-4 border-b border-slate-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                    Retroalimentación socrática y autoevaluación
                  </h1>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {nombre} · {programa}
                  </span>
                </div>
                <div className="text-xs sm:text-sm text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                  <span>
                    <strong className="font-medium text-slate-800">
                      Escenario:
                    </strong>{" "}
                    {escenario}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="font-medium text-slate-800">
                      Modelo:
                    </strong>{" "}
                    {modelo}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="font-medium text-slate-800">
                      Métrica:
                    </strong>{" "}
                    <span className="font-mono">{metrica}</span>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                {/* Left / Main: Socratic Critique */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
                    <div className="space-y-2">
                      <h2 className="text-base font-semibold text-slate-900">
                        Supuestos cuestionados
                      </h2>
                      <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                        {feedback.supuestosCuestionados}
                      </p>
                    </div>

                    <div className="border-t border-slate-100 pt-4 space-y-2.5">
                      <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                        <AlertTriangle
                          className="w-4 h-4 text-amber-700 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Riesgos técnicos advertidos</span>
                      </h3>
                      <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
                        {feedback.riesgosTecnicos.map((risk, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="font-mono text-xs text-slate-400 mt-1 tabular-nums">
                              0{idx + 1}
                            </span>
                            <span>{risk}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Single Challenging Question */}
                  <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5 sm:p-6 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                      <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Pregunta retadora para profundizar</span>
                    </div>
                    <p className="text-sm sm:text-base font-medium text-slate-900 leading-relaxed">
                      {feedback.preguntaRetadora}
                    </p>
                  </div>
                </div>

                {/* Right: Self-assessment & Google Sheets Persistence */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
                  <div className="space-y-1.5">
                    <h2 className="text-base font-semibold text-slate-900">
                      Autoevaluación de criterio (1 a 5)
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      Tras leer la crítica socrática, califica tu nivel de
                      confianza y solidez técnica en esta decisión.
                    </p>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Autoevaluación de 1 a 5"
                    className="grid grid-cols-5 gap-2"
                  >
                    {SELF_ASSESSMENT_LEVELS.map((lvl) => {
                      const isSelected = autoevaluacion === lvl.value;
                      return (
                        <button
                          key={lvl.value}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          aria-label={`${lvl.value}: ${lvl.label}`}
                          disabled={saveStatus === "saved" || saveStatus === "saving"}
                          onClick={() => {
                            setAutoevaluacion(lvl.value);
                            if (step3Error) setStep3Error(null);
                          }}
                          className={`min-h-[52px] rounded-xl border font-mono text-base font-semibold tabular-nums transition-colors flex flex-col items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-60 ${
                            isSelected
                              ? "bg-teal-700 border-teal-700 text-white"
                              : "bg-white border-slate-200 text-slate-800 hover:border-slate-300"
                          }`}
                        >
                          <span>{lvl.value}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex justify-between text-xs text-slate-500">
                    <span>1 · Muy baja</span>
                    <span>3 · Media</span>
                    <span>5 · Muy alta</span>
                  </div>

                  {step3Error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
                    >
                      <AlertTriangle
                        className="w-4 h-4 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{step3Error}</span>
                    </div>
                  )}

                  {saveStatus !== "idle" && saveMessage && (
                    <div
                      role="status"
                      className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-sm ${
                        saveStatus === "saving"
                          ? "bg-slate-50 border-slate-200 text-slate-700"
                          : saveStatus === "saved"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                          : "bg-red-50 border-red-200 text-red-800"
                      }`}
                    >
                      {saveStatus === "saving" && (
                        <Loader2
                          className="w-4 h-4 shrink-0 mt-0.5 animate-spin"
                          aria-hidden="true"
                        />
                      )}
                      {saveStatus === "saved" && (
                        <CheckCircle2
                          className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700"
                          aria-hidden="true"
                        />
                      )}
                      {saveStatus === "error" && (
                        <AlertTriangle
                          className="w-4 h-4 shrink-0 mt-0.5 text-red-700"
                          aria-hidden="true"
                        />
                      )}
                      <span>{saveMessage}</span>
                    </div>
                  )}

                  <div className="space-y-3 pt-1">
                    {saveStatus !== "saved" && (
                      <button
                        type="button"
                        onClick={handleSaveToSheets}
                        disabled={saveStatus === "saving"}
                        className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white font-medium text-base transition-colors flex items-center justify-center gap-2 disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-teal-700"
                      >
                        {saveStatus === "saving" ? (
                          <>
                            <Loader2
                              className="w-4 h-4 animate-spin"
                              aria-hidden="true"
                            />
                            <span>Guardando resultados...</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4" aria-hidden="true" />
                            <span>Guardar y finalizar actividad</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleTryAnotherScenario}
                      disabled={saveStatus === "saving"}
                      className={`w-full min-h-[48px] px-4 py-3 rounded-xl font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 ${
                        saveStatus === "saved"
                          ? "bg-teal-700 hover:bg-teal-800 text-white"
                          : "border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>Probar otro escenario</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
