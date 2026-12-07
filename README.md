# Respira lento

App web instalable (PWA) para practicar respiración lenta guiada.

## Patrones

| Patrón | Tiempos | Resp/min |
|---|---|---|
| Resonancia 5:5 | inspira 5 s · espira 5 s | 6 |
| Resonancia 5,5:5,5 | inspira 5,5 s · espira 5,5 s | ≈5,5 |
| Espiración larga 4:6 | inspira 4 s · espira 6 s | 6 |
| Cuadrada (extra) | 4 · 4 · 4 · 4 | 3,75 |
| 4-7-8 (extra) | 4 · 7 · 8 | ≈3,2 |
| Personalizada | inspiración · apnea · espiración · apnea (pasos de 0,5 s) | — |

## Funciones

- Círculo animado que crece al inspirar y se encoge al espirar, con cuenta atrás de cada fase.
- Duración de 3, 5, 10, 15 o 20 minutos (se redondea a ciclos completos).
- Sonido suave en cada cambio de fase.
- Vibración suave durante cada inspiración (va creciendo) y cada espiración (se va apagando); en las apneas no vibra y, si no hay apneas, deja 0,5 s de silencio entre fases. Intensidad ajustable (1–5). Como la API de vibración solo enciende o apaga el motor, la suavidad se consigue con pulsos muy cortos. Funciona en Android (Chrome); Safari en iPhone no permite que las webs vibren.
- Mantiene la pantalla encendida durante la sesión.
- Historial con minutos de la semana, racha de días y total.
- Funciona sin conexión una vez instalada.

## Instalar en el móvil

1. Abre la web de GitHub Pages del repositorio en el móvil.
2. **Android (Chrome):** botón «Instalar app» o menú ⋮ → *Instalar aplicación*.
3. **iPhone (Safari):** botón *Compartir* → *Añadir a pantalla de inicio*.

## Publicar con GitHub Pages

*Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`.*

## Fuentes

- Russo MA et al. *The physiological effects of slow breathing in the healthy human.* Breathe 2017. [PubMed 29209423](https://pubmed.ncbi.nlm.nih.gov/29209423/)
- Zaccaro A et al. *How Breath-Control Can Change Your Life.* Front Hum Neurosci 2018. [PubMed 30245619](https://pubmed.ncbi.nlm.nih.gov/30245619/)
- Lin IM et al. *Breathing at a rate of 5.5 breaths per minute with equal inhalation-to-exhalation ratio increases HRV.* Int J Psychophysiol 2014. [PubMed 24380741](https://pubmed.ncbi.nlm.nih.gov/24380741/)
- *Comparing the Effects of Square, 4-7-8, and 6 Breaths-per-Minute Breathing.* Appl Psychophysiol Biofeedback 2025. [PubMed 39864026](https://pubmed.ncbi.nlm.nih.gov/39864026/)

Esta app es una ayuda para practicar; no sustituye el consejo médico.

## Seguridad

`index.html` incluye una Content Security Policy: el navegador solo ejecuta scripts, estilos e imágenes que vienen de esta misma web y bloquea cualquier código externo o inyectado. Si algún día añades una librería externa, tendrás que permitir su dominio en esa etiqueta (y conviene usar el atributo `integrity`).
