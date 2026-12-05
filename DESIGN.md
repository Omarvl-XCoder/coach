# Coach — Design System (Apple Dark + Nike Tactile)

## Visión y modo de uso
App personal de entrenamiento y nutrición usada principalmente en iPhone dentro del gimnasio (modo *Operate*). La interfaz debe sentirse rápida, directa, táctil y sin fricción: cero decoración gratuita y máximo contraste para leer pesos, series y macros de un vistazo.

## Paleta (OLED Dark + Acentos Semánticos)
- **Canvas (fondo principal):** `#000000` (negro puro OLED)
- **Surface 1 (bloques principales):** `#141416`
- **Surface 2 (tarjetas interactivas / inputs):** `#1c1c1e`
- **Surface 3 (elementos elevados / chips activos):** `#252527`
- **Hairline (solo cuando separa bloques del mismo tono):** `rgba(255, 255, 255, 0.08)`
- **Ink primary:** `#ffffff`
- **Ink secondary:** `#a1a1a6` (contraste > 7:1 sobre `#000000`)
- **Ink tertiary:** `#6e6e73` (solo etiquetas secundarias)
- **Primary CTA:** fondo `#ffffff`, texto `#000000` (botón *pill* estilo Nike)
- **Acentos semánticos (solo para datos y estado, nunca decorativos):**
  - Éxito / serie completada / meta cumplida: `#30d158`
  - Alerta / fatiga / ajuste: `#ffd60a`
  - Error / alerta médica / límite excedido: `#ff453a`
  - Info / proteína o estado activo secundario: `#0a84ff`

## Tipografía
- **Fuente:** `Geist` (UI/display) + `Geist Mono` (cronómetro y datos técnicos), fallback `system-ui, -apple-system`.
- **Títulos grandes:** `font-weight: 700`, `letter-spacing: -0.03em`, `line-height: 1.08`.
- **Cifras (pesos, reps, kcal, macros, reloj):** siempre con `font-variant-numeric: tabular-nums` para que no brinquen al cambiar.

## Reglas anti-"aspecto de IA" (`impeccable`)
1. **Nunca anidar tarjetas dentro de tarjetas** con el mismo borde gris. Usa espaciado y diferencia de superficie (`#000000` → `#141416` → `#1c1c1e`) en lugar de cajas repetitivas.
2. **Sin gradientes decorativos** ni halos de color sin propósito.
3. **Objetivo táctil mínimo de 44×44 px** en controles del gym y respuesta inmediata al tocar (`scale(0.97)` en `:active`).
4. **Cromo translúcido estilo iOS** únicamente en barras flotantes (`BottomNav`) con `backdrop-filter` y respeto a `safe-area-inset-bottom`.
5. **Movimiento con propósito:** transiciones rápidas (< 250 ms) o *springs* amortiguados (`bounce: 0`), respetando siempre `prefers-reduced-motion`.