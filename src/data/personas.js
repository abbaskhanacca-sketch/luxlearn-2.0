/**
 * Role-play PERSONAS — single source of truth for the Tutor persona picker.
 *
 * Mirrors the shared persona contract that the backend also implements. The
 * `id` and `register` MUST stay in lockstep with the backend StartReq handling:
 * the chosen `id` is sent to `ai.converseStart(mode, themeId, persona)`,
 * persisted on the session, and threaded through every turn so the character +
 * register stay consistent for the whole conversation. The persona's register
 * OVERRIDES the default mode register.
 *
 * Each persona carries only DISPLAY data here:
 *   id        — stable key sent to the backend ('examiner' | 'neighbor' |
 *               'receptionist'). The ONLY field the backend cares about.
 *   label     — short human name shown on the card.
 *   scenario  — one-line description of the scene (card subtitle + the cue the
 *               backend uses verbatim in the contract).
 *   icon      — lucide-react icon NAME (string). TutorPage maps this name to the
 *               actual component via ICONS so this data file stays JSX-free.
 *   register  — 'formal' (Dir/Iech) | 'informal' (du). Display hint; the backend
 *               applies the authoritative override.
 *   accent    — token-based color hint used to tint the card. One of the
 *               StatPill/semantic tones: 'danger' | 'primary' | 'secondary'.
 *
 * NO new TTS/voice work: the single existing VITS voice is reused for every
 * persona; character is conveyed by wording + register only.
 */
export const PERSONAS = [
  {
    id: 'examiner',
    label: 'Strict INLL Examiner',
    scenario:
      'A formal naturalisation oral exam. Neutral, terse, probing follow-ups. No hints, no praise, no starter phrases.',
    icon: 'ClipboardCheck',
    register: 'formal',
    accent: 'danger',
  },
  {
    id: 'neighbor',
    label: 'Friendly Neighbor',
    scenario:
      'A relaxed chat with your Luxembourgish neighbour over the garden fence — warm, encouraging small talk.',
    icon: 'Sprout',
    register: 'informal',
    accent: 'primary',
  },
  {
    id: 'receptionist',
    label: 'Commune Receptionist',
    scenario:
      'At the commune (town hall) front desk — a brisk, polite, formal administrative exchange (registration / a document).',
    icon: 'Building2',
    register: 'formal',
    accent: 'secondary',
  },
];

/** Lookup a persona by id (null-safe). Returns undefined if not found. */
export const getPersona = (id) => PERSONAS.find((p) => p.id === id);

export default PERSONAS;
