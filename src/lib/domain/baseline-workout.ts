import type { WorkoutPlanJson } from "@/lib/schemas/workout";

export const BASELINE_EXCEL_WORKOUT: WorkoutPlanJson = {
  division: "Híbrido 5 días (Torso A / Pierna A / Empuje / Pierna B / Tirón)",
  motivo_division:
    "Importada directamente de tu Excel (Rutina24-agosto-2026): 90 series semanales distribuidas en 5 sesiones de 40–72 min con prioridad en hombros (23), pecho (16) y frecuencia 2 en pierna.",
  calentamiento_general:
    "5–10 min: 3 min de movilidad articular (hombros, cadera y tobillos) + 2 series de aproximación del primer ejercicio al 50% y 75% del peso de trabajo sin llegar a fatiga.",
  regla_progresion:
    "Doble progresión: cuando completes el tope superior del rango de repeticiones en todas las series con RIR 1–2 y técnica limpia, sube la carga (2.5–5 kg en barra/máquinas o 1 placa/mancuerna siguiente). Si acumulas fatiga 2 semanas seguidas o 3 sesiones sin progreso, aplica semana de descarga reduciendo 30% el volumen.",
  sustituciones_por_lesiones: "Sin lesiones registradas en el plan base.",
  dias: [
    {
      dia: "Lunes",
      enfoque: "Torso A (24 series · ~72 min)",
      calentamiento: [
        "Rotaciones externas de hombro con banda o polea ligera (3 min)",
        "2 series de aproximación en Press inclinado con mancuernas",
      ],
      ejercicios: [
        { grupo_muscular: "Pecho", ejercicio: "Press de pecho inclinado con mancuernas", series: 3, repeticiones: "8-12", descanso_seg: 120, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Press inclinado en máquina Smith", referencia_inicial: "70 lb (11, 11, 10)" },
        { grupo_muscular: "Pecho", ejercicio: "Elevación de cable", series: 4, repeticiones: "8-12", descanso_seg: 90, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Pec deck", referencia_inicial: "4 placas (10, 10, 10, 9)" },
        { grupo_muscular: "Hombros", ejercicio: "Remo al mentón con barra agarre abierto", series: 3, repeticiones: "8-12", descanso_seg: 90, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Remo al mentón con mancuernas", referencia_inicial: "17.5 kg (10, 10, 9)" },
        { grupo_muscular: "Hombros", ejercicio: "Elevaciones laterales con mancuernas", series: 4, repeticiones: "10-14", descanso_seg: 75, rir_objetivo: "1", alternativa_equipo_ocupado: "Elevaciones laterales en máquina", referencia_inicial: "25 lb (14, 14, 14, 14)" },
        { grupo_muscular: "Hombros", ejercicio: "Facepull", series: 2, repeticiones: "8-12", descanso_seg: 75, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Pájaros en máquina (reverse fly)", referencia_inicial: "6 placas (8, 8)" },
        { grupo_muscular: "Tríceps", ejercicio: "Extensión de tríceps tras nuca en polea con cuerda", series: 2, repeticiones: "10-14", descanso_seg: 75, rir_objetivo: "1", alternativa_equipo_ocupado: "Copa con mancuerna a 2 manos", referencia_inicial: "5 placas (14, 14)" },
        { grupo_muscular: "Tríceps", ejercicio: "Extensiones de triceps en polea alta con barra V", series: 1, repeticiones: "12-16", descanso_seg: 60, rir_objetivo: "1", alternativa_equipo_ocupado: "Extensiones en polea alta con barra horizontal", referencia_inicial: "9 placas (16)" },
        { grupo_muscular: "Espalda", ejercicio: "Remo en polea horizontal agarre abierto", series: 2, repeticiones: "8-12", descanso_seg: 120, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Remo en máquina a 1 mano", referencia_inicial: "6 placas (12, 12)" },
        { grupo_muscular: "Bíceps", ejercicio: "Curl en predicador con barra", series: 2, repeticiones: "8-12", descanso_seg: 90, rir_objetivo: "1", alternativa_equipo_ocupado: "Curl en predicador en máquina", referencia_inicial: "15 kg (12, 11)" },
        { grupo_muscular: "Bíceps", ejercicio: "Curl de bíceps con mancuernas en banco inclinado", series: 1, repeticiones: "10-14", descanso_seg: 75, rir_objetivo: "1", alternativa_equipo_ocupado: "Curl en polea baja a 1 mano", referencia_inicial: "40 lb (8)" },
      ],
    },
    {
      dia: "Martes",
      enfoque: "Pierna A + Abdomen (15 series · ~45 min)",
      calentamiento: [
        "Movilidad de cadera y tobillos (3 min)",
        "2 series de aproximación en Sentadilla en máquina (50% y 75%)",
      ],
      ejercicios: [
        { grupo_muscular: "Cuádriceps", ejercicio: "Sentadilla en máquina", series: 2, repeticiones: "6-10", descanso_seg: 150, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Sentadilla en máquina Smith", referencia_inicial: "40 kg (11, 10)" },
        { grupo_muscular: "Isquios", ejercicio: "Peso muerto rumano con barra", series: 2, repeticiones: "6-10", descanso_seg: 150, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Peso muerto rumano con mancuernas", referencia_inicial: "40 kg (7, 6)" },
        { grupo_muscular: "Isquios", ejercicio: "Curl femoral de pie en polea", series: 1, repeticiones: "8-12", descanso_seg: 90, rir_objetivo: "1", alternativa_equipo_ocupado: "Curl femoral en máquina", referencia_inicial: "6 placas (12)" },
        { grupo_muscular: "Glúteo", ejercicio: "Empuje de cadera en smith", series: 2, repeticiones: "8-12", descanso_seg: 120, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Hip thrust con barra libre", referencia_inicial: "60 kg (8, 8)" },
        { grupo_muscular: "Cuádriceps", ejercicio: "Desplante estático en máquina", series: 1, repeticiones: "8-12", descanso_seg: 90, rir_objetivo: "1", alternativa_equipo_ocupado: "Sentadilla búlgara con mancuernas", referencia_inicial: "27.5 kg (11)" },
        { grupo_muscular: "Glúteo", ejercicio: "Abducciones en máquina", series: 1, repeticiones: "16-20", descanso_seg: 60, rir_objetivo: "1", alternativa_equipo_ocupado: "Abducciones en polea", referencia_inicial: "9 placas (16)" },
        { grupo_muscular: "Pantorrilla", ejercicio: "Elevaciones de talón en smith", series: 2, repeticiones: "8-12", descanso_seg: 75, rir_objetivo: "1", alternativa_equipo_ocupado: "Elevaciones de talón en prensa", referencia_inicial: "40 kg (12, 12)" },
        { grupo_muscular: "Pantorrilla", ejercicio: "Elevaciones de talón en máquina costurera", series: 1, repeticiones: "12-16", descanso_seg: 60, rir_objetivo: "1", alternativa_equipo_ocupado: "Elevaciones de talón sentado con mancuernas", referencia_inicial: "40 kg (13)" },
        { grupo_muscular: "Abdomen", ejercicio: "Ruedita", series: 2, repeticiones: "10-14", descanso_seg: 75, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Crunch en polea arrodillado", referencia_inicial: "Peso corporal (14, 14)" },
        { grupo_muscular: "Abdomen", ejercicio: "Levantamiento de piernas en máquina", series: 1, repeticiones: "14-18", descanso_seg: 60, rir_objetivo: "1", alternativa_equipo_ocupado: "Elevación de rodillas colgado", referencia_inicial: "Peso corporal (17)" },
      ],
    },
    {
      dia: "Miércoles",
      enfoque: "Empuje — Pecho, Hombro y Tríceps (20 series · ~60 min)",
      calentamiento: [
        "Movilidad escapular y manguito rotador (3 min)",
        "2 series ligeras de Elevación de cable y Press inclinado",
      ],
      ejercicios: [
        { grupo_muscular: "Pecho", ejercicio: "Elevación de cable", series: 4, repeticiones: "8-12", descanso_seg: 90, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Aperturas en máquina banco inclinado", referencia_inicial: "4 placas (10, 10, 9, 9)" },
        { grupo_muscular: "Pecho", ejercicio: "Press de pecho inclinado con mancuernas", series: 3, repeticiones: "8-12", descanso_seg: 120, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Press en máquina inclinada", referencia_inicial: "70 lb (10, 10, 10)" },
        { grupo_muscular: "Pecho", ejercicio: "Press de pecho plano con barra", series: 2, repeticiones: "8-12", descanso_seg: 150, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Press plano en máquina Hammer", referencia_inicial: "25 kg (12, 11)" },
        { grupo_muscular: "Hombros", ejercicio: "Remo al mentón con barra agarre abierto", series: 3, repeticiones: "8-12", descanso_seg: 90, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Remo al mentón con mancuernas", referencia_inicial: "35 kg (10, 10, 10)" },
        { grupo_muscular: "Hombros", ejercicio: "Elevaciones laterales con cable 1 mano", series: 4, repeticiones: "10-14", descanso_seg: 60, rir_objetivo: "1", alternativa_equipo_ocupado: "Elevaciones laterales con mancuernas", referencia_inicial: "3 placas (10, 10, 9, 9)" },
        { grupo_muscular: "Tríceps", ejercicio: "Press de banca con agarre cerrado", series: 2, repeticiones: "8-12", descanso_seg: 120, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Fondos en máquina enfoque tríceps", referencia_inicial: "7 placas (8, 8)" },
        { grupo_muscular: "Tríceps", ejercicio: "Press katana con cable altura media", series: 2, repeticiones: "8-12", descanso_seg: 75, rir_objetivo: "1", alternativa_equipo_ocupado: "Press francés con mancuerna", referencia_inicial: "3 placas (9, 9)" },
      ],
    },
    {
      dia: "Jueves",
      enfoque: "Pierna B (13 series · ~39 min)",
      calentamiento: [
        "Movilidad de cadera y activación de isquios (3 min)",
        "2 series ligeras de Curl femoral y Prensa",
      ],
      ejercicios: [
        { grupo_muscular: "Isquios", ejercicio: "Curl femoral de pie en polea", series: 2, repeticiones: "8-12", descanso_seg: 90, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Curl femoral sentado en máquina", referencia_inicial: "6 placas (10, 10)" },
        { grupo_muscular: "Cuádriceps", ejercicio: "Prensa", series: 2, repeticiones: "8-12", descanso_seg: 150, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Sentadilla en máquina", referencia_inicial: "6 discos (9, 9)" },
        { grupo_muscular: "Glúteo", ejercicio: "Sentadilla profunda en hack piernas adelantadas", series: 2, repeticiones: "6-10", descanso_seg: 150, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Sentadilla en Smith pies adelantados", referencia_inicial: "30 kg (12, 12)" },
        { grupo_muscular: "Isquios", ejercicio: "Curl de femoral en máquina acostado/sentado", series: 1, repeticiones: "10-14", descanso_seg: 90, rir_objetivo: "1", alternativa_equipo_ocupado: "Peso muerto rumano con mancuernas", referencia_inicial: "6 placas (14)" },
        { grupo_muscular: "Glúteo", ejercicio: "Abducciones en polea", series: 1, repeticiones: "10-14", descanso_seg: 60, rir_objetivo: "1", alternativa_equipo_ocupado: "Abducciones en máquina", referencia_inicial: "3 placas (14)" },
        { grupo_muscular: "Cuádriceps", ejercicio: "Extensiones a 2 pierna en máquina", series: 2, repeticiones: "10-14", descanso_seg: 90, rir_objetivo: "1", alternativa_equipo_ocupado: "Extensiones a 1 pierna en máquina", referencia_inicial: "8 placas (12, 11)" },
        { grupo_muscular: "Pantorrilla", ejercicio: "Elevaciones de talón en prensa/hack", series: 2, repeticiones: "8-12", descanso_seg: 75, rir_objetivo: "1", alternativa_equipo_ocupado: "Elevaciones de talón en Smith", referencia_inicial: "90 kg (8, 8)" },
        { grupo_muscular: "Pantorrilla", ejercicio: "Elevaciones de talón en smith", series: 1, repeticiones: "10-14", descanso_seg: 60, rir_objetivo: "1", alternativa_equipo_ocupado: "Elevaciones de talón de pie con mancuerna", referencia_inicial: "40 kg (13)" },
      ],
    },
    {
      dia: "Viernes",
      enfoque: "Tirón — Espalda, Hombro posterior, Bíceps y Abdomen (18 series · ~54 min)",
      calentamiento: [
        "Activación escapular y jalones ligeros (3 min)",
        "2 series de aproximación en Jalón en polea agarre prono",
      ],
      ejercicios: [
        { grupo_muscular: "Espalda", ejercicio: "Jalón en polea agarre prono", series: 3, repeticiones: "6-10", descanso_seg: 120, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Dominadas prono asistidas", referencia_inicial: "13 placas (6, 6, 6)" },
        { grupo_muscular: "Espalda", ejercicio: "Pullover en polea con cuerda", series: 2, repeticiones: "10-14", descanso_seg: 90, rir_objetivo: "1", alternativa_equipo_ocupado: "Pullover con mancuerna", referencia_inicial: "6 placas (11, 10)" },
        { grupo_muscular: "Hombros", ejercicio: "Jalon posterior Barra landmine", series: 3, repeticiones: "10-14", descanso_seg: 90, rir_objetivo: "1-2", alternativa_equipo_ocupado: "Remo con barra en banco inclinado", referencia_inicial: "6 placas (12, 12, 11)" },
        { grupo_muscular: "Hombros", ejercicio: "Pajaros sentado con mancuernas", series: 4, repeticiones: "12-16", descanso_seg: 75, rir_objetivo: "1", alternativa_equipo_ocupado: "Pájaros en máquina (reverse fly)", referencia_inicial: "20 lb (16, 16, 16, 15)" },
        { grupo_muscular: "Bíceps", ejercicio: "Curl de bíceps con mancuernas en banco inclinado", series: 2, repeticiones: "8-12", descanso_seg: 90, rir_objetivo: "1", alternativa_equipo_ocupado: "Curl de bíceps en polea baja", referencia_inicial: "40 lb (9, 8)" },
        { grupo_muscular: "Bíceps", ejercicio: "Curl de bíceps martillo", series: 1, repeticiones: "12-16", descanso_seg: 60, rir_objetivo: "1", alternativa_equipo_ocupado: "Curl de bíceps en polea baja con cuerda", referencia_inicial: "30 lb (12)" },
        { grupo_muscular: "Abdomen", ejercicio: "Crunch polea parado/arrodillado", series: 2, repeticiones: "12-16", descanso_seg: 75, rir_objetivo: "1", alternativa_equipo_ocupado: "Ruedita abdominal", referencia_inicial: "8 placas (13, 13)" },
        { grupo_muscular: "Abdomen", ejercicio: "Levantamiento de piernas en máquina", series: 1, repeticiones: "14-18", descanso_seg: 60, rir_objetivo: "1", alternativa_equipo_ocupado: "Elevación de piernas colgado", referencia_inicial: "Peso corporal (17)" },
      ],
      
    },
  ],
};

