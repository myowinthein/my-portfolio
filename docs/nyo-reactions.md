# Nyo reaction policy

The palette, durations, cooldowns and climb threshold live in [Nyo's configuration](../utils/nyo-config.js). [The reaction controller](../utils/nyo-emotes.js) selects a symbol once per event and checks the current posture before rendering it. These are local character-design choices, rather than a claim that a UX standard prescribes a particular emoji or threshold.

| Situation | Allowed symbols | Posture and timing |
| --- | --- | --- |
| No route to a destination | `?` | Confused face, 1.2 seconds; four-second bubble cooldown |
| Missed intended landing | 😮 | Startled face, 1.5 seconds; four-second bubble cooldown |
| Upward ceiling contact | 😮 | Startled face, 1.2 seconds; four-second bubble cooldown |
| Petted while awake and grounded | `♥`, `♡` | Dedicated pet/nuzzle posture; two-second bubble with a three-second bubble cooldown |
| Spontaneous greeting | 👋 | Wave posture only; 40% chance per spontaneous wave, 1.3 seconds, 90-second cooldown |
| Every third successful climb | ✨, ⭐ | Proud posture after landing recovery; 1.4 seconds, 60-second cooldown |
| Sleep | `Zzz` | Remains while asleep; disappears when waking |

There are eight distinct symbols. Fixed meanings stay fixed. Affection and achievement select from their own small families, excluding the previous selection when another choice exists. A visible bubble never cycles through symbols. Repeated petting can still animate the body at the existing 1.5-second pet cooldown without producing another bubble before its own cooldown expires.

A successful climb means reaching the top of the wall actually climbed, with a gentle landing. Ordinary jumps, missed tops, manual drops and hard landings do not advance the counter. The third, sixth and subsequent multiples of three are eligible for a celebration, subject to cooldowns and visitor context. Counts, symbol history and cooldowns survive section changes; current bubbles and old routes clear. A full refresh starts a fresh session.

Automatic greeting and achievement bubbles are separated by at least 20 seconds. Automatic reactions are suppressed during scrolling/reading, typing and dialogs; decorative greeting and achievement bubbles also respect reduced motion. A direct pet can still receive a static heart acknowledgement. Sleep text stays calm and state-driven. Suppressed events are discarded instead of queued for later, and no timed idle-emoji roulette runs in the background.

Confusion and surprise always retain their body-language response even if a repeated text bubble is throttled. Other movements can communicate through their artwork: investigation, paw reaching, theme reactions, waking and sad poses do not need another emoji. Temporary bubbles hide immediately when their compatible posture ends. All pet layers remain under dialogs, and reaction text is decorative, hidden from assistive technology and non-interactive.

## Design references

The restrained frequency and short durations follow the general principle of purposeful, unobtrusive feedback described in [NN/g's discussion of animation and motion](https://www.nngroup.com/articles/animation-purpose-ux/). Nyo's palette and milestone count are project-specific judgments.

Decorative reactions retain the site's reduced-motion behaviour, informed by [W3C's explanation of animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions). Static acknowledgement is distinct from adding a moving or bouncing bubble.

Native emoji artwork varies between platforms, as explained in [Unicode's emoji FAQ](https://www.unicode.org/faq/emoji_dingbats.html). The small palette limits visual variety; the implementation adds no emoji library, image request or external runtime service. Text hearts, the question mark and sleep text use the site's existing reaction styling.
