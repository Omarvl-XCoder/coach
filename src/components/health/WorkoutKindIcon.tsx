import {
  Activity,
  Bike,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  Mountain,
  PersonStanding,
  WavesArrowUp,
  Zap,
} from "lucide-react";

export function WorkoutKindIcon({
  tipo,
  className = "w-4 h-4",
}: {
  tipo: string;
  className?: string;
}) {
  switch (tipo) {
    case "fuerza":
    case "funcional":
    case "core":
      return <Dumbbell className={className} />;
    case "caminata":
    case "carrera":
      return <Footprints className={className} />;
    case "senderismo":
    case "escaladora":
      return <Mountain className={className} />;
    case "ciclismo":
      return <Bike className={className} />;
    case "hiit":
    case "combate":
      return <Zap className={className} />;
    case "natacion":
    case "remo":
      return <WavesArrowUp className={className} />;
    case "yoga":
    case "pilates":
    case "movilidad":
    case "baile":
      return <PersonStanding className={className} />;
    case "cardio_mixto":
    case "eliptica":
      return <Flame className={className} />;
    case "deporte":
      return <HeartPulse className={className} />;
    default:
      return <Activity className={className} />;
  }
}
